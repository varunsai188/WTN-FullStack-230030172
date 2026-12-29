package edu.learnsphere.notification.kafka;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import edu.learnsphere.events.EventEnvelope;
import edu.learnsphere.events.EventObjectMapperFactory;
import edu.learnsphere.events.EventValidationException;
import edu.learnsphere.events.EventValidator;
import edu.learnsphere.events.KafkaTopics;
import edu.learnsphere.events.assessment.AssignmentGradedEvent;
import edu.learnsphere.events.assessment.QuizPassedEvent;
import edu.learnsphere.events.certificate.CertificateIssuedEvent;
import edu.learnsphere.events.certificate.CertificateRevokedEvent;
import edu.learnsphere.events.course.CoursePublishedEvent;
import edu.learnsphere.events.course.CourseRejectedEvent;
import edu.learnsphere.events.enrollment.CourseCompletedEvent;
import edu.learnsphere.events.enrollment.EnrollmentCreatedEvent;
import edu.learnsphere.notification.dto.NotificationDtos.CreateNotificationRequest;
import edu.learnsphere.notification.entity.TargetType;
import edu.learnsphere.notification.service.NotificationService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Consumes domain events idempotently to create strictly targeted student/instructor notifications.
 * Private grade and certificate details are always addressed to TargetType.USER (never broadcast).
 */
@Component
public class DomainNotificationEventConsumer {

    private static final Logger log = LoggerFactory.getLogger(DomainNotificationEventConsumer.class);
    private static final String CONSUMER_GROUP = "notification-service";

    private final NotificationService notificationService;
    private final IdempotencyService idempotencyService;
    private final ObjectMapper objectMapper = EventObjectMapperFactory.create();

    public DomainNotificationEventConsumer(NotificationService notificationService, IdempotencyService idempotencyService) {
        this.notificationService = notificationService;
        this.idempotencyService = idempotencyService;
    }

    @KafkaListener(topics = KafkaTopics.COURSE_PUBLISHED, groupId = CONSUMER_GROUP)
    @Transactional
    public void onCoursePublished(String message) throws JsonProcessingException {
        requireNonEmpty(message, KafkaTopics.COURSE_PUBLISHED);
        EventEnvelope<CoursePublishedEvent> env = objectMapper.readValue(message, new TypeReference<>() {});
        EventValidator.validateEnvelope(KafkaTopics.COURSE_PUBLISHED, env);
        CoursePublishedEvent ev = env.payload();
        EventValidator.requireNonBlank(ev.courseId(), "courseId");
        EventValidator.requireNonBlank(ev.instructorId(), "instructorId");
        withCorrelation(env.traceId(), () -> {
            if (!idempotencyService.markIfFirstTime(env.eventId(), CONSUMER_GROUP, KafkaTopics.COURSE_PUBLISHED)) return;
            notificationService.createNotification(new CreateNotificationRequest(
                TargetType.USER, ev.instructorId(), "COURSE",
                "Course Published: " + ev.title(),
                "Your course \"" + ev.title() + "\" has been approved and is now live in the catalog.",
                "/courses/" + ev.courseId()
            ));
        });
    }

    @KafkaListener(topics = KafkaTopics.COURSE_REJECTED, groupId = CONSUMER_GROUP)
    @Transactional
    public void onCourseRejected(String message) throws JsonProcessingException {
        requireNonEmpty(message, KafkaTopics.COURSE_REJECTED);
        EventEnvelope<CourseRejectedEvent> env = objectMapper.readValue(message, new TypeReference<>() {});
        EventValidator.validateEnvelope(KafkaTopics.COURSE_REJECTED, env);
        CourseRejectedEvent ev = env.payload();
        EventValidator.requireNonBlank(ev.courseId(), "courseId");
        EventValidator.requireNonBlank(ev.instructorId(), "instructorId");
        withCorrelation(env.traceId(), () -> {
            if (!idempotencyService.markIfFirstTime(env.eventId(), CONSUMER_GROUP, KafkaTopics.COURSE_REJECTED)) return;
            String reason = ev.reason() != null && !ev.reason().isBlank() ? ev.reason() : "Review required.";
            notificationService.createNotification(new CreateNotificationRequest(
                TargetType.USER, ev.instructorId(), "WARNING",
                "Course Needs Revision: " + ev.title(),
                "Your course submission was rejected. Reason: " + reason,
                "/instructor/courses"
            ));
        });
    }

