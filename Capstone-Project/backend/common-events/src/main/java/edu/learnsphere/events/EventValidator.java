package edu.learnsphere.events;

import edu.learnsphere.events.assessment.AssignmentGradedEvent;
import edu.learnsphere.events.assessment.QuizPassedEvent;
import edu.learnsphere.events.certificate.CertificateIssuedEvent;
import edu.learnsphere.events.certificate.CertificateRevokedEvent;
import edu.learnsphere.events.course.CourseCreatedEvent;
import edu.learnsphere.events.course.CoursePublishedEvent;
import edu.learnsphere.events.course.CourseRejectedEvent;
import edu.learnsphere.events.course.CourseUpdatedEvent;
import edu.learnsphere.events.enrollment.CourseCompletedEvent;
import edu.learnsphere.events.enrollment.EnrollmentCreatedEvent;
import edu.learnsphere.events.enrollment.LessonCompletedEvent;
import edu.learnsphere.events.notification.NotificationCreatedEvent;
import edu.learnsphere.events.notification.NotificationRequestedEvent;
import edu.learnsphere.events.user.UserRegisteredEvent;
import edu.learnsphere.events.user.UserRoleChangedEvent;
import edu.learnsphere.events.user.UserStatusChangedEvent;
import edu.learnsphere.events.user.UserUpdatedEvent;

import java.util.Map;
import java.util.Set;

/**
 * Validates inbound Kafka EventEnvelope metadata and verifies producer identity per topic.
 * Never treats broker messages as implicitly trusted.
 */
public final class EventValidator {

    private static final Map<String, Set<String>> ALLOWED_PRODUCERS = Map.ofEntries(
        Map.entry(KafkaTopics.USER_REGISTERED, Set.of("auth-service")),
        Map.entry(KafkaTopics.USER_UPDATED, Set.of("user-service")),
        Map.entry(KafkaTopics.USER_STATUS_CHANGED, Set.of("user-service")),
        Map.entry(KafkaTopics.USER_ROLE_CHANGED, Set.of("user-service")),
        Map.entry(KafkaTopics.COURSE_CREATED, Set.of("course-service")),
        Map.entry(KafkaTopics.COURSE_UPDATED, Set.of("course-service")),
        Map.entry(KafkaTopics.COURSE_PUBLISHED, Set.of("course-service")),
        Map.entry(KafkaTopics.COURSE_REJECTED, Set.of("course-service")),
        Map.entry(KafkaTopics.ENROLLMENT_CREATED, Set.of("enrollment-service")),
        Map.entry(KafkaTopics.LESSON_COMPLETED, Set.of("enrollment-service")),
        Map.entry(KafkaTopics.COURSE_COMPLETED, Set.of("enrollment-service")),
        Map.entry(KafkaTopics.QUIZ_PASSED, Set.of("assessment-service")),
        Map.entry(KafkaTopics.ASSIGNMENT_GRADED, Set.of("assessment-service")),
        Map.entry(KafkaTopics.CERTIFICATE_ISSUED, Set.of("certificate-service")),
        Map.entry(KafkaTopics.CERTIFICATE_REVOKED, Set.of("certificate-service")),
        Map.entry(KafkaTopics.NOTIFICATION_REQUESTED, Set.of(
            "auth-service", "user-service", "course-service", "content-service",
            "enrollment-service", "assessment-service", "certificate-service", "feedback-service"
        )),
        Map.entry(KafkaTopics.NOTIFICATION_CREATED, Set.of("notification-service"))
    );

