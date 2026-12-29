package edu.learnsphere.course.kafka;

import edu.learnsphere.events.EventValidationException;
import edu.learnsphere.events.KafkaHeadersConstants;
import edu.learnsphere.events.KafkaTopics;
import edu.learnsphere.events.course.CourseCreatedEvent;
import org.apache.kafka.clients.consumer.Consumer;
import org.apache.kafka.clients.consumer.ConsumerConfig;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.common.serialization.StringDeserializer;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.core.DefaultKafkaConsumerFactory;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.test.EmbeddedKafkaBroker;
import org.springframework.kafka.test.context.EmbeddedKafka;
import org.springframework.kafka.test.utils.KafkaTestUtils;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.transaction.IllegalTransactionStateException;
import org.springframework.transaction.support.TransactionTemplate;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.atomic.AtomicInteger;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:course_kafka_it;DB_CLOSE_DELAY=-1;MODE=MySQL",
    "spring.datasource.driver-class-name=org.h2.Driver",
    "spring.datasource.username=sa",
    "spring.datasource.password=",
    "spring.jpa.hibernate.ddl-auto=validate",
    "spring.flyway.enabled=true",
    "eureka.client.enabled=false",
    "spring.cloud.discovery.enabled=false",
    "learnsphere.security.allow-ephemeral-keys-in-dev=true",
    "learnsphere.kafka.outbox.enabled=false",
    "learnsphere.kafka.retry.max-retries=3",
    "learnsphere.kafka.retry.initial-interval-ms=50",
    "learnsphere.kafka.retry.multiplier=2.0",
    "learnsphere.kafka.retry.max-interval-ms=200",
    "spring.kafka.bootstrap-servers=${spring.embedded.kafka.brokers}"
})
@EmbeddedKafka(
    partitions = 1,
    topics = {
        "lms.test.reliability.transient",
        "lms.test.reliability.transient.dlt",
        "lms.test.reliability.invalid",
        "lms.test.reliability.invalid.dlt",
        "lms.course.created"
    }
)
@DirtiesContext
class KafkaReliabilityIntegrationTest {

    static final AtomicInteger TRANSIENT_ATTEMPTS = new AtomicInteger(0);
    static final AtomicInteger INVALID_ATTEMPTS = new AtomicInteger(0);

    @TestConfiguration
    static class TestListeners {
        @Bean
        TestReliabilityListener testReliabilityListener() {
            return new TestReliabilityListener();
        }
    }

    static class TestReliabilityListener {
        @KafkaListener(topics = "lms.test.reliability.transient", groupId = "course-service-test-transient")
        public void onTransient(String payload) {
            TRANSIENT_ATTEMPTS.incrementAndGet();
            throw new IllegalStateException("Simulated transient broker/db outage");
        }

        @KafkaListener(topics = "lms.test.reliability.invalid", groupId = "course-service-test-invalid")
        public void onInvalid(String payload) {
            INVALID_ATTEMPTS.incrementAndGet();
            throw new EventValidationException("Simulated invalid producer/payload");
        }
    }

    @Autowired OutboxService outboxService;
    @Autowired OutboxPublisher outboxPublisher;
    @Autowired OutboxEventRepository outboxRepo;
    @Autowired IdempotencyService idempotencyService;
    @Autowired TransactionTemplate txTemplate;
    @Autowired KafkaTemplate<String, String> kafkaTemplate;
    @Autowired EmbeddedKafkaBroker embeddedKafka;

    @Test
    void enqueueRequiresTransactionAndRollsBackAtomically() {
        var payload = new CourseCreatedEvent("c-1", "Java", "i-1", "Elena", "cat-1", "DRAFT");
        assertThrows(IllegalTransactionStateException.class, () ->
            outboxService.enqueue(KafkaTopics.COURSE_CREATED, "c-1", "Course", "c-1",
                CourseCreatedEvent.EVENT_TYPE, 1, "tr-1", payload)
        );

        String[] rolledBackId = new String[1];
        assertThrows(RuntimeException.class, () -> txTemplate.executeWithoutResult(status -> {
            OutboxEvent ev = outboxService.enqueue(KafkaTopics.COURSE_CREATED, "c-1", "Course", "c-1",
                CourseCreatedEvent.EVENT_TYPE, 1, "tr-rollback", payload);
            rolledBackId[0] = ev.getId();
            throw new RuntimeException("Force business rollback");
        }));

        assertTrue(outboxRepo.findById(rolledBackId[0]).isEmpty());
    }

