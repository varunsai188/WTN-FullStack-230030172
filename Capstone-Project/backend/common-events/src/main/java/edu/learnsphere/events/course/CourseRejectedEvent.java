package edu.learnsphere.events.course;

/**
 * Published by course-service when an administrator rejects a pending course.
 */
public record CourseRejectedEvent(
    String courseId,
    String title,
    String instructorId,
    String rejectedBy,
    String reason
) {
    public static final String EVENT_TYPE = "CourseRejected";
    public static final int VERSION = 1;
}
