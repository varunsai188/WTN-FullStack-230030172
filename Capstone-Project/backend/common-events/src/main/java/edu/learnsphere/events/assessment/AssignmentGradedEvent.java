package edu.learnsphere.events.assessment;

import java.math.BigDecimal;

/**
 * Published by assessment-service ONLY when a graded assignment result is published (published == true).
 * Unpublished grades must never be emitted onto shared Kafka topics.
 */
public record AssignmentGradedEvent(
    String submissionId,
    String assignmentId,
    String assignmentTitle,
    String courseId,
    String studentId,
    BigDecimal marks,
    int maxMarks,
    int passingScore,
    boolean passed,
    boolean mandatory,
    boolean published
) {
    public static final String EVENT_TYPE = "AssignmentGraded";
    public static final int VERSION = 1;
}
