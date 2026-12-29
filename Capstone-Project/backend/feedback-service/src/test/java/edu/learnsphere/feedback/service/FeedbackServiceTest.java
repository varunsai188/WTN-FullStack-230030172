package edu.learnsphere.feedback.service;

import edu.learnsphere.feedback.client.CourseServiceClient;
import edu.learnsphere.feedback.client.EnrollmentServiceClient;
import edu.learnsphere.feedback.dto.FeedbackDtos.CreateFeedbackRequest;
import edu.learnsphere.feedback.exception.FeedbackApiException;
import edu.learnsphere.feedback.repository.CourseFeedbackRepository;
import edu.learnsphere.feedback.repository.TestimonialRepository;
import edu.learnsphere.security.AuthPrincipal;
import edu.learnsphere.security.UserRole;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class FeedbackServiceTest {

    @Mock private CourseFeedbackRepository feedbackRepo;
    @Mock private TestimonialRepository testimonialRepo;
    @Mock private CourseServiceClient courseClient;
    @Mock private EnrollmentServiceClient enrollmentClient;

    private FeedbackService service;
    private final AuthPrincipal student = new AuthPrincipal("stu-1", "s@ls.edu", UserRole.STUDENT);

    @BeforeEach
    void setUp() {
        service = new FeedbackService(feedbackRepo, testimonialRepo, courseClient, enrollmentClient);
    }

    @Test
    void rejectsDuplicateReviewPerStudentPerCourse() {
        when(feedbackRepo.existsByCourseIdAndStudentId("c1", "stu-1")).thenReturn(true);
        FeedbackApiException ex = assertThrows(FeedbackApiException.class,
            () -> service.create(new CreateFeedbackRequest("c1", 5, "Great!", "Aarav"), student, "Bearer t"));
        assertEquals(HttpStatus.CONFLICT, ex.getStatus());
    }
}
