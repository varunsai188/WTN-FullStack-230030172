package edu.learnsphere.events.enrollment;

/**
 * Published by enrollment-service when a student completes free/demo enrollment in a published course.
 */
public record EnrollmentCreatedEvent(
    String enrollmentId,
    String studentId,
    String courseId,
    String courseTitle,
    String instructorId
) {
    public static final String EVENT_TYPE = "EnrollmentCreated";
    public static final int VERSION = 1;
}
