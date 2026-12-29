package edu.learnsphere.course.kafka;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import edu.learnsphere.course.repository.CourseRepository;
import edu.learnsphere.events.EventEnvelope;
import edu.learnsphere.events.EventObjectMapperFactory;
import edu.learnsphere.events.EventValidationException;
import edu.learnsphere.events.EventValidator;
import edu.learnsphere.events.KafkaTopics;
import edu.learnsphere.events.enrollment.EnrollmentCreatedEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Consumes EnrollmentCreated events idempotently to keep course enrolled_count updated.
 * Validates producer identity, event metadata, payload fields, and course existence
 * before performing an atomic SQL increment.
 */
@Component
public class EnrollmentEventConsumer {

    private static final Logger log = LoggerFactory.getLogger(EnrollmentEventConsumer.class);
    private static final String CONSUMER_GROUP = "course-service";

    private final CourseRepository courseRepository;
    private final IdempotencyService idempotencyService;
    private final ObjectMapper objectMapper = EventObjectMapperFactory.create();

    public EnrollmentEventConsumer(CourseRepository courseRepository, IdempotencyService idempotencyService) {
        this.courseRepository = courseRepository;
        this.idempotencyService = idempotencyService;
    }

    @KafkaListener(topics = KafkaTopics.ENROLLMENT_CREATED, groupId = CONSUMER_GROUP)
    @Transactional
    public void onEnrollmentCreated(String message) throws JsonProcessingException {
        if (message == null || message.isBlank()) {
            throw new EventValidationException("Empty EnrollmentCreated message payload.");
        }
        EventEnvelope<EnrollmentCreatedEvent> envelope = objectMapper.readValue(message, new TypeReference<>() {});
        EventValidator.validateEnvelope(KafkaTopics.ENROLLMENT_CREATED, envelope);

        EnrollmentCreatedEvent event = envelope.payload();
        EventValidator.requireNonBlank(event.enrollmentId(), "enrollmentId");
        EventValidator.requireNonBlank(event.studentId(), "studentId");
        EventValidator.requireNonBlank(event.courseId(), "courseId");
        EventValidator.requireNonBlank(event.instructorId(), "instructorId");

        String previousCorrelation = MDC.get("correlationId");
        MDC.put("correlationId", envelope.traceId());
        try {
            if (!idempotencyService.markIfFirstTime(envelope.eventId(), CONSUMER_GROUP, KafkaTopics.ENROLLMENT_CREATED)) {
                return;
            }
            int updated = courseRepository.incrementEnrolledCount(event.courseId());
            if (updated == 0) {
                throw new EventValidationException("Course not found for EnrollmentCreated courseId=" + event.courseId());
            }
            log.info("Incremented enrolled_count courseId={} eventId={} traceId={}",
                event.courseId(), envelope.eventId(), envelope.traceId());
        } finally {
            if (previousCorrelation == null) {
                MDC.remove("correlationId");
            } else {
                MDC.put("correlationId", previousCorrelation);
            }
        }
    }
}
