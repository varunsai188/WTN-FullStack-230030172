package edu.learnsphere.assessment.kafka;

import edu.learnsphere.assessment.client.CourseServiceClient;
import edu.learnsphere.assessment.client.CourseServiceClient.CourseSummary;
import edu.learnsphere.assessment.client.EnrollmentServiceClient;
import edu.learnsphere.assessment.dto.AssessmentDtos.*;
import edu.learnsphere.assessment.exception.AssessmentApiException;
import edu.learnsphere.assessment.service.AssessmentService;
import edu.learnsphere.events.KafkaTopics;
import edu.learnsphere.events.assessment.QuizPassedEvent;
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
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:assessment_events_it;DB_CLOSE_DELAY=-1;MODE=MySQL",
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
        KafkaTopics.QUIZ_PASSED,
        KafkaTopics.ASSIGNMENT_GRADED
    }
)
@DirtiesContext
class AssessmentEventIntegrationTest {

    @Autowired AssessmentService assessmentService;
    @Autowired OutboxEventRepository outboxRepo;
    @Autowired OutboxPublisher outboxPublisher;
    @Autowired OutboxService outboxService;
    @Autowired TransactionTemplate txTemplate;
    @Autowired EmbeddedKafkaBroker embeddedKafka;

    @MockitoBean CourseServiceClient courseClient;
    @MockitoBean EnrollmentServiceClient enrollmentClient;

