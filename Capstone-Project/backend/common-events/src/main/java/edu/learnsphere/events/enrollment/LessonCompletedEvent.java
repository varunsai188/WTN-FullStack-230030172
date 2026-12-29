package edu.learnsphere.events.enrollment;

import java.math.BigDecimal;

/**
 * Published by enrollment-service when a student marks a lesson complete.
 */
public record LessonCompletedEvent(
    String enrollmentId,
    String studentId,
    String courseId,
    String lessonId,
    BigDecimal progressPercent
) {
    public static final String EVENT_TYPE = "LessonCompleted";
    public static final int VERSION = 1;
}
