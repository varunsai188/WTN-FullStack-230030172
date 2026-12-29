package edu.learnsphere.events.course;

/**
 * Published by course-service when an instructor creates a new DRAFT course.
 */
public record CourseCreatedEvent(
    String courseId,
    String title,
    String instructorId,
    String instructorName,
    String categoryId,
    String status
) {
    public static final String EVENT_TYPE = "CourseCreated";
    public static final int VERSION = 1;
}