    @Test
    void concurrentClaimAllowsSingleWinnerAndPublishesToEmbeddedKafka() {
        var payload = new CourseCreatedEvent("c-pub", "Spring", "i-1", "Elena", "cat-1", "DRAFT");
        OutboxEvent saved = txTemplate.execute(status ->
            outboxService.enqueue(KafkaTopics.COURSE_CREATED, "c-pub", "Course", "c-pub",
                CourseCreatedEvent.EVENT_TYPE, 1, "corr-abc", payload)
        );
        assertNotNull(saved);

        Instant now = Instant.now();
        Instant staleBefore = now.minusSeconds(60);
        int winner = txTemplate.execute(s -> outboxRepo.claimForProcessing(saved.getId(), "node-A", now, staleBefore));
        int loser = txTemplate.execute(s -> outboxRepo.claimForProcessing(saved.getId(), "node-B", now, staleBefore));
        assertEquals(1, winner);
        assertEquals(0, loser);

        // Release back to PENDING so OutboxPublisher can publish it to EmbeddedKafka
        txTemplate.executeWithoutResult(s ->
            outboxRepo.markFailure(saved.getId(), "node-A", OutboxStatus.PENDING, 0, now.minusSeconds(1), null)
        );

        int sent = outboxPublisher.publishPendingBatch();
        assertTrue(sent >= 1);

        OutboxEvent after = outboxRepo.findById(saved.getId()).orElseThrow();
        assertEquals(OutboxStatus.SENT, after.getStatus());
        assertNotNull(after.getPublishedAt());

        try (Consumer<String, String> consumer = createConsumer("verify-outbox-pub")) {
            consumer.subscribe(List.of(KafkaTopics.COURSE_CREATED));
            ConsumerRecord<String, String> rec = KafkaTestUtils.getSingleRecord(consumer, KafkaTopics.COURSE_CREATED, Duration.ofSeconds(10));
            assertEquals(saved.getId(), new String(rec.headers().lastHeader(KafkaHeadersConstants.EVENT_ID).value(), StandardCharsets.UTF_8));
            assertEquals("corr-abc", new String(rec.headers().lastHeader(KafkaHeadersConstants.CORRELATION_ID).value(), StandardCharsets.UTF_8));
        }
    }

    @Test
    @SuppressWarnings("unchecked")
    void outboxPreservesEventIdAcrossRetriesAndMarksFailedAtMaxRetries() {
        KafkaTemplate<String, String> failingTemplate = mock(KafkaTemplate.class);
        CompletableFuture<org.springframework.kafka.support.SendResult<String, String>> failed = new CompletableFuture<>();
        failed.completeExceptionally(new RuntimeException("Broker unavailable"));
        when(failingTemplate.send(any(org.apache.kafka.clients.producer.ProducerRecord.class))).thenReturn(failed);

        OutboxPublisher failingPublisher = new OutboxPublisher(
            outboxRepo, failingTemplate, txTemplate, "course-service", 10, 3, 0L, 60L, 5L, true
        );

        OutboxEvent saved = txTemplate.execute(status ->
            outboxService.enqueue("lms.course.retry-test", "c-r", "Course", "c-r",
                CourseCreatedEvent.EVENT_TYPE, 1, "corr-retry",
                new CourseCreatedEvent("c-r", "Retry", "i-1", "Elena", "cat-1", "DRAFT"))
        );
        String originalEventId = saved.getId();

        for (int attempt = 1; attempt <= 3; attempt++) {
            int ok = failingPublisher.publishPendingBatch();
            assertEquals(0, ok);
            OutboxEvent check = outboxRepo.findById(originalEventId).orElseThrow();
            assertEquals(originalEventId, check.getId());
            assertEquals(attempt, check.getRetryCount());
            assertEquals(attempt < 3 ? OutboxStatus.PENDING : OutboxStatus.FAILED, check.getStatus());
        }
    }

    @Test
    void idempotencyDeduplicatesWithinSameConsumerGroup() {
        String eventId = UUID.randomUUID().toString();
        boolean first = txTemplate.execute(s -> idempotencyService.markIfFirstTime(eventId, "group-a", "lms.test"));
        boolean duplicate = txTemplate.execute(s -> idempotencyService.markIfFirstTime(eventId, "group-a", "lms.test"));
        boolean otherGroup = txTemplate.execute(s -> idempotencyService.markIfFirstTime(eventId, "group-b", "lms.test"));

        assertTrue(first);
        assertFalse(duplicate);
        assertTrue(otherGroup);
    }

    @Test
    void transientFailureRetriesThreeTimesThenRoutesToDltWhileInvalidGoesImmediatelyToDlt() throws Exception {
        TRANSIENT_ATTEMPTS.set(0);
        INVALID_ATTEMPTS.set(0);

        kafkaTemplate.send("lms.test.reliability.transient", "k1", "{\"test\":1}").get();
        kafkaTemplate.send("lms.test.reliability.invalid", "k2", "{bad}").get();

        try (Consumer<String, String> transientDlt = createConsumer("verify-transient-dlt");
             Consumer<String, String> invalidDlt = createConsumer("verify-invalid-dlt")) {
            transientDlt.subscribe(List.of("lms.test.reliability.transient.dlt"));
            invalidDlt.subscribe(List.of("lms.test.reliability.invalid.dlt"));

            ConsumerRecord<String, String> tRec = KafkaTestUtils.getSingleRecord(
                transientDlt, "lms.test.reliability.transient.dlt", Duration.ofSeconds(15));
            ConsumerRecord<String, String> iRec = KafkaTestUtils.getSingleRecord(
                invalidDlt, "lms.test.reliability.invalid.dlt", Duration.ofSeconds(15));

            assertNotNull(tRec);
            assertNotNull(iRec);
            // 1 initial attempt + 3 retries = 4 total invocations
            assertEquals(4, TRANSIENT_ATTEMPTS.get());
            // Non-retryable EventValidationException = 1 invocation, 0 retries
            assertEquals(1, INVALID_ATTEMPTS.get());
        }
    }

    private Consumer<String, String> createConsumer(String groupId) {
        Map<String, Object> props = KafkaTestUtils.consumerProps(groupId, "true", embeddedKafka);
        props.put(ConsumerConfig.AUTO_OFFSET_RESET_CONFIG, "earliest");
        return new DefaultKafkaConsumerFactory<>(props, new StringDeserializer(), new StringDeserializer()).createConsumer();
    }
}
