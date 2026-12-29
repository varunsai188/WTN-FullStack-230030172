package edu.learnsphere.certificate.kafka;

public enum OutboxStatus {
    PENDING, PROCESSING, SENT, FAILED
}
