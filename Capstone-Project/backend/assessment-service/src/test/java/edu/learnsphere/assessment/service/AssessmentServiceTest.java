package edu.learnsphere.assessment.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.learnsphere.assessment.client.CourseServiceClient;
import edu.learnsphere.assessment.client.EnrollmentServiceClient;
import edu.learnsphere.assessment.dto.AssessmentDtos.QuizAttemptSubmitRequest;
import edu.learnsphere.assessment.entity.*;
import edu.learnsphere.assessment.exception.AssessmentApiException;
import edu.learnsphere.assessment.kafka.OutboxService;
import edu.learnsphere.assessment.repository.*;
import edu.learnsphere.security.AuthPrincipal;
import edu.learnsphere.security.UserRole;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AssessmentServiceTest {

    @Mock private AssignmentRepository assignmentRepo;
    @Mock private AssignmentSubmissionRepository submissionRepo;
    @Mock private QuizRepository quizRepo;
    @Mock private QuizQuestionRepository questionRepo;
    @Mock private QuizAttemptRepository attemptRepo;
    @Mock private CourseServiceClient courseClient;
    @Mock private EnrollmentServiceClient enrollmentClient;
    @Mock private OutboxService outboxService;

    private AssessmentService service;
    private final AuthPrincipal student = new AuthPrincipal("stu-1", "s@ls.edu", UserRole.STUDENT);

    @BeforeEach
    void setUp() {
        service = new AssessmentService(assignmentRepo, submissionRepo, quizRepo, questionRepo, attemptRepo,
            courseClient, enrollmentClient, new ObjectMapper(), outboxService);
    }

    @Test
    void fourthQuizAttemptIsRejectedWithConflict() {
        Quiz q = new Quiz();
        q.setId("q1"); q.setCourseId("c1"); q.setMaxAttempts(3); q.setPassingScore(new BigDecimal("60.00"));
        when(quizRepo.findById("q1")).thenReturn(Optional.of(q));
        when(enrollmentClient.isStudentEnrolled("c1", "Bearer t")).thenReturn(true);
        when(attemptRepo.countByQuizIdAndStudentId("q1", "stu-1")).thenReturn(3);

        AssessmentApiException ex = assertThrows(AssessmentApiException.class,
            () -> service.submitQuizAttempt("q1", new QuizAttemptSubmitRequest(List.of(0)), student, "Bearer t"));
        assertEquals(HttpStatus.CONFLICT, ex.getStatus());
    }

    @Test
    void serverScoresQuizCorrectlyAndComputesEligibility() {
        Quiz q = new Quiz();
        q.setId("q1"); q.setCourseId("c1"); q.setTitle("Q1"); q.setMaxAttempts(3);
        q.setPassingScore(new BigDecimal("50.00")); q.setMandatory(true);

        QuizQuestion qq1 = new QuizQuestion();
        qq1.setId("qq1"); qq1.setQuizId("q1"); qq1.setCorrectIndex(1); qq1.setOptionsJson("[\"A\",\"B\"]");
        QuizQuestion qq2 = new QuizQuestion();
        qq2.setId("qq2"); qq2.setQuizId("q1"); qq2.setCorrectIndex(0); qq2.setOptionsJson("[\"X\",\"Y\"]");

        when(quizRepo.findById("q1")).thenReturn(Optional.of(q));
        when(enrollmentClient.isStudentEnrolled("c1", "Bearer t")).thenReturn(true);
        when(attemptRepo.countByQuizIdAndStudentId("q1", "stu-1")).thenReturn(0);
        when(questionRepo.findByQuizIdOrderBySortOrderAsc("q1")).thenReturn(List.of(qq1, qq2));
        when(attemptRepo.save(any(QuizAttempt.class))).thenAnswer(i -> i.getArgument(0));

        var res = service.submitQuizAttempt("q1", new QuizAttemptSubmitRequest(List.of(1, 1)), student, "Bearer t");
        assertEquals(0, new BigDecimal("50.00").compareTo(res.scorePercent()));
        assertTrue(res.passed());
        assertEquals(2, res.attemptsRemaining());
    }
}
