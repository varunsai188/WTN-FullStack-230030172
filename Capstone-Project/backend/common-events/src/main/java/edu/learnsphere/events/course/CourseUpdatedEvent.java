package edu.learnsphere.events.course;

/**
 * Published by course-service when course metadata is updated.
 */
public record CourseUpdatedEvent(
    String courseId,
    String title,
    String instructorId,
    String categoryId,
    String status
) {
    public static final String EVENT_TYPE = "CourseUpdated";
    public static final int VERSION = 1;
}
