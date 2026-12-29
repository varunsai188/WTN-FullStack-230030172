package edu.learnsphere.certificate.kafka;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import edu.learnsphere.certificate.service.CertificateService;
import edu.learnsphere.events.EventEnvelope;
import edu.learnsphere.events.EventObjectMapperFactory;
import edu.learnsphere.events.EventValidationException;
import edu.learnsphere.events.EventValidator;
import edu.learnsphere.events.KafkaTopics;
import edu.learnsphere.events.assessment.AssignmentGradedEvent;
import edu.learnsphere.events.assessment.QuizPassedEvent;
import edu.learnsphere.events.enrollment.CourseCompletedEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Triggers authoritative certificate eligibility rechecks when completion or mandatory
 * assessment events arrive. Never issues a certificate solely from a single event.
 */
@Component
public class CertificateEligibilityEventConsumer {

    private static final Logger log = LoggerFactory.getLogger(CertificateEligibilityEventConsumer.class);
    private static final String CONSUMER_GROUP = "certificate-service";

    private final CertificateService certificateService;
    private final IdempotencyService idempotencyService;
    private final ObjectMapper objectMapper = EventObjectMapperFactory.create();

    public CertificateEligibilityEventConsumer(CertificateService certificateService, IdempotencyService idempotencyService) {
        this.certificateService = certificateService;
        this.idempotencyService = idempotencyService;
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
            var issued = certificateService.recheckAndIssueIfEligible(ev.studentId(), ev.courseId(), env.traceId());
            log.info("Rechecked certificate eligibility after CourseCompleted studentId={} courseId={} issued={}",
                ev.studentId(), ev.courseId(), issued.isPresent());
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
        EventValidator.requireNonBlank(ev.courseId(), "courseId");

        withCorrelation(env.traceId(), () -> {
            if (!idempotencyService.markIfFirstTime(env.eventId(), CONSUMER_GROUP, KafkaTopics.QUIZ_PASSED)) return;
            if (!ev.mandatory()) {
                log.info("Skipping certificate recheck for non-mandatory quizId={}", ev.quizId());
                return;
            }
            var issued = certificateService.recheckAndIssueIfEligible(ev.studentId(), ev.courseId(), env.traceId());
            log.info("Rechecked certificate eligibility after QuizPassed studentId={} courseId={} issued={}",
                ev.studentId(), ev.courseId(), issued.isPresent());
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
        EventValidator.requireNonBlank(ev.courseId(), "courseId");

        withCorrelation(env.traceId(), () -> {
            if (!idempotencyService.markIfFirstTime(env.eventId(), CONSUMER_GROUP, KafkaTopics.ASSIGNMENT_GRADED)) return;
            if (!ev.published() || !ev.mandatory() || !ev.passed()) {
                log.info("Skipping certificate recheck for assignmentId={} published={} mandatory={} passed={}",
                    ev.assignmentId(), ev.published(), ev.mandatory(), ev.passed());
                return;
            }
            var issued = certificateService.recheckAndIssueIfEligible(ev.studentId(), ev.courseId(), env.traceId());
            log.info("Rechecked certificate eligibility after AssignmentGraded studentId={} courseId={} issued={}",
                ev.studentId(), ev.courseId(), issued.isPresent());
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
