package edu.learnsphere.events.course;

/**
 * Published by course-service when an administrator approves and publishes a course.
 */
public record CoursePublishedEvent(
    String courseId,
    String title,
    String instructorId,
    String instructorName,
    String categoryId,
    String approvedBy
) {
    public static final String EVENT_TYPE = "CoursePublished";
    public static final int VERSION = 1;
}
