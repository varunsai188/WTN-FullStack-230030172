package edu.learnsphere.events;

/**
 * Canonical Kafka record header names propagated alongside EventEnvelope payloads.
 */
public final class KafkaHeadersConstants {

    public static final String CORRELATION_ID = "correlation-id";
    public static final String EVENT_ID = "event-id";
    public static final String EVENT_TYPE = "event-type";
    public static final String EVENT_SOURCE = "event-source";
    public static final String EVENT_VERSION = "event-version";

    private KafkaHeadersConstants() {
    }
}
