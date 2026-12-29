package edu.learnsphere.course.kafka;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.learnsphere.course.dto.CategoryRequest;
import edu.learnsphere.course.dto.CourseUpsertRequest;
import edu.learnsphere.course.entity.Course;
import edu.learnsphere.course.entity.CourseLevel;
import edu.learnsphere.course.exception.CourseApiException;
import edu.learnsphere.course.repository.CourseRepository;
import edu.learnsphere.course.service.CourseService;
import edu.learnsphere.events.EventEnvelope;
import edu.learnsphere.events.EventObjectMapperFactory;
import edu.learnsphere.events.KafkaTopics;
import edu.learnsphere.events.enrollment.EnrollmentCreatedEvent;
import edu.learnsphere.security.AuthPrincipal;
import edu.learnsphere.security.UserRole;
import org.apache.kafka.clients.consumer.Consumer;
import org.apache.kafka.clients.consumer.ConsumerConfig;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.common.serialization.StringDeserializer;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.kafka.core.DefaultKafkaConsumerFactory;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.test.EmbeddedKafkaBroker;
import org.springframework.kafka.test.context.EmbeddedKafka;
import org.springframework.kafka.test.utils.KafkaTestUtils;
import org.springframework.test.annotation.DirtiesContext;

import java.math.BigDecimal;
import java.time.Duration;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:course_events_it;DB_CLOSE_DELAY=-1;MODE=MySQL",
    "spring.datasource.driver-class-name=org.h2.Driver",
    "spring.datasource.username=sa",
    "spring.datasource.password=",
    "spring.jpa.hibernate.ddl-auto=validate",
    "spring.flyway.enabled=true",
    "eureka.client.enabled=false",
    "spring.cloud.discovery.enabled=false",
    "learnsphere.security.allow-ephemeral-keys-in-dev=true",
    "learnsphere.kafka.outbox.enabled=false",
    "learnsphere.kafka.retry.max-retries=3",
    "learnsphere.kafka.retry.initial-interval-ms=50",
    "spring.kafka.bootstrap-servers=${spring.embedded.kafka.brokers}"
})
@EmbeddedKafka(
    partitions = 1,
    topics = {
        KafkaTopics.COURSE_CREATED,
        KafkaTopics.COURSE_UPDATED,
        KafkaTopics.COURSE_PUBLISHED,
        KafkaTopics.COURSE_REJECTED,
        KafkaTopics.ENROLLMENT_CREATED,
        KafkaTopics.ENROLLMENT_CREATED + ".dlt"
    }
)
@DirtiesContext
class CourseEventIntegrationTest {

    @Autowired CourseService courseService;
    @Autowired CourseRepository courseRepo;
    @Autowired OutboxEventRepository outboxRepo;
    @Autowired KafkaTemplate<String, String> kafkaTemplate;
    @Autowired EmbeddedKafkaBroker embeddedKafka;

    private final ObjectMapper mapper = EventObjectMapperFactory.create();

    @Test
    void lifecycleEmitsOutboxEventsAndFailedActionsDoNotEmitEvents() {
        AuthPrincipal admin = new AuthPrincipal("adm-1", "admin@ls.edu", UserRole.ADMIN);
        AuthPrincipal ins1 = new AuthPrincipal("ins-1", "ins1@ls.edu", UserRole.INSTRUCTOR);
        AuthPrincipal stu = new AuthPrincipal("stu-1", "stu@ls.edu", UserRole.STUDENT);

        var cat = courseService.createCategory(new CategoryRequest("Architecture", "System design", "layers", "#3730a3"), admin);
        var req = new CourseUpsertRequest(
            "Event-Driven Java", "Kafka mastery", "Complete Kafka outbox & consumer guide.",
            cat.id(), CourseLevel.Advanced, BigDecimal.ZERO, 20, null, null, "English",
            "Dr. Elena", List.of("Build pipelines"), List.of("Kafka", "Java"), List.of("Java 21")
        );

        // Failed create by student produces zero outbox rows
        long before = outboxRepo.count();
        assertThrows(CourseApiException.class, () -> courseService.createCourse(req, stu));
        assertEquals(before, outboxRepo.count());

        // Create -> CourseCreated
        var created = courseService.createCourse(req, ins1);
        assertTrue(outboxRepo.findAll().stream()
            .anyMatch(e -> KafkaTopics.COURSE_CREATED.equals(e.getTopic()) && e.getAggregateId().equals(created.id())));

        // Update -> CourseUpdated
        var updatedReq = new CourseUpsertRequest(
            "Event-Driven Java 21", "Kafka mastery", "Updated complete Kafka guide.",
            cat.id(), CourseLevel.Advanced, BigDecimal.ZERO, 22, null, null, "English",
            "Dr. Elena", List.of("Build pipelines"), List.of("Kafka", "Java"), List.of("Java 21")
        );
        courseService.updateCourse(created.id(), updatedReq, ins1);
        assertTrue(outboxRepo.findAll().stream()
            .anyMatch(e -> KafkaTopics.COURSE_UPDATED.equals(e.getTopic()) && e.getAggregateId().equals(created.id())));

        // Invalid approve before submit produces no CoursePublished
        assertThrows(CourseApiException.class, () -> courseService.approveCourse(created.id(), admin));
        assertFalse(outboxRepo.findAll().stream()
            .anyMatch(e -> KafkaTopics.COURSE_PUBLISHED.equals(e.getTopic()) && e.getAggregateId().equals(created.id())));

        // Submit -> Reject -> CourseRejected with reason
        courseService.submitForApproval(created.id(), ins1);
        courseService.rejectCourse(created.id(), "Add DLT lab", admin);
        assertTrue(outboxRepo.findAll().stream()
            .anyMatch(e -> KafkaTopics.COURSE_REJECTED.equals(e.getTopic())
                && e.getAggregateId().equals(created.id())
                && e.getPayloadJson().contains("Add DLT lab")));

        // Resubmit -> Approve -> CoursePublished
        courseService.submitForApproval(created.id(), ins1);
        courseService.approveCourse(created.id(), admin);
        assertTrue(outboxRepo.findAll().stream()
            .anyMatch(e -> KafkaTopics.COURSE_PUBLISHED.equals(e.getTopic()) && e.getAggregateId().equals(created.id())));
    }

