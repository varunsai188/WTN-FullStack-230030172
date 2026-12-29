package edu.learnsphere.course.kafka;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Provides consumer-side idempotency backed by processed_events inside the consumer transaction.
 */
@Service
public class IdempotencyService {

    private static final Logger log = LoggerFactory.getLogger(IdempotencyService.class);
    private final ProcessedEventRepository repository;

    public IdempotencyService(ProcessedEventRepository repository) {
        this.repository = repository;
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public boolean markIfFirstTime(String eventId, String consumerGroup, String topic) {
        ProcessedEvent.PK pk = new ProcessedEvent.PK(eventId, consumerGroup);
        if (repository.existsById(pk)) {
            log.info("Duplicate event skipped eventId={} group={} topic={}", eventId, consumerGroup, topic);
            return false;
        }
        try {
            ProcessedEvent record = new ProcessedEvent();
            record.setEventId(eventId);
            record.setConsumerGroup(consumerGroup);
            record.setTopic(topic);
            repository.saveAndFlush(record);
            return true;
        } catch (DataIntegrityViolationException ex) {
            log.info("Concurrent duplicate event skipped eventId={} group={} topic={}", eventId, consumerGroup, topic);
            return false;
        }
    }
}
