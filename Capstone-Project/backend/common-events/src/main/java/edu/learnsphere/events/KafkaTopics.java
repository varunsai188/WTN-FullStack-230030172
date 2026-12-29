package edu.learnsphere.events;

/**
 * Canonical Apache Kafka topic names for LearnSphere LMS domain events.
 */
public final class KafkaTopics {

    public static final String DLT_SUFFIX = ".dlt";

    // Stage 1 — Identity & User Management (preserved)
    public static final String USER_REGISTERED = "lms.user.registered";
    public static final String USER_UPDATED = "lms.user.updated";
    public static final String USER_STATUS_CHANGED = "lms.user.status-changed";
    public static final String USER_ROLE_CHANGED = "lms.user.role-changed";

    // Stage 3 — Course lifecycle
    public static final String COURSE_CREATED = "lms.course.created";
    public static final String COURSE_UPDATED = "lms.course.updated";
    public static final String COURSE_PUBLISHED = "lms.course.published";
    public static final String COURSE_REJECTED = "lms.course.rejected";

    // Stage 3 — Enrollment & Progress
    public static final String ENROLLMENT_CREATED = "lms.enrollment.created";
    public static final String LESSON_COMPLETED = "lms.enrollment.lesson-completed";
    public static final String COURSE_COMPLETED = "lms.enrollment.course-completed";

    // Stage 3 — Assessments
    public static final String QUIZ_PASSED = "lms.assessment.quiz-passed";
    public static final String ASSIGNMENT_GRADED = "lms.assessment.assignment-graded";

    // Stage 3 — Certificates
    public static final String CERTIFICATE_ISSUED = "lms.certificate.issued";
    public static final String CERTIFICATE_REVOKED = "lms.certificate.revoked";

    // Stage 3 — Notifications
    public static final String NOTIFICATION_REQUESTED = "lms.notification.requested";
    public static final String NOTIFICATION_CREATED = "lms.notification.created";

    public static String dlt(String topic) {
        if (topic == null || topic.isBlank()) {
            throw new IllegalArgumentException("Topic name must not be blank.");
        }
        return topic.endsWith(DLT_SUFFIX) ? topic : topic + DLT_SUFFIX;
    }

    private KafkaTopics() {
    }
}
