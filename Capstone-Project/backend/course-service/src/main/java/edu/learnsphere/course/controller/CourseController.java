package edu.learnsphere.course.controller;

import edu.learnsphere.course.dto.*;
import edu.learnsphere.course.entity.CourseLevel;
import edu.learnsphere.course.entity.CourseStatus;
import edu.learnsphere.course.service.CourseService;
import edu.learnsphere.security.AuthPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "Courses & Categories", description = "Public catalog, instructor course authoring, and admin approval workflow")
public class CourseController {

    private final CourseService courseService;

    public CourseController(CourseService courseService) {
        this.courseService = courseService;
    }

    @GetMapping("/courses")
    @Operation(summary = "Browse and filter published courses")
    public ResponseEntity<Page<CourseDto>> listPublished(
        @RequestParam(required = false) String q,
        @RequestParam(required = false) String categoryId,
        @RequestParam(required = false) CourseLevel level,
        @RequestParam(required = false) String priceType,
        @RequestParam(required = false) BigDecimal minRating,
        @RequestParam(required = false) String duration,
        @RequestParam(required = false) Boolean featured,
        @RequestParam(required = false) String instructorId,
        @PageableDefault(size = 12) Pageable pageable
    ) {
        return ResponseEntity.ok(courseService.listPublished(q, categoryId, level, priceType, minRating, duration, featured, instructorId, pageable));
    }

    @GetMapping("/courses/mine")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','ADMIN')")
    @Operation(summary = "List courses owned by the authenticated instructor")
    public ResponseEntity<Page<CourseDto>> listMine(
        @AuthenticationPrincipal AuthPrincipal principal,
        @PageableDefault(size = 20) Pageable pageable
    ) {
        return ResponseEntity.ok(courseService.listMine(principal, pageable));
    }

    @GetMapping("/admin/courses")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "List all courses across all statuses (ADMIN)")
    public ResponseEntity<Page<CourseDto>> listAdmin(
        @RequestParam(required = false) String q,
        @RequestParam(required = false) String categoryId,
        @RequestParam(required = false) CourseStatus status,
        @PageableDefault(size = 20) Pageable pageable
    ) {
        return ResponseEntity.ok(courseService.listAllForAdmin(q, categoryId, status, pageable));
    }

    @GetMapping("/courses/{id}")
    @Operation(summary = "Get course details (public if PUBLISHED; owner/ADMIN otherwise)")
    public ResponseEntity<CourseDto> getById(@PathVariable String id, @AuthenticationPrincipal AuthPrincipal principal) {
        return ResponseEntity.ok(courseService.getById(id, principal));
    }

    @PostMapping("/courses")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','ADMIN')")
    @Operation(summary = "Create a new DRAFT course")
    public ResponseEntity<CourseDto> create(@Valid @RequestBody CourseUpsertRequest req, @AuthenticationPrincipal AuthPrincipal principal) {
        return ResponseEntity.status(HttpStatus.CREATED).body(courseService.createCourse(req, principal));
    }

    @PutMapping("/courses/{id}")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','ADMIN')")
    @Operation(summary = "Update an owned course")
    public ResponseEntity<CourseDto> update(@PathVariable String id, @Valid @RequestBody CourseUpsertRequest req, @AuthenticationPrincipal AuthPrincipal principal) {
        return ResponseEntity.ok(courseService.updateCourse(id, req, principal));
    }

    @DeleteMapping("/courses/{id}")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','ADMIN')")
    @Operation(summary = "Delete an owned non-published course (ADMIN may delete any)")
    public ResponseEntity<Void> delete(@PathVariable String id, @AuthenticationPrincipal AuthPrincipal principal) {
        courseService.deleteCourse(id, principal);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/courses/{id}/submit")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','ADMIN')")
    @Operation(summary = "Submit a DRAFT or REJECTED course for admin approval")
    public ResponseEntity<CourseDto> submit(@PathVariable String id, @AuthenticationPrincipal AuthPrincipal principal) {
        return ResponseEntity.ok(courseService.submitForApproval(id, principal));
    }

    @PostMapping("/courses/{id}/approve")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Approve and publish a pending course (ADMIN)")
    public ResponseEntity<CourseDto> approve(@PathVariable String id, @AuthenticationPrincipal AuthPrincipal principal) {
        return ResponseEntity.ok(courseService.approveCourse(id, principal));
    }

    @PostMapping("/courses/{id}/reject")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Reject a pending course with required reason (ADMIN)")
    public ResponseEntity<CourseDto> reject(@PathVariable String id, @Valid @RequestBody RejectCourseRequest req, @AuthenticationPrincipal AuthPrincipal principal) {
        return ResponseEntity.ok(courseService.rejectCourse(id, req.reason(), principal));
    }

    @PatchMapping("/courses/{id}/featured")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Toggle featured status on a course (ADMIN)")
    public ResponseEntity<CourseDto> featured(@PathVariable String id, @RequestBody Map<String, Boolean> body, @AuthenticationPrincipal AuthPrincipal principal) {
        return ResponseEntity.ok(courseService.setFeatured(id, Boolean.TRUE.equals(body.get("featured")), principal));
    }

    @PatchMapping("/courses/{id}/status")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Update course status directly (ADMIN)")
    public ResponseEntity<CourseDto> status(@PathVariable String id, @RequestBody Map<String, String> body, @AuthenticationPrincipal AuthPrincipal principal) {
        return ResponseEntity.ok(courseService.setStatus(id, CourseStatus.valueOf(body.get("status")), principal));
    }

    @GetMapping("/categories")
    @Operation(summary = "List course categories with live course counts")
    public ResponseEntity<List<CategoryDto>> listCategories() {
        return ResponseEntity.ok(courseService.listCategories());
    }

    @PostMapping("/categories")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Create category (ADMIN)")
    public ResponseEntity<CategoryDto> createCategory(@Valid @RequestBody CategoryRequest req, @AuthenticationPrincipal AuthPrincipal principal) {
        return ResponseEntity.status(HttpStatus.CREATED).body(courseService.createCategory(req, principal));
    }

    @PutMapping("/categories/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Update category (ADMIN)")
    public ResponseEntity<CategoryDto> updateCategory(@PathVariable String id, @Valid @RequestBody CategoryRequest req, @AuthenticationPrincipal AuthPrincipal principal) {
        return ResponseEntity.ok(courseService.updateCategory(id, req, principal));
    }

    @DeleteMapping("/categories/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Delete unused category (ADMIN)")
    public ResponseEntity<Void> deleteCategory(@PathVariable String id, @AuthenticationPrincipal AuthPrincipal principal) {
        courseService.deleteCategory(id, principal);
        return ResponseEntity.noContent().build();
    }
}
