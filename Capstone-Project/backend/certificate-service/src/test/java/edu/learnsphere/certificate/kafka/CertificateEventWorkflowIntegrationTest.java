package edu.learnsphere.certificate.kafka;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.learnsphere.certificate.client.AssessmentServiceClient;
import edu.learnsphere.certificate.client.AssessmentServiceClient.AssessmentEligibility;
import edu.learnsphere.certificate.client.CourseServiceClient;
import edu.learnsphere.certificate.client.CourseServiceClient.CourseInfo;
import edu.learnsphere.certificate.client.EnrollmentServiceClient;
import edu.learnsphere.certificate.client.EnrollmentServiceClient.EnrollmentStatus;
import edu.learnsphere.certificate.dto.CertificateDtos.UpdateCertificateStatusRequest;
import edu.learnsphere.certificate.entity.CertificateStatus;
import edu.learnsphere.certificate.repository.CertificateRepository;
import edu.learnsphere.certificate.service.CertificateService;
import edu.learnsphere.events.EventEnvelope;
import edu.learnsphere.events.EventObjectMapperFactory;
import edu.learnsphere.events.KafkaTopics;
import edu.learnsphere.events.assessment.AssignmentGradedEvent;
import edu.learnsphere.events.assessment.QuizPassedEvent;
import edu.learnsphere.events.enrollment.CourseCompletedEvent;
import edu.learnsphere.security.AuthPrincipal;
import edu.learnsphere.security.UserRole;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.test.context.EmbeddedKafka;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:cert_workflow_it;DB_CLOSE_DELAY=-1;MODE=MySQL",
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
        KafkaTopics.COURSE_COMPLETED,
        KafkaTopics.QUIZ_PASSED,
        KafkaTopics.ASSIGNMENT_GRADED,
        KafkaTopics.CERTIFICATE_ISSUED,
        KafkaTopics.CERTIFICATE_REVOKED
    }
)
@DirtiesContext
class CertificateEventWorkflowIntegrationTest {

    @Autowired CertificateService certService;
    @Autowired CertificateRepository certRepo;
    @Autowired OutboxEventRepository outboxRepo;
    @Autowired ProcessedEventRepository processedRepo;
    @Autowired KafkaTemplate<String, String> kafkaTemplate;

    @MockitoBean EnrollmentServiceClient enrollmentClient;
    @MockitoBean AssessmentServiceClient assessmentClient;
    @MockitoBean CourseServiceClient courseClient;

    private final ObjectMapper mapper = EventObjectMapperFactory.create();