    @KafkaListener(topics = KafkaTopics.ENROLLMENT_CREATED, groupId = CONSUMER_GROUP)
    @Transactional
    public void onEnrollmentCreated(String message) throws JsonProcessingException {
        requireNonEmpty(message, KafkaTopics.ENROLLMENT_CREATED);
        EventEnvelope<EnrollmentCreatedEvent> env = objectMapper.readValue(message, new TypeReference<>() {});
        EventValidator.validateEnvelope(KafkaTopics.ENROLLMENT_CREATED, env);
        EnrollmentCreatedEvent ev = env.payload();
        EventValidator.requireNonBlank(ev.studentId(), "studentId");
        EventValidator.requireNonBlank(ev.instructorId(), "instructorId");
        EventValidator.requireNonBlank(ev.courseId(), "courseId");
        withCorrelation(env.traceId(), () -> {
            if (!idempotencyService.markIfFirstTime(env.eventId(), CONSUMER_GROUP, KafkaTopics.ENROLLMENT_CREATED)) return;
            notificationService.createNotification(new CreateNotificationRequest(
                TargetType.USER, ev.studentId(), "COURSE",
                "Enrolled in " + ev.courseTitle(),
                "You are now enrolled in \"" + ev.courseTitle() + "\". Start learning anytime!",
                "/student/courses/" + ev.courseId()
            ));
            notificationService.createNotification(new CreateNotificationRequest(
                TargetType.USER, ev.instructorId(), "INFO",
                "New Enrollment: " + ev.courseTitle(),
                "A new student enrolled in \"" + ev.courseTitle() + "\".",
                "/instructor/progress"
            ));
        });
    }

    @KafkaListener(topics = KafkaTopics.COURSE_COMPLETED, groupId = CONSUMER_GROUP)
    @Transactional
    public void onCourseCompleted(String message) throws JsonProcessingException {
        requireNonEmpty(message, KafkaTopics.COURSE_COMPLETED);
        EventEnvelope<CourseCompletedEvent> env = objectMapper.readValue(message, new TypeReference<>() {});
        EventValidator.validateEnvelope(KafkaTopics.COURSE_COMPLETED, env);
        CourseCompletedEvent ev = env.payload();
        EventValidator.requireNonBlank(ev.studentId(), "studentId");
        EventValidator.requireNonBlank(ev.courseId(), "courseId");
        withCorrelation(env.traceId(), () -> {
            if (!idempotencyService.markIfFirstTime(env.eventId(), CONSUMER_GROUP, KafkaTopics.COURSE_COMPLETED)) return;
            notificationService.createNotification(new CreateNotificationRequest(
                TargetType.USER, ev.studentId(), "SUCCESS",
                "Course Completed: " + ev.courseTitle(),
                "Congratulations on completing 100% of lessons in \"" + ev.courseTitle() + "\". Complete any mandatory assessments to earn your certificate.",
                "/student/certificates"
            ));
        });
    }

    @KafkaListener(topics = KafkaTopics.QUIZ_PASSED, groupId = CONSUMER_GROUP)
    @Transactional
    public void onQuizPassed(String message) throws JsonProcessingException {
        requireNonEmpty(message, KafkaTopics.QUIZ_PASSED);
        EventEnvelope<QuizPassedEvent> env = objectMapper.readValue(message, new TypeReference<>() {});
        EventValidator.validateEnvelope(KafkaTopics.QUIZ_PASSED, env);
        QuizPassedEvent ev = env.payload();
        EventValidator.requireNonBlank(ev.studentId(), "studentId");
        EventValidator.requireNonBlank(ev.quizId(), "quizId");
        withCorrelation(env.traceId(), () -> {
            if (!idempotencyService.markIfFirstTime(env.eventId(), CONSUMER_GROUP, KafkaTopics.QUIZ_PASSED)) return;
            notificationService.createNotification(new CreateNotificationRequest(
                TargetType.USER, ev.studentId(), "ASSESSMENT",
                "Quiz Passed: " + ev.quizTitle(),
                "You passed \"" + ev.quizTitle() + "\" with a score of " + ev.scorePercent() + "%.",
                "/student/results"
            ));
        });
    }

