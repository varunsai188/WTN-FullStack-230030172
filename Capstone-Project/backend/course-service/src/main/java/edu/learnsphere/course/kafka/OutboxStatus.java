package edu.learnsphere.course.kafka;

public enum OutboxStatus {
    PENDING, PROCESSING, SENT, FAILED
}
