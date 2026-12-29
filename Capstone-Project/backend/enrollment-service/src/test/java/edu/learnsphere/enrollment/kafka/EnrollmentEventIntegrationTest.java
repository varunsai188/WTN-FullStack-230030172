package edu.learnsphere.enrollment.kafka;

import edu.learnsphere.enrollment.client.ContentServiceClient;
import edu.learnsphere.enrollment.client.CourseServiceClient;
import edu.learnsphere.enrollment.client.CourseServiceClient.CourseSummary;
import edu.learnsphere.enrollment.service.EnrollmentService;
import edu.learnsphere.events.KafkaTopics;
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
import org.springframework.kafka.test.EmbeddedKafkaBroker;
import org.springframework.kafka.test.context.EmbeddedKafka;
import org.springframework.kafka.test.utils.KafkaTestUtils;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:enrollment_events_it;DB_CLOSE_DELAY=-1;MODE=MySQL",
    "spring.datasource.driver-class-name=org.h2.Driver",
    "spring.datasource.username=sa",
    "spring.datasource.password=",
    "spring.jpa.hibernate.ddl-auto=validate",
    "spring.flyway.enabled=true",
    "eureka.client.enabled=false",
    "spring.cloud.discovery.enabled=false",
    "learnsphere.security.allow-ephemeral-keys-in-dev=true",
    "learnsphere.kafka.outbox.enabled=false",
    "spring.kafka.bootstrap-servers=${spring.embedded.kafka.brokers}"
})
@EmbeddedKafka(
    partitions = 1,
    topics = {
        KafkaTopics.ENROLLMENT_CREATED,
        KafkaTopics.LESSON_COMPLETED,
        KafkaTopics.COURSE_COMPLETED
    }
)
@DirtiesContext
class EnrollmentEventIntegrationTest {

    @Autowired EnrollmentService enrollmentService;
    @Autowired OutboxEventRepository outboxRepo;
    @Autowired OutboxPublisher outboxPublisher;
    @Autowired EmbeddedKafkaBroker embeddedKafka;

    @MockitoBean CourseServiceClient courseClient;
    @MockitoBean ContentServiceClient contentClient;

    @Test
    void enrollAndProgressEmitEventsWithoutDuplicateCourseCompleted() {
        AuthPrincipal student = new AuthPrincipal("stu-e1", "stu@ls.edu", UserRole.STUDENT);
        when(courseClient.getCourse(eq("course-e1"), any()))
            .thenReturn(Optional.of(new CourseSummary("course-e1", "Kafka Streams", "ins-e1", "PUBLISHED")));
        when(contentClient.getTotalLessons("course-e1")).thenReturn(2);

        // 1. Enroll -> EnrollmentCreated
        var enr = enrollmentService.enroll("course-e1", student, "Bearer tok");
        assertEquals(1, countOutbox(KafkaTopics.ENROLLMENT_CREATED, enr.id()));

        // 2. Complete lesson 1 (50%) -> LessonCompleted (no CourseCompleted yet)
        enrollmentService.toggleLesson(enr.id(), "lesson-1", 15, student);
        assertEquals(1, countOutbox(KafkaTopics.LESSON_COMPLETED, enr.id()));
        assertEquals(0, countOutbox(KafkaTopics.COURSE_COMPLETED, enr.id()));

        // 3. Complete lesson 2 (100%) -> LessonCompleted + CourseCompleted (once!)
        enrollmentService.toggleLesson(enr.id(), "lesson-2", 15, student);
        assertEquals(2, countOutbox(KafkaTopics.LESSON_COMPLETED, enr.id()));
        assertEquals(1, countOutbox(KafkaTopics.COURSE_COMPLETED, enr.id()));

        // 4. Toggle lesson 2 OFF -> no LessonCompleted emitted
        enrollmentService.toggleLesson(enr.id(), "lesson-2", 0, student);
        assertEquals(2, countOutbox(KafkaTopics.LESSON_COMPLETED, enr.id()));
        assertEquals(1, countOutbox(KafkaTopics.COURSE_COMPLETED, enr.id()));

        // 5. Toggle lesson 2 BACK ON (100% again) -> CourseCompleted MUST NOT duplicate!
        enrollmentService.toggleLesson(enr.id(), "lesson-2", 0, student);
        assertEquals(3, countOutbox(KafkaTopics.LESSON_COMPLETED, enr.id()));
        assertEquals(1, countOutbox(KafkaTopics.COURSE_COMPLETED, enr.id()));

        // 6. Publish all 5 outbox rows to EmbeddedKafka and verify CourseCompleted record arrives
        int published = outboxPublisher.publishPendingBatch();
        assertEquals(5, published);

        try (Consumer<String, String> consumer = createConsumer("verify-enr-outbox")) {
            consumer.subscribe(List.of(KafkaTopics.COURSE_COMPLETED));
            ConsumerRecord<String, String> rec = KafkaTestUtils.getSingleRecord(
                consumer, KafkaTopics.COURSE_COMPLETED, Duration.ofSeconds(10));
            assertNotNull(rec);
            assertTrue(rec.value().contains("Kafka Streams"));
            assertTrue(rec.value().contains("CourseCompleted"));
        }
    }

    private long countOutbox(String topic, String enrollmentId) {
        return outboxRepo.findAll().stream()
            .filter(e -> topic.equals(e.getTopic()) && enrollmentId.equals(e.getAggregateId()))
            .count();
    }

    private Consumer<String, String> createConsumer(String groupId) {
        Map<String, Object> props = KafkaTestUtils.consumerProps(groupId, "true", embeddedKafka);
        props.put(ConsumerConfig.AUTO_OFFSET_RESET_CONFIG, "earliest");
        return new DefaultKafkaConsumerFactory<>(props, new StringDeserializer(), new StringDeserializer()).createConsumer();
    }
}
