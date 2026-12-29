package edu.learnsphere.events;

/**
 * Thrown when an inbound Kafka event envelope fails structural, type, or producer validation.
 * Consumers should treat this as non-retryable and route the record to the dead-letter topic.
 */
public class EventValidationException extends RuntimeException {
    public EventValidationException(String message) {
        super(message);
    }
}