    @KafkaListener(topics = KafkaTopics.ASSIGNMENT_GRADED, groupId = CONSUMER_GROUP)
    @Transactional
    public void onAssignmentGraded(String message) throws JsonProcessingException {
        requireNonEmpty(message, KafkaTopics.ASSIGNMENT_GRADED);
        EventEnvelope<AssignmentGradedEvent> env = objectMapper.readValue(message, new TypeReference<>() {});
        EventValidator.validateEnvelope(KafkaTopics.ASSIGNMENT_GRADED, env);
        AssignmentGradedEvent ev = env.payload();
        EventValidator.requireNonBlank(ev.studentId(), "studentId");
        EventValidator.requireNonBlank(ev.assignmentId(), "assignmentId");
        withCorrelation(env.traceId(), () -> {
            if (!idempotencyService.markIfFirstTime(env.eventId(), CONSUMER_GROUP, KafkaTopics.ASSIGNMENT_GRADED)) return;
            if (!ev.published()) {
                log.info("Suppressing notification for unpublished assignment grade assignmentId={}", ev.assignmentId());
                return;
            }
            notificationService.createNotification(new CreateNotificationRequest(
                TargetType.USER, ev.studentId(), "ASSESSMENT",
                "Assignment Graded: " + ev.assignmentTitle(),
                "Your grade for \"" + ev.assignmentTitle() + "\" is now published: " + ev.marks() + "/" + ev.maxMarks() + ".",
                "/student/results"
            ));
        });
    }

    @KafkaListener(topics = KafkaTopics.CERTIFICATE_ISSUED, groupId = CONSUMER_GROUP)
    @Transactional
    public void onCertificateIssued(String message) throws JsonProcessingException {
        requireNonEmpty(message, KafkaTopics.CERTIFICATE_ISSUED);
        EventEnvelope<CertificateIssuedEvent> env = objectMapper.readValue(message, new TypeReference<>() {});
        EventValidator.validateEnvelope(KafkaTopics.CERTIFICATE_ISSUED, env);
        CertificateIssuedEvent ev = env.payload();
        EventValidator.requireNonBlank(ev.studentId(), "studentId");
        EventValidator.requireNonBlank(ev.certificateCode(), "certificateCode");
        withCorrelation(env.traceId(), () -> {
            if (!idempotencyService.markIfFirstTime(env.eventId(), CONSUMER_GROUP, KafkaTopics.CERTIFICATE_ISSUED)) return;
            notificationService.createNotification(new CreateNotificationRequest(
                TargetType.USER, ev.studentId(), "SUCCESS",
                "Certificate Issued: " + ev.courseTitle(),
                "Your verified certificate (" + ev.certificateCode() + ") for \"" + ev.courseTitle() + "\" is ready.",
                "/student/certificates"
            ));
        });
    }

    @KafkaListener(topics = KafkaTopics.CERTIFICATE_REVOKED, groupId = CONSUMER_GROUP)
    @Transactional
    public void onCertificateRevoked(String message) throws JsonProcessingException {
        requireNonEmpty(message, KafkaTopics.CERTIFICATE_REVOKED);
        EventEnvelope<CertificateRevokedEvent> env = objectMapper.readValue(message, new TypeReference<>() {});
        EventValidator.validateEnvelope(KafkaTopics.CERTIFICATE_REVOKED, env);
        CertificateRevokedEvent ev = env.payload();
        EventValidator.requireNonBlank(ev.studentId(), "studentId");
        EventValidator.requireNonBlank(ev.certificateCode(), "certificateCode");
        withCorrelation(env.traceId(), () -> {
            if (!idempotencyService.markIfFirstTime(env.eventId(), CONSUMER_GROUP, KafkaTopics.CERTIFICATE_REVOKED)) return;
            String reason = ev.reason() != null && !ev.reason().isBlank() ? ev.reason() : "Administrative review.";
            notificationService.createNotification(new CreateNotificationRequest(
                TargetType.USER, ev.studentId(), "WARNING",
                "Certificate Revoked: " + ev.courseTitle(),
                "Certificate " + ev.certificateCode() + " has been revoked. Reason: " + reason,
                "/student/certificates"
            ));
        });
    }

    private void requireNonEmpty(String message, String topic) {
        if (message == null || message.isBlank()) {
            throw new EventValidationException("Empty event payload on topic " + topic);
        }
    }

    private void withCorrelation(String traceId, Runnable action) {
        String prev = MDC.get("correlationId");
        MDC.put("correlationId", traceId);
        try {
            action.run();
        } finally {
            if (prev == null) MDC.remove("correlationId");
            else MDC.put("correlationId", prev);
        }
    }
}
