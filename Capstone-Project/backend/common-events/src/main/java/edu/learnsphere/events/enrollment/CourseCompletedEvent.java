package edu.learnsphere.events.enrollment;

import java.math.BigDecimal;

/**
 * Published by enrollment-service when a student reaches 100% lesson completion for a course.
 */
public record CourseCompletedEvent(
    String enrollmentId,
    String studentId,
    String courseId,
    String courseTitle,
    String instructorId,
    BigDecimal progressPercent
) {
    public static final String EVENT_TYPE = "CourseCompleted";
    public static final int VERSION = 1;
}