    private static final Map<String, String> EXPECTED_EVENT_TYPES = Map.ofEntries(
        Map.entry(KafkaTopics.USER_REGISTERED, UserRegisteredEvent.EVENT_TYPE),
        Map.entry(KafkaTopics.USER_UPDATED, UserUpdatedEvent.EVENT_TYPE),
        Map.entry(KafkaTopics.USER_STATUS_CHANGED, UserStatusChangedEvent.EVENT_TYPE),
        Map.entry(KafkaTopics.USER_ROLE_CHANGED, UserRoleChangedEvent.EVENT_TYPE),
        Map.entry(KafkaTopics.COURSE_CREATED, CourseCreatedEvent.EVENT_TYPE),
        Map.entry(KafkaTopics.COURSE_UPDATED, CourseUpdatedEvent.EVENT_TYPE),
        Map.entry(KafkaTopics.COURSE_PUBLISHED, CoursePublishedEvent.EVENT_TYPE),
        Map.entry(KafkaTopics.COURSE_REJECTED, CourseRejectedEvent.EVENT_TYPE),
        Map.entry(KafkaTopics.ENROLLMENT_CREATED, EnrollmentCreatedEvent.EVENT_TYPE),
        Map.entry(KafkaTopics.LESSON_COMPLETED, LessonCompletedEvent.EVENT_TYPE),
        Map.entry(KafkaTopics.COURSE_COMPLETED, CourseCompletedEvent.EVENT_TYPE),
        Map.entry(KafkaTopics.QUIZ_PASSED, QuizPassedEvent.EVENT_TYPE),
        Map.entry(KafkaTopics.ASSIGNMENT_GRADED, AssignmentGradedEvent.EVENT_TYPE),
        Map.entry(KafkaTopics.CERTIFICATE_ISSUED, CertificateIssuedEvent.EVENT_TYPE),
        Map.entry(KafkaTopics.CERTIFICATE_REVOKED, CertificateRevokedEvent.EVENT_TYPE),
        Map.entry(KafkaTopics.NOTIFICATION_REQUESTED, NotificationRequestedEvent.EVENT_TYPE),
        Map.entry(KafkaTopics.NOTIFICATION_CREATED, NotificationCreatedEvent.EVENT_TYPE)
    );

    private EventValidator() {
    }

    public static <T> void validateEnvelope(String topic, EventEnvelope<T> envelope) {
        if (topic == null || topic.isBlank()) {
            throw new EventValidationException("Topic must not be blank.");
        }
        if (envelope == null) {
            throw new EventValidationException("Event envelope must not be null for topic " + topic);
        }
        if (isBlank(envelope.eventId())) {
            throw new EventValidationException("Missing eventId on topic " + topic);
        }
        if (isBlank(envelope.eventType())) {
            throw new EventValidationException("Missing eventType on topic " + topic);
        }
        if (envelope.version() < 1) {
            throw new EventValidationException("Invalid event version " + envelope.version() + " on topic " + topic);
        }
        if (envelope.occurredAt() == null) {
            throw new EventValidationException("Missing occurredAt timestamp on topic " + topic);
        }
        if (isBlank(envelope.source())) {
            throw new EventValidationException("Missing source producer on topic " + topic);
        }
        if (isBlank(envelope.traceId())) {
            throw new EventValidationException("Missing traceId/correlationId on topic " + topic);
        }
        if (envelope.payload() == null) {
            throw new EventValidationException("Missing payload on topic " + topic);
        }

        Set<String> allowedProducers = ALLOWED_PRODUCERS.get(topic);
        if (allowedProducers != null && !allowedProducers.contains(envelope.source())) {
            throw new EventValidationException(
                "Unauthorized producer '" + envelope.source() + "' for topic " + topic
            );
        }

        String expectedType = EXPECTED_EVENT_TYPES.get(topic);
        if (expectedType != null && !expectedType.equals(envelope.eventType())) {
            throw new EventValidationException(
                "Unexpected eventType '" + envelope.eventType() + "' on topic " + topic + " (expected '" + expectedType + "')"
            );
        }
    }

    public static void requireNonBlank(String value, String fieldName) {
        if (isBlank(value)) {
            throw new EventValidationException("Required payload field '" + fieldName + "' must not be blank.");
        }
    }

    private static boolean isBlank(String s) {
        return s == null || s.isBlank();
    }
}
