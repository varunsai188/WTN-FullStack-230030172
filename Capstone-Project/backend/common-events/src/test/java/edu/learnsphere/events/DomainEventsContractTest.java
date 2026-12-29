package edu.learnsphere.events;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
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
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;

class DomainEventsContractTest {

    private final ObjectMapper mapper = EventObjectMapperFactory.create();

    @Test
    void preservesExactEnvelopeJsonFieldNames() throws Exception {
        EventEnvelope<CoursePublishedEvent> env = EventEnvelope.of(
            CoursePublishedEvent.EVENT_TYPE,
            CoursePublishedEvent.VERSION,
            "course-service",
            "corr-123",
            new CoursePublishedEvent("c-1", "Spring Boot", "ins-1", "Dr. Elena", "cat-1", "adm-1")
        );

        JsonNode tree = mapper.readTree(mapper.writeValueAsString(env));
        List<String> expectedFields = List.of("eventId", "eventType", "version", "occurredAt", "source", "traceId", "payload");
        assertEquals(Set.copyOf(expectedFields), Set.copyOf(iteratorToList(tree.fieldNames())));
        assertEquals("corr-123", tree.get("traceId").asText());
        assertEquals("course-service", tree.get("source").asText());
        assertEquals(1, tree.get("version").asInt());
    }

    @Test
    void roundTripsAllStage3DomainEvents() throws Exception {
        roundTrip(KafkaTopics.COURSE_CREATED, "course-service", CourseCreatedEvent.EVENT_TYPE,
            new CourseCreatedEvent("c-1", "Java", "i-1", "Elena", "cat-1", "DRAFT"),
            new TypeReference<EventEnvelope<CourseCreatedEvent>>() {});
        roundTrip(KafkaTopics.COURSE_UPDATED, "course-service", CourseUpdatedEvent.EVENT_TYPE,
            new CourseUpdatedEvent("c-1", "Java 21", "i-1", "cat-1", "DRAFT"),
            new TypeReference<EventEnvelope<CourseUpdatedEvent>>() {});
        roundTrip(KafkaTopics.COURSE_PUBLISHED, "course-service", CoursePublishedEvent.EVENT_TYPE,
            new CoursePublishedEvent("c-1", "Java 21", "i-1", "Elena", "cat-1", "adm-1"),
            new TypeReference<EventEnvelope<CoursePublishedEvent>>() {});
        roundTrip(KafkaTopics.COURSE_REJECTED, "course-service", CourseRejectedEvent.EVENT_TYPE,
            new CourseRejectedEvent("c-1", "Java 21", "i-1", "adm-1", "Needs syllabus"),
            new TypeReference<EventEnvelope<CourseRejectedEvent>>() {});

        roundTrip(KafkaTopics.ENROLLMENT_CREATED, "enrollment-service", EnrollmentCreatedEvent.EVENT_TYPE,
            new EnrollmentCreatedEvent("e-1", "s-1", "c-1", "Java 21", "i-1"),
            new TypeReference<EventEnvelope<EnrollmentCreatedEvent>>() {});
        roundTrip(KafkaTopics.LESSON_COMPLETED, "enrollment-service", LessonCompletedEvent.EVENT_TYPE,
            new LessonCompletedEvent("e-1", "s-1", "c-1", "l-1", new BigDecimal("50.00")),
            new TypeReference<EventEnvelope<LessonCompletedEvent>>() {});
        roundTrip(KafkaTopics.COURSE_COMPLETED, "enrollment-service", CourseCompletedEvent.EVENT_TYPE,
            new CourseCompletedEvent("e-1", "s-1", "c-1", "Java 21", "i-1", new BigDecimal("100.00")),
            new TypeReference<EventEnvelope<CourseCompletedEvent>>() {});

        roundTrip(KafkaTopics.QUIZ_PASSED, "assessment-service", QuizPassedEvent.EVENT_TYPE,
            new QuizPassedEvent("att-1", "q-1", "JWT Quiz", "c-1", "s-1", new BigDecimal("90.00"), new BigDecimal("60.00"), true),
            new TypeReference<EventEnvelope<QuizPassedEvent>>() {});
        roundTrip(KafkaTopics.ASSIGNMENT_GRADED, "assessment-service", AssignmentGradedEvent.EVENT_TYPE,
            new AssignmentGradedEvent("sub-1", "a-1", "REST Lab", "c-1", "s-1", new BigDecimal("85.00"), 100, 50, true, true, true),
            new TypeReference<EventEnvelope<AssignmentGradedEvent>>() {});

        roundTrip(KafkaTopics.CERTIFICATE_ISSUED, "certificate-service", CertificateIssuedEvent.EVENT_TYPE,
            new CertificateIssuedEvent("cert-1", "LS-2026-ABC123", "s-1", "Aarav", "c-1", "Java 21", new BigDecimal("92.50")),
            new TypeReference<EventEnvelope<CertificateIssuedEvent>>() {});
        roundTrip(KafkaTopics.CERTIFICATE_REVOKED, "certificate-service", CertificateRevokedEvent.EVENT_TYPE,
            new CertificateRevokedEvent("cert-1", "LS-2026-ABC123", "s-1", "c-1", "Java 21", "adm-1", "Audit"),
            new TypeReference<EventEnvelope<CertificateRevokedEvent>>() {});

        roundTrip(KafkaTopics.NOTIFICATION_REQUESTED, "course-service", NotificationRequestedEvent.EVENT_TYPE,
            new NotificationRequestedEvent("USER", "s-1", "INFO", "Welcome", "Hello!", "/dashboard"),
            new TypeReference<EventEnvelope<NotificationRequestedEvent>>() {});
        roundTrip(KafkaTopics.NOTIFICATION_CREATED, "notification-service", NotificationCreatedEvent.EVENT_TYPE,
            new NotificationCreatedEvent("n-1", "USER", "s-1", "INFO", "Welcome"),
            new TypeReference<EventEnvelope<NotificationCreatedEvent>>() {});
    }