    @Test
    void quizAndAssignmentEventsEnforceVisibilitySecurityAndNoDuplicates() {
        AuthPrincipal ins = new AuthPrincipal("ins-a1", "ins@ls.edu", UserRole.INSTRUCTOR);
        AuthPrincipal stu = new AuthPrincipal("stu-a1", "stu@ls.edu", UserRole.STUDENT);

        when(courseClient.getCourse(eq("course-a1"), any()))
            .thenReturn(Optional.of(new CourseSummary("course-a1", "ins-a1", "PUBLISHED")));
        when(enrollmentClient.isStudentEnrolled(eq("course-a1"), any())).thenReturn(true);

        // --- QUIZ WORKFLOW ---
        var quiz = assessmentService.createQuiz(
            new QuizRequest("course-a1", "Security Quiz", "JWT quiz", 15, 3, new BigDecimal("100.00"), true,
                List.of(new QuizQuestionRequest("SecretQuestionPrompt?", List.of("HS256", "RS256"), 1, "SUPER_SECRET_EXPLANATION"))),
            ins, "Bearer ins"
        );

        // 2 failing attempts -> NO QuizPassed event
        assessmentService.submitQuizAttempt(quiz.id(), new QuizAttemptSubmitRequest(List.of(0)), stu, "Bearer stu");
        assessmentService.submitQuizAttempt(quiz.id(), new QuizAttemptSubmitRequest(List.of(0)), stu, "Bearer stu");
        assertEquals(0, countOutbox(KafkaTopics.QUIZ_PASSED));

        // 3rd attempt passes -> QuizPassed emitted once with NO secret question/answer/explanation
        assessmentService.submitQuizAttempt(quiz.id(), new QuizAttemptSubmitRequest(List.of(1)), stu, "Bearer stu");
        assertEquals(1, countOutbox(KafkaTopics.QUIZ_PASSED));
        OutboxEvent quizOutbox = outboxRepo.findAll().stream()
            .filter(e -> KafkaTopics.QUIZ_PASSED.equals(e.getTopic())).findFirst().orElseThrow();
        assertFalse(quizOutbox.getPayloadJson().contains("correctIndex"));
        assertFalse(quizOutbox.getPayloadJson().contains("SUPER_SECRET_EXPLANATION"));
        assertFalse(quizOutbox.getPayloadJson().contains("SecretQuestionPrompt"));

        // 4th attempt rejected -> 409 Conflict, still 1 event
        assertThrows(AssessmentApiException.class, () ->
            assessmentService.submitQuizAttempt(quiz.id(), new QuizAttemptSubmitRequest(List.of(1)), stu, "Bearer stu"));
        assertEquals(1, countOutbox(KafkaTopics.QUIZ_PASSED));

        // --- ASSIGNMENT WORKFLOW ---
        var assignment = assessmentService.createAssignment(
            new AssignmentRequest("course-a1", "Kafka Lab", "Build outbox", null, 100, 50, true),
            ins, "Bearer ins"
        );
        var sub = assessmentService.submitAssignment(assignment.id(),
            new SubmissionRequest("https://github.com/example/lab", "Done", "Aarav"), stu, "Bearer stu");

        // Grade WITHOUT publishing -> NO AssignmentGraded event!
        assessmentService.gradeSubmission(sub.id(), new GradeSubmissionRequest(new BigDecimal("88.00"), "Good work", false), ins, "Bearer ins");
        assertEquals(0, countOutbox(KafkaTopics.ASSIGNMENT_GRADED));

        // Publish grade -> AssignmentGraded emitted ONCE!
        assessmentService.gradeSubmission(sub.id(), new GradeSubmissionRequest(new BigDecimal("88.00"), "Good work", true), ins, "Bearer ins");
        assertEquals(1, countOutbox(KafkaTopics.ASSIGNMENT_GRADED));

        // Repeat publish request -> NO duplicate AssignmentGraded event!
        assessmentService.gradeSubmission(sub.id(), new GradeSubmissionRequest(new BigDecimal("90.00"), "Updated note", true), ins, "Bearer ins");
        assertEquals(1, countOutbox(KafkaTopics.ASSIGNMENT_GRADED));

        // Failed transaction rolls back outbox row atomically
        long countBefore = outboxRepo.count();
        assertThrows(RuntimeException.class, () -> txTemplate.executeWithoutResult(s -> {
            outboxService.enqueue(KafkaTopics.QUIZ_PASSED, "course-a1", "QuizAttempt", "rollback-id",
                QuizPassedEvent.EVENT_TYPE, 1, "tr-rb",
                new QuizPassedEvent("rb", "q", "t", "c", "s", BigDecimal.TEN, BigDecimal.ONE, true));
            throw new RuntimeException("Simulated rollback");
        }));
        assertEquals(countBefore, outboxRepo.count());

        // Publish both valid outbox events to EmbeddedKafka and verify delivery
        assertEquals(2, outboxPublisher.publishPendingBatch());

        try (Consumer<String, String> quizConsumer = createConsumer("verify-quiz-passed");
             Consumer<String, String> gradeConsumer = createConsumer("verify-assignment-graded")) {
            quizConsumer.subscribe(List.of(KafkaTopics.QUIZ_PASSED));
            gradeConsumer.subscribe(List.of(KafkaTopics.ASSIGNMENT_GRADED));

            ConsumerRecord<String, String> qRec = KafkaTestUtils.getSingleRecord(quizConsumer, KafkaTopics.QUIZ_PASSED, Duration.ofSeconds(10));
            ConsumerRecord<String, String> gRec = KafkaTestUtils.getSingleRecord(gradeConsumer, KafkaTopics.ASSIGNMENT_GRADED, Duration.ofSeconds(10));

            assertNotNull(qRec);
            assertTrue(qRec.value().contains("QuizPassed"));
            assertNotNull(gRec);
            assertTrue(gRec.value().contains("AssignmentGraded"));
            assertTrue(gRec.value().contains("\"published\":true"));
        }
    }

    private long countOutbox(String topic) {
        return outboxRepo.findAll().stream().filter(e -> topic.equals(e.getTopic())).count();
    }

    private Consumer<String, String> createConsumer(String groupId) {
        Map<String, Object> props = KafkaTestUtils.consumerProps(groupId, "true", embeddedKafka);
        props.put(ConsumerConfig.AUTO_OFFSET_RESET_CONFIG, "earliest");
        return new DefaultKafkaConsumerFactory<>(props, new StringDeserializer(), new StringDeserializer()).createConsumer();
    }
}
