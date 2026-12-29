package edu.learnsphere.content.controller;

import edu.learnsphere.content.dto.ContentDtos.*;
import edu.learnsphere.content.service.ContentService;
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

@RestController
@RequestMapping("/api/v1/content")
@Tag(name = "Course Content", description = "Curriculum sections, lessons, learning resources, and personal lesson notes")
public class ContentController {

    private final ContentService contentService;

    public ContentController(ContentService contentService) {
        this.contentService = contentService;
    }

    @GetMapping("/courses/{courseId}/curriculum")
    @Operation(summary = "Get course curriculum (redacts non-preview content for unauthenticated/unenrolled users)")
    public ResponseEntity<CurriculumDto> getCurriculum(
        @PathVariable String courseId,
        @AuthenticationPrincipal AuthPrincipal principal,
        @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authHeader
    ) {
        return ResponseEntity.ok(contentService.getCurriculum(courseId, principal, authHeader));
    }

    @GetMapping("/courses/{courseId}/stats")
    @Operation(summary = "Get course lesson count and total duration metadata")
    public ResponseEntity<CourseContentStatsDto> getStats(@PathVariable String courseId) {
        return ResponseEntity.ok(contentService.getStats(courseId));
    }

    @PostMapping("/courses/{courseId}/sections")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','ADMIN')")
    @Operation(summary = "Create a section inside a course")
    public ResponseEntity<SectionDto> createSection(
        @PathVariable String courseId,
        @Valid @RequestBody SectionRequest req,
        @AuthenticationPrincipal AuthPrincipal principal,
        @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authHeader
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(contentService.createSection(courseId, req, principal, authHeader));
    }

    @PutMapping("/sections/{sectionId}")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','ADMIN')")
    @Operation(summary = "Update a course section")
    public ResponseEntity<SectionDto> updateSection(
        @PathVariable String sectionId,
        @Valid @RequestBody SectionRequest req,
        @AuthenticationPrincipal AuthPrincipal principal,
        @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authHeader
    ) {
        return ResponseEntity.ok(contentService.updateSection(sectionId, req, principal, authHeader));
    }

    @DeleteMapping("/sections/{sectionId}")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','ADMIN')")
    @Operation(summary = "Delete a course section and its lessons")
    public ResponseEntity<Void> deleteSection(
        @PathVariable String sectionId,
        @AuthenticationPrincipal AuthPrincipal principal,
        @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authHeader
    ) {
        contentService.deleteSection(sectionId, principal, authHeader);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/sections/{sectionId}/lessons")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','ADMIN')")
    @Operation(summary = "Add a lesson to a section")
    public ResponseEntity<LessonDto> createLesson(
        @PathVariable String sectionId,
        @Valid @RequestBody LessonRequest req,
        @AuthenticationPrincipal AuthPrincipal principal,
        @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authHeader
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(contentService.createLesson(sectionId, req, principal, authHeader));
    }

    @PutMapping("/lessons/{lessonId}")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','ADMIN')")
    @Operation(summary = "Update a lesson")
    public ResponseEntity<LessonDto> updateLesson(
        @PathVariable String lessonId,
        @Valid @RequestBody LessonRequest req,
        @AuthenticationPrincipal AuthPrincipal principal,
        @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authHeader
    ) {
        return ResponseEntity.ok(contentService.updateLesson(lessonId, req, principal, authHeader));
    }

    @DeleteMapping("/lessons/{lessonId}")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','ADMIN')")
    @Operation(summary = "Delete a lesson")
    public ResponseEntity<Void> deleteLesson(
        @PathVariable String lessonId,
        @AuthenticationPrincipal AuthPrincipal principal,
        @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authHeader
    ) {
        contentService.deleteLesson(lessonId, principal, authHeader);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/lessons/{lessonId}/resources")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','ADMIN')")
    @Operation(summary = "Attach a learning resource to a lesson")
    public ResponseEntity<ResourceDto> addResource(
        @PathVariable String lessonId,
        @Valid @RequestBody ResourceRequest req,
        @AuthenticationPrincipal AuthPrincipal principal,
        @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authHeader
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(contentService.addResource(lessonId, req, principal, authHeader));
    }

    @DeleteMapping("/resources/{resourceId}")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','ADMIN')")
    @Operation(summary = "Delete a lesson resource")
    public ResponseEntity<Void> deleteResource(
        @PathVariable String resourceId,
        @AuthenticationPrincipal AuthPrincipal principal,
        @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authHeader
    ) {
        contentService.deleteResource(resourceId, principal, authHeader);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/lessons/{lessonId}/note")
    @Operation(summary = "Get the current user's personal note for a lesson")
    public ResponseEntity<NoteDto> getNote(@PathVariable String lessonId, @AuthenticationPrincipal AuthPrincipal principal) {
        return ResponseEntity.ok(contentService.getNote(lessonId, principal));
    }

    @PutMapping("/lessons/{lessonId}/note")
    @Operation(summary = "Create or update the current user's personal note for a lesson")
    public ResponseEntity<NoteDto> upsertNote(
        @PathVariable String lessonId,
        @Valid @RequestBody NoteRequest req,
        @AuthenticationPrincipal AuthPrincipal principal
    ) {
        return ResponseEntity.ok(contentService.upsertNote(lessonId, req, principal));
    }
}
