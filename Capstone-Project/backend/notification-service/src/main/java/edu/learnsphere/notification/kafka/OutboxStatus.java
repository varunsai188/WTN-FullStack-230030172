package edu.learnsphere.notification.kafka;

public enum OutboxStatus {
    PENDING, PROCESSING, SENT, FAILED
}
