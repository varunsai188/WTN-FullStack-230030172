package edu.learnsphere.events;

import java.time.Instant;
import java.util.UUID;

/**
 * Versioned metadata wrapper for every Kafka event emitted across LearnSphere microservices.
 * Contains no sensitive authentication credentials, password hashes, or tokens.
 */
public record EventEnvelope<T>(
    String eventId,
    String eventType,
    int version,
    Instant occurredAt,
    String source,
    String traceId,
    T payload
) {
    public static <T> EventEnvelope<T> of(String eventType, int version, String source, String traceId, T payload) {
        return new EventEnvelope<>(
            UUID.randomUUID().toString(),
            eventType,
            version,
            Instant.now(),
            source,
            traceId != null && !traceId.isBlank() ? traceId : UUID.randomUUID().toString(),
            payload
        );
    }
}
