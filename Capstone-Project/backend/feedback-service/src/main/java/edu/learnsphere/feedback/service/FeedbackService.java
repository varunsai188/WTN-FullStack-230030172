package edu.learnsphere.feedback.service;

import edu.learnsphere.feedback.client.CourseServiceClient;
import edu.learnsphere.feedback.client.CourseServiceClient.CourseSummary;
import edu.learnsphere.feedback.client.EnrollmentServiceClient;
import edu.learnsphere.feedback.dto.FeedbackDtos.*;
import edu.learnsphere.feedback.entity.CourseFeedback;
import edu.learnsphere.feedback.entity.FeedbackStatus;
import edu.learnsphere.feedback.exception.FeedbackApiException;
import edu.learnsphere.feedback.repository.CourseFeedbackRepository;
import edu.learnsphere.feedback.repository.TestimonialRepository;
import edu.learnsphere.security.AuthPrincipal;
import edu.learnsphere.security.UserRole;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
public class FeedbackService {

    private final CourseFeedbackRepository feedbackRepo;
    private final TestimonialRepository testimonialRepo;
    private final CourseServiceClient courseClient;
    private final EnrollmentServiceClient enrollmentClient;

    public FeedbackService(
        CourseFeedbackRepository feedbackRepo,
        TestimonialRepository testimonialRepo,
        CourseServiceClient courseClient,
        EnrollmentServiceClient enrollmentClient
    ) {
        this.feedbackRepo = feedbackRepo;
        this.testimonialRepo = testimonialRepo;
        this.courseClient = courseClient;
        this.enrollmentClient = enrollmentClient;
    }

    @Transactional(readOnly = true)
    public CourseFeedbackSummaryDto listVisibleByCourse(String courseId) {
        List<CourseFeedback> visible = feedbackRepo.findByCourseIdAndStatusOrderByCreatedAtDesc(courseId, FeedbackStatus.VISIBLE);
        BigDecimal avg = visible.isEmpty() ? BigDecimal.ZERO
            : BigDecimal.valueOf(visible.stream().mapToInt(CourseFeedback::getRating).sum())
                .divide(BigDecimal.valueOf(visible.size()), 2, RoundingMode.HALF_UP);
        return new CourseFeedbackSummaryDto(courseId, avg, visible.size(), visible.stream().map(this::toDto).toList());
    }

    @Transactional(readOnly = true)
    public List<FeedbackDto> listForInstructor(AuthPrincipal instructor) {
        return feedbackRepo.findByInstructorIdOrderByCreatedAtDesc(instructor.userId()).stream().map(this::toDto).toList();
    }

    @Transactional(readOnly = true)
    public List<FeedbackDto> listAllAdmin() {
        return feedbackRepo.findAllByOrderByCreatedAtDesc().stream().map(this::toDto).toList();
    }

    @Transactional
    public FeedbackDto create(CreateFeedbackRequest req, AuthPrincipal student, String bearerToken) {
        if (student.role() != UserRole.STUDENT) {
            throw new FeedbackApiException(HttpStatus.FORBIDDEN, "Forbidden", "Only students can submit course reviews.");
        }
        if (feedbackRepo.existsByCourseIdAndStudentId(req.courseId(), student.userId())) {
            throw new FeedbackApiException(HttpStatus.CONFLICT, "Duplicate Review", "You have already reviewed this course.");
        }
        if (!enrollmentClient.isStudentEnrolled(req.courseId(), bearerToken)) {
            throw new FeedbackApiException(HttpStatus.FORBIDDEN, "Not Enrolled", "You must be enrolled in this course to submit feedback.");
        }
        CourseSummary course = courseClient.getCourse(req.courseId(), bearerToken)
            .orElseThrow(() -> new FeedbackApiException(HttpStatus.NOT_FOUND, "Course Not Found", "Course not found: " + req.courseId()));

        CourseFeedback f = new CourseFeedback();
        f.setId(UUID.randomUUID().toString());
        f.setCourseId(course.id());
        f.setInstructorId(course.instructorId());
        f.setStudentId(student.userId());
        f.setStudentName(req.studentName() != null && !req.studentName().isBlank() ? req.studentName().trim() : student.email());
        f.setRating(req.rating());
        f.setComment(req.comment().trim());
        f.setStatus(FeedbackStatus.VISIBLE);
        return toDto(feedbackRepo.save(f));
    }

    @Transactional
    public FeedbackDto reply(String id, ReplyRequest req, AuthPrincipal principal) {
        CourseFeedback f = find(id);
        if (!principal.isAdmin() && !f.getInstructorId().equals(principal.userId())) {
            throw new FeedbackApiException(HttpStatus.FORBIDDEN, "Forbidden", "Only the course instructor or an admin can reply to this review.");
        }
        f.setInstructorReply(req.reply().trim());
        f.setRepliedAt(Instant.now());
        return toDto(feedbackRepo.save(f));
    }

    @Transactional
    public FeedbackDto moderate(String id, ModerateRequest req) {
        CourseFeedback f = find(id);
        f.setStatus(req.status());
        return toDto(feedbackRepo.save(f));
    }

    @Transactional
    public void delete(String id) {
        feedbackRepo.delete(find(id));
    }

    @Transactional(readOnly = true)
    public List<TestimonialDto> listTestimonials() {
        return testimonialRepo.findByFeaturedTrueOrderByCreatedAtDesc().stream()
            .map(t -> new TestimonialDto(t.getId(), t.getAuthorName(), t.getAuthorRole(), t.getQuote(), t.getRating(), t.getAvatarInitials()))
            .toList();
    }

    private CourseFeedback find(String id) {
        return feedbackRepo.findById(id)
            .orElseThrow(() -> new FeedbackApiException(HttpStatus.NOT_FOUND, "Feedback Not Found", "No feedback found: " + id));
    }

    private FeedbackDto toDto(CourseFeedback f) {
        return new FeedbackDto(f.getId(), f.getCourseId(), f.getInstructorId(), f.getStudentId(), f.getStudentName(),
            f.getRating(), f.getComment(), f.getStatus(), f.getInstructorReply(), f.getRepliedAt(),
            f.getCreatedAt(), f.getUpdatedAt());
    }
}
