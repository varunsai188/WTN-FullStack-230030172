package edu.learnsphere.course.kafka;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import edu.learnsphere.events.EventEnvelope;
import edu.learnsphere.events.EventObjectMapperFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

/**
 * Enqueues domain events into outbox_events within the caller's active business transaction.
 * Propagation.MANDATORY prevents accidentally persisting outbox events outside a business tx.
 */
@Service
public class OutboxService {

    private final OutboxEventRepository repository;
    private final ObjectMapper objectMapper = EventObjectMapperFactory.create();
    private final String serviceName;

    public OutboxService(
        OutboxEventRepository repository,
        @Value("${spring.application.name:course-service}") String serviceName
    ) {
        this.repository = repository;
        this.serviceName = serviceName;
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public <T> OutboxEvent enqueue(
        String topic,
        String eventKey,
        String aggregateType,
        String aggregateId,
        String eventType,
        int version,
        String traceId,
        T payload
    ) {
        EventEnvelope<T> envelope = EventEnvelope.of(eventType, version, serviceName, traceId, payload);
        String json;
        try {
            json = objectMapper.writeValueAsString(envelope);
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("Failed to serialize outbox event payload for " + eventType, ex);
        }
        OutboxEvent row = new OutboxEvent();
        row.setId(envelope.eventId());
        row.setAggregateType(aggregateType);
        row.setAggregateId(aggregateId);
        row.setTopic(topic);
        row.setEventKey(eventKey);
        row.setEventType(eventType);
        row.setTraceId(envelope.traceId());
        row.setPayloadJson(json);
        row.setStatus(OutboxStatus.PENDING);
        row.setRetryCount(0);
        row.setNextAttemptAt(Instant.now());
        return repository.save(row);
    }
}
