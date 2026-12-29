package edu.learnsphere.assessment.kafka;

public enum OutboxStatus {
    PENDING, PROCESSING, SENT, FAILED
}
