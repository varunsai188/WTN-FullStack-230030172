package edu.learnsphere.course.kafka;

import edu.learnsphere.events.KafkaHeadersConstants;
import org.apache.kafka.clients.producer.ProducerRecord;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

/**
 * Concurrency-safe outbox publisher. Uses atomic conditional UPDATE claiming so multiple
 * instances never double-claim the same row, while preserving the exact eventId across retries.
 * Provides at-least-once delivery; consumers must deduplicate via processed_events.
 */
@Component
public class OutboxPublisher {

    private static final Logger log = LoggerFactory.getLogger(OutboxPublisher.class);

    private final OutboxEventRepository repository;
    private final KafkaTemplate<String, String> kafkaTemplate;
    private final TransactionTemplate txTemplate;
    private final String instanceId;
    private final int batchSize;
    private final int maxRetries;
    private final long initialBackoffMs;
    private final long staleLockSeconds;
    private final long sendTimeoutSeconds;
    private final boolean enabled;

    public OutboxPublisher(
        OutboxEventRepository repository,
        KafkaTemplate<String, String> kafkaTemplate,
        TransactionTemplate txTemplate,
        @Value("${spring.application.name:course-service}") String serviceName,
        @Value("${learnsphere.kafka.outbox.batch-size:50}") int batchSize,
        @Value("${learnsphere.kafka.outbox.max-retries:3}") int maxRetries,
        @Value("${learnsphere.kafka.outbox.initial-backoff-ms:200}") long initialBackoffMs,
        @Value("${learnsphere.kafka.outbox.stale-lock-seconds:60}") long staleLockSeconds,
        @Value("${learnsphere.kafka.outbox.send-timeout-seconds:10}") long sendTimeoutSeconds,
        @Value("${learnsphere.kafka.outbox.enabled:true}") boolean enabled
    ) {
        this.repository = repository;
        this.kafkaTemplate = kafkaTemplate;
        this.txTemplate = txTemplate;
        this.instanceId = (serviceName + "-" + UUID.randomUUID().toString().substring(0, 8));
        this.batchSize = batchSize;
        this.maxRetries = maxRetries;
        this.initialBackoffMs = initialBackoffMs;
        this.staleLockSeconds = staleLockSeconds;
        this.sendTimeoutSeconds = sendTimeoutSeconds;
        this.enabled = enabled;
    }

    @Scheduled(fixedDelayString = "${learnsphere.kafka.outbox.poll-interval-ms:2000}")
    public void scheduledPublish() {
        if (!enabled) return;
        publishPendingBatch();
    }

    public int publishPendingBatch() {
        Instant now = Instant.now();
        Instant staleBefore = now.minusSeconds(staleLockSeconds);
        List<String> candidateIds = repository.findClaimableIds(now, staleBefore, PageRequest.of(0, batchSize));
        int publishedCount = 0;

        for (String id : candidateIds) {
            OutboxEvent claimed = tryClaim(id, now, staleBefore);
            if (claimed == null) continue;
            if (sendAndFinalize(claimed)) {
                publishedCount++;
            }
        }
        return publishedCount;
    }

    OutboxEvent tryClaim(String id, Instant now, Instant staleBefore) {
        return txTemplate.execute(status -> {
            int updated = repository.claimForProcessing(id, instanceId, now, staleBefore);
            if (updated == 0) {
                return null;
            }
            return repository.findById(id).orElse(null);
        });
    }

    private boolean sendAndFinalize(OutboxEvent event) {
        try {
            ProducerRecord<String, String> record = new ProducerRecord<>(event.getTopic(), event.getEventKey(), event.getPayloadJson());
            record.headers().add(KafkaHeadersConstants.EVENT_ID, event.getId().getBytes(StandardCharsets.UTF_8));
            record.headers().add(KafkaHeadersConstants.EVENT_TYPE, event.getEventType().getBytes(StandardCharsets.UTF_8));
            record.headers().add(KafkaHeadersConstants.CORRELATION_ID, event.getTraceId().getBytes(StandardCharsets.UTF_8));

            kafkaTemplate.send(record).get(sendTimeoutSeconds, TimeUnit.SECONDS);

            txTemplate.executeWithoutResult(status ->
                repository.markSent(event.getId(), instanceId, Instant.now())
            );
            log.info("Outbox published eventId={} topic={} traceId={}", event.getId(), event.getTopic(), event.getTraceId());
            return true;
        } catch (Exception ex) {
            int nextRetry = event.getRetryCount() + 1;
            boolean exhausted = nextRetry >= maxRetries;
            OutboxStatus nextStatus = exhausted ? OutboxStatus.FAILED : OutboxStatus.PENDING;
            long delayMs = initialBackoffMs * (1L << Math.max(0, nextRetry - 1));
            Instant nextAttempt = Instant.now().plusMillis(delayMs);
            String err = truncate(ex.getMessage(), 490);

            txTemplate.executeWithoutResult(status ->
                repository.markFailure(event.getId(), instanceId, nextStatus, nextRetry, nextAttempt, err)
            );
            log.error("Outbox publish failed eventId={} topic={} retry={}/{} status={} error={}",
                event.getId(), event.getTopic(), nextRetry, maxRetries, nextStatus, err);
            return false;
        }
    }

    public String getInstanceId() { return instanceId; }

    private static String truncate(String s, int max) {
        if (s == null) return "Unknown error";
        return s.length() <= max ? s : s.substring(0, max);
    }
}
