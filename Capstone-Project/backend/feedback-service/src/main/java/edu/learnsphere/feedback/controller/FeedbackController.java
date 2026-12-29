package edu.learnsphere.feedback.controller;

import edu.learnsphere.feedback.dto.FeedbackDtos.*;
import edu.learnsphere.feedback.service.FeedbackService;
import edu.learnsphere.security.AuthPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "Feedback & Testimonials", description = "Course reviews, instructor replies, admin moderation, and public testimonials")
public class FeedbackController {

    private final FeedbackService service;

    public FeedbackController(FeedbackService service) {
        this.service = service;
    }

    @GetMapping("/feedback/course/{courseId}")
    @Operation(summary = "List visible reviews and average rating for a course (public)")
    public ResponseEntity<CourseFeedbackSummaryDto> byCourse(@PathVariable String courseId) {
        return ResponseEntity.ok(service.listVisibleByCourse(courseId));
    }

    @GetMapping("/feedback/instructor/me")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','ADMIN')")
    @Operation(summary = "List reviews for courses owned by the authenticated instructor")
    public ResponseEntity<List<FeedbackDto>> forInstructor(@AuthenticationPrincipal AuthPrincipal principal) {
        return ResponseEntity.ok(service.listForInstructor(principal));
    }

    @GetMapping("/feedback")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "List all feedback across all statuses (ADMIN)")
    public ResponseEntity<List<FeedbackDto>> listAll() {
        return ResponseEntity.ok(service.listAllAdmin());
    }

    @PostMapping("/feedback")
    @PreAuthorize("hasRole('STUDENT')")
    @Operation(summary = "Submit a course review (enrolled STUDENT, 1 review per student per course)")
    public ResponseEntity<FeedbackDto> create(
        @Valid @RequestBody CreateFeedbackRequest req,
        @AuthenticationPrincipal AuthPrincipal principal,
        @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String auth
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(req, principal, auth));
    }

    @PostMapping("/feedback/{id}/reply")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','ADMIN')")
    @Operation(summary = "Post an instructor reply to a review (owner INSTRUCTOR or ADMIN)")
    public ResponseEntity<FeedbackDto> reply(
        @PathVariable String id,
        @Valid @RequestBody ReplyRequest req,
        @AuthenticationPrincipal AuthPrincipal principal
    ) {
        return ResponseEntity.ok(service.reply(id, req, principal));
    }

    @PatchMapping("/feedback/{id}/moderate")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Moderate review visibility (ADMIN)")
    public ResponseEntity<FeedbackDto> moderate(@PathVariable String id, @Valid @RequestBody ModerateRequest req) {
        return ResponseEntity.ok(service.moderate(id, req));
    }

    @DeleteMapping("/feedback/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Delete a review (ADMIN)")
    public ResponseEntity<Void> delete(@PathVariable String id) {
        service.delete(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/public/testimonials")
    @Operation(summary = "List featured public testimonials for the landing page")
    public ResponseEntity<List<TestimonialDto>> testimonials() {
        return ResponseEntity.ok(service.listTestimonials());
    }
}