    @Test
    void enrollmentCreatedConsumerIncrementsOnceAndRoutesInvalidEventsToDlt() throws Exception {
        AuthPrincipal admin = new AuthPrincipal("adm-2", "admin2@ls.edu", UserRole.ADMIN);
        AuthPrincipal ins1 = new AuthPrincipal("ins-2", "ins2@ls.edu", UserRole.INSTRUCTOR);
        var cat = courseService.createCategory(new CategoryRequest("Distributed", "Microservices", "cpu", "#2563eb"), admin);
        var req = new CourseUpsertRequest(
            "Microservices 101", "Spring Cloud", "Eureka, Gateway, Kafka.",
            cat.id(), CourseLevel.Intermediate, BigDecimal.ZERO, 16, null, null, "English",
            "Prof. Raj", List.of("Build services"), List.of("Spring"), List.of("Java")
        );
        var course = courseService.createCourse(req, ins1);
        assertEquals(0, courseRepo.findById(course.id()).orElseThrow().getEnrolledCount());

        EventEnvelope<EnrollmentCreatedEvent> validEnvelope = EventEnvelope.of(
            EnrollmentCreatedEvent.EVENT_TYPE, 1, "enrollment-service", "corr-enr-1",
            new EnrollmentCreatedEvent("enr-100", "stu-100", course.id(), course.title(), ins1.userId())
        );
        String validJson = mapper.writeValueAsString(validEnvelope);

        // Send the exact same event twice -> enrolled_count must become 1 (NOT 2!)
        kafkaTemplate.send(KafkaTopics.ENROLLMENT_CREATED, course.id(), validJson).get();
        kafkaTemplate.send(KafkaTopics.ENROLLMENT_CREATED, course.id(), validJson).get();

        // Wait until consumer processes valid event
        long deadline = System.currentTimeMillis() + 15000;
        while (System.currentTimeMillis() < deadline) {
            Course c = courseRepo.findById(course.id()).orElseThrow();
            if (c.getEnrolledCount() >= 1) break;
            Thread.sleep(150);
        }
        // Give duplicate delivery time to execute and verify it was skipped
        Thread.sleep(800);
        assertEquals(1, courseRepo.findById(course.id()).orElseThrow().getEnrolledCount());

        // Send spoofed producer event -> must route straight to DLT
        EventEnvelope<EnrollmentCreatedEvent> spoofed = EventEnvelope.of(
            EnrollmentCreatedEvent.EVENT_TYPE, 1, "untrusted-service", "corr-bad",
            new EnrollmentCreatedEvent("enr-bad", "stu-bad", course.id(), course.title(), ins1.userId())
        );
        kafkaTemplate.send(KafkaTopics.ENROLLMENT_CREATED, course.id(), mapper.writeValueAsString(spoofed)).get();

        try (Consumer<String, String> dltConsumer = createConsumer("verify-enr-dlt")) {
            dltConsumer.subscribe(List.of(KafkaTopics.dlt(KafkaTopics.ENROLLMENT_CREATED)));
            ConsumerRecord<String, String> dltRecord = KafkaTestUtils.getSingleRecord(
                dltConsumer, KafkaTopics.dlt(KafkaTopics.ENROLLMENT_CREATED), Duration.ofSeconds(15));
            assertNotNull(dltRecord);
            assertTrue(dltRecord.value().contains("untrusted-service"));
        }

        // Enrolled count MUST still be 1!
        assertEquals(1, courseRepo.findById(course.id()).orElseThrow().getEnrolledCount());
    }

    private Consumer<String, String> createConsumer(String groupId) {
        Map<String, Object> props = KafkaTestUtils.consumerProps(groupId, "true", embeddedKafka);
        props.put(ConsumerConfig.AUTO_OFFSET_RESET_CONFIG, "earliest");
        return new DefaultKafkaConsumerFactory<>(props, new StringDeserializer(), new StringDeserializer()).createConsumer();
    }
}
