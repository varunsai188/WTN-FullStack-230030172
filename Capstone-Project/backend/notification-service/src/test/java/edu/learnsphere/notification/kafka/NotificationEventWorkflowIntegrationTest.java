package edu.learnsphere.notification.kafka;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.learnsphere.events.EventEnvelope;
import edu.learnsphere.events.EventObjectMapperFactory;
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
import edu.learnsphere.notification.repository.NotificationRepository;
import edu.learnsphere.notification.service.NotificationService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.test.context.EmbeddedKafka;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:notif_workflow_it;DB_CLOSE_DELAY=-1;MODE=MySQL",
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
        KafkaTopics.COURSE_PUBLISHED,
        KafkaTopics.COURSE_REJECTED,
        KafkaTopics.ENROLLMENT_CREATED,
        KafkaTopics.COURSE_COMPLETED,
        KafkaTopics.QUIZ_PASSED,
        KafkaTopics.ASSIGNMENT_GRADED,
        KafkaTopics.CERTIFICATE_ISSUED,
        KafkaTopics.CERTIFICATE_REVOKED,
        KafkaTopics.NOTIFICATION_CREATED
    }
)
@DirtiesContext
class NotificationEventWorkflowIntegrationTest {

    @Autowired NotificationRepository notifRepo;
    @Autowired NotificationService notificationService;
    @Autowired OutboxEventRepository outboxRepo;
    @Autowired KafkaTemplate<String, String> kafkaTemplate;
    @Autowired TransactionTemplate txTemplate;

    private final ObjectMapper mapper = EventObjectMapperFactory.create();

    @Test
    void processesAllEightEventsPrivatelyDeduplicatesAndEmitsNotificationCreated() throws Exception {
        send(KafkaTopics.COURSE_PUBLISHED, "course-service", CoursePublishedEvent.EVENT_TYPE,
            new CoursePublishedEvent("c1", "Java 21", "ins-1", "Dr. Elena", "cat-1", "adm-1"));
        send(KafkaTopics.COURSE_REJECTED, "course-service", CourseRejectedEvent.EVENT_TYPE,
            new CourseRejectedEvent("c2", "Old Java", "ins-1", "adm-1", "Needs labs"));

        // Duplicate EnrollmentCreated -> creates 2 notifications (student + instructor), NOT 4!
        String enrJson = mapper.writeValueAsString(EventEnvelope.of(
            EnrollmentCreatedEvent.EVENT_TYPE, 1, "enrollment-service", "tr-enr",
            new EnrollmentCreatedEvent("e1", "stu-1", "c1", "Java 21", "ins-1")));
        kafkaTemplate.send(KafkaTopics.ENROLLMENT_CREATED, "c1", enrJson).get();
        kafkaTemplate.send(KafkaTopics.ENROLLMENT_CREATED, "c1", enrJson).get();

        send(KafkaTopics.COURSE_COMPLETED, "enrollment-service", CourseCompletedEvent.EVENT_TYPE,
            new CourseCompletedEvent("e1", "stu-1", "c1", "Java 21", "ins-1", new BigDecimal("100.00")));
        send(KafkaTopics.QUIZ_PASSED, "assessment-service", QuizPassedEvent.EVENT_TYPE,
            new QuizPassedEvent("att-1", "q1", "Quiz 1", "c1", "stu-1", new BigDecimal("95.00"), new BigDecimal("60.00"), true));

        // Unpublished grade -> MUST NOT create notification!
        send(KafkaTopics.ASSIGNMENT_GRADED, "assessment-service", AssignmentGradedEvent.EVENT_TYPE,
            new AssignmentGradedEvent("sub-u", "a1", "Hidden Lab", "c1", "stu-1", new BigDecimal("70.00"), 100, 50, true, true, false));
        // Published grade -> creates notification for stu-1 ONLY
        send(KafkaTopics.ASSIGNMENT_GRADED, "assessment-service", AssignmentGradedEvent.EVENT_TYPE,
            new AssignmentGradedEvent("sub-p", "a1", "Published Lab", "c1", "stu-1", new BigDecimal("88.00"), 100, 50, true, true, true));

        send(KafkaTopics.CERTIFICATE_ISSUED, "certificate-service", CertificateIssuedEvent.EVENT_TYPE,
            new CertificateIssuedEvent("cert-1", "LS-2026-AAA111", "stu-1", "Aarav", "c1", "Java 21", new BigDecimal("92.00")));
        send(KafkaTopics.CERTIFICATE_REVOKED, "certificate-service", CertificateRevokedEvent.EVENT_TYPE,
            new CertificateRevokedEvent("cert-1", "LS-2026-AAA111", "stu-1", "c1", "Java 21", "adm-1", "Audit"));

        // Expect: 3 for ins-1 (published, rejected, enrollment), 6 for stu-1 (enrolled, completed, quiz, published grade, cert issued, cert revoked) => 9 total!
        long deadline = System.currentTimeMillis() + 20000;
        while (System.currentTimeMillis() < deadline && notifRepo.count() < 9) {
            Thread.sleep(200);
        }
        Thread.sleep(800);

        assertEquals(9, notifRepo.count());
        assertEquals(9, outboxRepo.findAll().stream().filter(e -> KafkaTopics.NOTIFICATION_CREATED.equals(e.getTopic())).count());

        // Verify strict USER targeting (no private grades/certs broadcast to ALL or unrelated user)
        assertTrue(notifRepo.findVisibleForUser("unrelated-user", "STUDENT").isEmpty());
        assertEquals(6, notifRepo.findVisibleForUser("stu-1", "STUDENT").size());
        assertEquals(3, notifRepo.findVisibleForUser("ins-1", "INSTRUCTOR").size());
        assertTrue(notifRepo.findAll().stream().noneMatch(n -> n.getTitle().contains("Hidden Lab")));

        // Verify failed tx rolls back BOTH notification AND NotificationCreated outbox row
        long notifsBefore = notifRepo.count();
        long outboxBefore = outboxRepo.count();
        assertThrows(RuntimeException.class, () -> txTemplate.executeWithoutResult(s -> {
            notificationService.createNotification(new CreateNotificationRequest(TargetType.USER, "stu-1", "INFO", "Rollback Test", "Body", null));
            throw new RuntimeException("Force rollback");
        }));
        assertEquals(notifsBefore, notifRepo.count());
        assertEquals(outboxBefore, outboxRepo.count());
    }

    private <T> void send(String topic, String source, String eventType, T payload) throws Exception {
        String json = mapper.writeValueAsString(EventEnvelope.of(eventType, 1, source, "tr-" + eventType, payload));
        kafkaTemplate.send(topic, "k", json).get();
    }
}