    @Test
    void validatorRejectsSpoofedProducerWrongTypeAndMissingFields() {
        EventEnvelope<CoursePublishedEvent> valid = EventEnvelope.of(
            CoursePublishedEvent.EVENT_TYPE, 1, "course-service", "tr-1",
            new CoursePublishedEvent("c-1", "T", "i-1", "Elena", "cat-1", "adm-1")
        );
        assertDoesNotThrow(() -> EventValidator.validateEnvelope(KafkaTopics.COURSE_PUBLISHED, valid));

        EventEnvelope<CoursePublishedEvent> spoofed = new EventEnvelope<>(
            "evt-1", CoursePublishedEvent.EVENT_TYPE, 1, Instant.now(), "evil-service", "tr-1", valid.payload()
        );
        assertThrows(EventValidationException.class,
            () -> EventValidator.validateEnvelope(KafkaTopics.COURSE_PUBLISHED, spoofed));

        EventEnvelope<CoursePublishedEvent> wrongType = new EventEnvelope<>(
            "evt-2", "CourseDeleted", 1, Instant.now(), "course-service", "tr-1", valid.payload()
        );
        assertThrows(EventValidationException.class,
            () -> EventValidator.validateEnvelope(KafkaTopics.COURSE_PUBLISHED, wrongType));

        EventEnvelope<CoursePublishedEvent> badVersion = new EventEnvelope<>(
            "evt-3", CoursePublishedEvent.EVENT_TYPE, 0, Instant.now(), "course-service", "tr-1", valid.payload()
        );
        assertThrows(EventValidationException.class,
            () -> EventValidator.validateEnvelope(KafkaTopics.COURSE_PUBLISHED, badVersion));

        EventEnvelope<CoursePublishedEvent> missingPayload = new EventEnvelope<>(
            "evt-4", CoursePublishedEvent.EVENT_TYPE, 1, Instant.now(), "course-service", "tr-1", null
        );
        assertThrows(EventValidationException.class,
            () -> EventValidator.validateEnvelope(KafkaTopics.COURSE_PUBLISHED, missingPayload));

        assertThrows(EventValidationException.class, () -> EventValidator.requireNonBlank("  ", "courseId"));
    }

    @Test
    void dltNamingAppendsSuffixIdempotently() {
        assertEquals("lms.course.published.dlt", KafkaTopics.dlt(KafkaTopics.COURSE_PUBLISHED));
        assertEquals("lms.course.published.dlt", KafkaTopics.dlt("lms.course.published.dlt"));
        assertThrows(IllegalArgumentException.class, () -> KafkaTopics.dlt(" "));
    }

    private <T> void roundTrip(String topic, String source, String eventType, T payload, TypeReference<EventEnvelope<T>> typeRef) throws Exception {
        EventEnvelope<T> env = EventEnvelope.of(eventType, 1, source, "tr-test", payload);
        EventValidator.validateEnvelope(topic, env);
        String json = mapper.writeValueAsString(env);
        EventEnvelope<T> decoded = mapper.readValue(json, typeRef);
        assertEquals(env.eventId(), decoded.eventId());
        assertEquals(env.eventType(), decoded.eventType());
        assertEquals(env.source(), decoded.source());
        assertEquals(env.traceId(), decoded.traceId());
        assertEquals(env.payload(), decoded.payload());
    }

    private List<String> iteratorToList(java.util.Iterator<String> it) {
        java.util.ArrayList<String> list = new java.util.ArrayList<>();
        it.forEachRemaining(list::add);
        return list;
    }
}