    @Test
    void enforcesAuthoritativeEligibilityAndPublishesIssuedAndRevoked() throws Exception {
        when(courseClient.getCourse(eq("c-wf"), any())).thenReturn(Optional.of(new CourseInfo("c-wf", "Microservices", "Dr. Elena")));

        // 1. CourseCompleted ALONE with failing assessments -> MUST NOT issue!
        when(enrollmentClient.getStatusForStudent("stu-1", "c-wf"))
            .thenReturn(Optional.of(new EnrollmentStatus(true, "e-1", "COMPLETED", new BigDecimal("100.00"), "Microservices", "ins-1")));
        when(assessmentClient.checkEligibilityForStudent("stu-1", "c-wf"))
            .thenReturn(Optional.of(new AssessmentEligibility("c-wf", false, BigDecimal.ZERO, List.of("Quiz: Final"))));

        EventEnvelope<CourseCompletedEvent> courseDone = EventEnvelope.of(
            CourseCompletedEvent.EVENT_TYPE, 1, "enrollment-service", "tr-1",
            new CourseCompletedEvent("e-1", "stu-1", "c-wf", "Microservices", "ins-1", new BigDecimal("100.00"))
        );
        kafkaTemplate.send(KafkaTopics.COURSE_COMPLETED, "c-wf", mapper.writeValueAsString(courseDone)).get();
        awaitProcessed(courseDone.eventId());
        assertTrue(certRepo.findByStudentIdAndCourseId("stu-1", "c-wf").isEmpty());

        // 2. QuizPassed ALONE with incomplete lessons (60%) -> MUST NOT issue!
        when(enrollmentClient.getStatusForStudent("stu-1", "c-wf"))
            .thenReturn(Optional.of(new EnrollmentStatus(true, "e-1", "ACTIVE", new BigDecimal("60.00"), "Microservices", "ins-1")));
        when(assessmentClient.checkEligibilityForStudent("stu-1", "c-wf"))
            .thenReturn(Optional.of(new AssessmentEligibility("c-wf", true, new BigDecimal("90.00"), List.of())));

        EventEnvelope<QuizPassedEvent> quizPassed = EventEnvelope.of(
            QuizPassedEvent.EVENT_TYPE, 1, "assessment-service", "tr-2",
            new QuizPassedEvent("att-1", "q-1", "Final", "c-wf", "stu-1", new BigDecimal("90.00"), new BigDecimal("60.00"), true)
        );
        kafkaTemplate.send(KafkaTopics.QUIZ_PASSED, "c-wf", mapper.writeValueAsString(quizPassed)).get();
        awaitProcessed(quizPassed.eventId());
        assertTrue(certRepo.findByStudentIdAndCourseId("stu-1", "c-wf").isEmpty());

        // 3. Unpublished AssignmentGraded -> MUST NOT trigger issuance even when mocked services return eligible!
        when(enrollmentClient.getStatusForStudent("stu-1", "c-wf"))
            .thenReturn(Optional.of(new EnrollmentStatus(true, "e-1", "COMPLETED", new BigDecimal("100.00"), "Microservices", "ins-1")));
        when(assessmentClient.checkEligibilityForStudent("stu-1", "c-wf"))
            .thenReturn(Optional.of(new AssessmentEligibility("c-wf", true, new BigDecimal("94.00"), List.of())));

        EventEnvelope<AssignmentGradedEvent> unpublished = EventEnvelope.of(
            AssignmentGradedEvent.EVENT_TYPE, 1, "assessment-service", "tr-3",
            new AssignmentGradedEvent("s-1", "a-1", "Lab", "c-wf", "stu-1", new BigDecimal("94.00"), 100, 50, true, true, false)
        );
        kafkaTemplate.send(KafkaTopics.ASSIGNMENT_GRADED, "c-wf", mapper.writeValueAsString(unpublished)).get();
        awaitProcessed(unpublished.eventId());
        assertTrue(certRepo.findByStudentIdAndCourseId("stu-1", "c-wf").isEmpty());

        // 4. Published mandatory passing AssignmentGraded + 100% lessons + eligible -> ISSUED ONCE!
        EventEnvelope<AssignmentGradedEvent> published = EventEnvelope.of(
            AssignmentGradedEvent.EVENT_TYPE, 1, "assessment-service", "tr-4",
            new AssignmentGradedEvent("s-2", "a-1", "Lab", "c-wf", "stu-1", new BigDecimal("94.00"), 100, 50, true, true, true)
        );
        String pubJson = mapper.writeValueAsString(published);
        kafkaTemplate.send(KafkaTopics.ASSIGNMENT_GRADED, "c-wf", pubJson).get();
        kafkaTemplate.send(KafkaTopics.ASSIGNMENT_GRADED, "c-wf", pubJson).get(); // duplicate
        awaitProcessed(published.eventId());
        Thread.sleep(600);

        var cert = certRepo.findByStudentIdAndCourseId("stu-1", "c-wf").orElseThrow();
        assertEquals(CertificateStatus.VALID, cert.getStatus());
        assertEquals(1, outboxRepo.findAll().stream().filter(e -> KafkaTopics.CERTIFICATE_ISSUED.equals(e.getTopic())).count());

        // 5. Admin revokes -> CertificateRevoked enqueued!
        AuthPrincipal admin = new AuthPrincipal("adm-1", "adm@ls.edu", UserRole.ADMIN);
        certService.updateStatus(cert.getId(), new UpdateCertificateStatusRequest(CertificateStatus.REVOKED, "Audit"), admin);
        assertEquals(1, outboxRepo.findAll().stream().filter(e -> KafkaTopics.CERTIFICATE_REVOKED.equals(e.getTopic())).count());
    }

    private void awaitProcessed(String eventId) throws InterruptedException {
        ProcessedEvent.PK pk = new ProcessedEvent.PK(eventId, "certificate-service");
        long deadline = System.currentTimeMillis() + 15000;
        while (System.currentTimeMillis() < deadline) {
            if (processedRepo.existsById(pk)) return;
            Thread.sleep(100);
        }
        fail("Timed out waiting for eventId=" + eventId + " to be processed by certificate-service");
    }
}
