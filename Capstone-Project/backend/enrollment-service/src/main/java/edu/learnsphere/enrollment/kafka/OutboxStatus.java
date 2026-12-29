package edu.learnsphere.enrollment.kafka;

public enum OutboxStatus {
    PENDING, PROCESSING, SENT, FAILED
}
