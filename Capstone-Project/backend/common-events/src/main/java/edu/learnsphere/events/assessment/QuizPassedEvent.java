package edu.learnsphere.events.assessment;

import java.math.BigDecimal;

/**
 * Published by assessment-service when a student passes a quiz attempt.
 * Contains no question answer keys or explanations.
 */
public record QuizPassedEvent(
    String attemptId,
    String quizId,
    String quizTitle,
    String courseId,
    String studentId,
    BigDecimal scorePercent,
    BigDecimal passingScore,
    boolean mandatory
) {
    public static final String EVENT_TYPE = "QuizPassed";
    public static final int VERSION = 1;
}
