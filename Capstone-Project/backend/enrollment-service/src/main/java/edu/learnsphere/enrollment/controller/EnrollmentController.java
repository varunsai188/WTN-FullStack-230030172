package edu.learnsphere.enrollment.controller;

import edu.learnsphere.enrollment.dto.EnrollmentDtos.*;
import edu.learnsphere.enrollment.service.EnrollmentService;
import edu.learnsphere.security.AuthPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/enrollments")
@Tag(name = "Enrollments & Progress", description = "Free/demo course enrollments, lesson progress, wishlist, analytics, and CSV export")
public class EnrollmentController {

    private final EnrollmentService enrollmentService;

    public EnrollmentController(EnrollmentService enrollmentService) {
        this.enrollmentService = enrollmentService;
    }

    @PostMapping
    @PreAuthorize("hasRole('STUDENT')")
    @Operation(summary = "Enroll in a published course (free/demo enrollment, STUDENT only)")
    public ResponseEntity<EnrollmentDto> enroll(
        @Valid @RequestBody EnrollRequest req,
        @AuthenticationPrincipal AuthPrincipal principal,
        @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authHeader
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(enrollmentService.enroll(req.courseId(), principal, authHeader));
    }

    @GetMapping("/me")
    @PreAuthorize("hasRole('STUDENT')")
    @Operation(summary = "List authenticated student's enrollments")
    public ResponseEntity<List<EnrollmentDto>> listMine(@AuthenticationPrincipal AuthPrincipal principal) {
        return ResponseEntity.ok(enrollmentService.listMine(principal));
    }

    @GetMapping("/check")
    @Operation(summary = "Check whether the authenticated user is enrolled in a course")
    public ResponseEntity<EnrollmentCheckDto> check(@RequestParam String courseId, @AuthenticationPrincipal AuthPrincipal principal) {
        return ResponseEntity.ok(enrollmentService.checkEnrollment(courseId, principal));
    }

    @GetMapping("/status")
    @Operation(summary = "Get detailed enrollment and completion status for the current user and course")
    public ResponseEntity<EnrollmentStatusDto> status(@RequestParam String courseId, @AuthenticationPrincipal AuthPrincipal principal) {
        return ResponseEntity.ok(enrollmentService.getStatusForCourse(courseId, principal));
    }

    @GetMapping("/course/{courseId}")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','ADMIN')")
    @Operation(summary = "List enrollments for a course (owner INSTRUCTOR or ADMIN)")
    public ResponseEntity<List<EnrollmentDto>> listByCourse(
        @PathVariable String courseId,
        @AuthenticationPrincipal AuthPrincipal principal,
        @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authHeader
    ) {
        return ResponseEntity.ok(enrollmentService.listByCourse(courseId, principal, authHeader));
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "List all enrollments across the platform (ADMIN)")
    public ResponseEntity<Page<EnrollmentDto>> listAll(@PageableDefault(size = 20) Pageable pageable) {
        return ResponseEntity.ok(enrollmentService.listAllAdmin(pageable));
    }

    @PostMapping("/{enrollmentId}/lessons/{lessonId}/toggle")
    @PreAuthorize("hasRole('STUDENT')")
    @Operation(summary = "Toggle completion state for a lesson and recalculate course progress")
    public ResponseEntity<EnrollmentDto> toggleLesson(
        @PathVariable String enrollmentId,
        @PathVariable String lessonId,
        @Valid @RequestBody(required = false) ToggleLessonRequest req,
        @AuthenticationPrincipal AuthPrincipal principal
    ) {
        Integer minutes = req != null ? req.minutesSpent() : null;
        return ResponseEntity.ok(enrollmentService.toggleLesson(enrollmentId, lessonId, minutes, principal));
    }

    @GetMapping("/wishlist/me")
    @PreAuthorize("hasRole('STUDENT')")
    @Operation(summary = "Get the current student's wishlist")
    public ResponseEntity<List<WishlistItemDto>> wishlist(@AuthenticationPrincipal AuthPrincipal principal) {
        return ResponseEntity.ok(enrollmentService.getWishlist(principal));
    }

    @PostMapping("/wishlist/{courseId}")
    @PreAuthorize("hasRole('STUDENT')")
    @Operation(summary = "Save a course to the student's wishlist")
    public ResponseEntity<WishlistItemDto> addWishlist(@PathVariable String courseId, @AuthenticationPrincipal AuthPrincipal principal) {
        return ResponseEntity.status(HttpStatus.CREATED).body(enrollmentService.addToWishlist(courseId, principal));
    }

    @DeleteMapping("/wishlist/{courseId}")
    @PreAuthorize("hasRole('STUDENT')")
    @Operation(summary = "Remove a course from the student's wishlist")
    public ResponseEntity<Void> removeWishlist(@PathVariable String courseId, @AuthenticationPrincipal AuthPrincipal principal) {
        enrollmentService.removeFromWishlist(courseId, principal);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/analytics/student/me")
    @PreAuthorize("hasRole('STUDENT')")
    @Operation(summary = "Get personal learning analytics for the authenticated student")
    public ResponseEntity<StudentAnalyticsDto> studentAnalytics(@AuthenticationPrincipal AuthPrincipal principal) {
        return ResponseEntity.ok(enrollmentService.studentAnalytics(principal));
    }

    @GetMapping("/analytics/instructor/me")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','ADMIN')")
    @Operation(summary = "Get enrollment analytics across the instructor's courses")
    public ResponseEntity<InstructorAnalyticsDto> instructorAnalytics(@AuthenticationPrincipal AuthPrincipal principal) {
        return ResponseEntity.ok(enrollmentService.instructorAnalytics(principal));
    }

    @GetMapping("/analytics/admin")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Get platform-wide enrollment analytics (ADMIN)")
    public ResponseEntity<AdminAnalyticsDto> adminAnalytics() {
        return ResponseEntity.ok(enrollmentService.adminAnalytics());
    }

    @GetMapping(value = "/export", produces = "text/csv")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Export all enrollments as CSV (ADMIN)")
    public ResponseEntity<String> exportCsv() {
        return ResponseEntity.ok()
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=enrollments.csv")
            .contentType(MediaType.parseMediaType("text/csv"))
            .body(enrollmentService.exportCsv());
    }
}
