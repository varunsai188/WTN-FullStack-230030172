package edu.learnsphere.assessment.controller;

import edu.learnsphere.assessment.dto.AssessmentDtos.*;
import edu.learnsphere.assessment.service.AssessmentService;
import edu.learnsphere.security.AuthPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/assessments")
@Tag(name = "Assessments", description = "Assignments, submissions, grading, quizzes (max 3 attempts), and certificate eligibility")
public class AssessmentController {

    private final AssessmentService service;

    public AssessmentController(AssessmentService service) {
        this.service = service;
    }

    @PostMapping("/assignments")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','ADMIN')")
    @Operation(summary = "Create an assignment for a course")
    public ResponseEntity<AssignmentDto> createAssignment(
        @Valid @RequestBody AssignmentRequest req,
        @AuthenticationPrincipal AuthPrincipal principal,
        @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String auth
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.createAssignment(req, principal, auth));
    }

    @GetMapping("/courses/{courseId}/assignments")
    @Operation(summary = "List assignments for a course")
    public ResponseEntity<List<AssignmentDto>> listAssignments(@PathVariable String courseId) {
        return ResponseEntity.ok(service.listAssignmentsByCourse(courseId));
    }

    @PutMapping("/assignments/{id}")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','ADMIN')")
    @Operation(summary = "Update an assignment")
    public ResponseEntity<AssignmentDto> updateAssignment(
        @PathVariable String id,
        @Valid @RequestBody AssignmentRequest req,
        @AuthenticationPrincipal AuthPrincipal principal,
        @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String auth
    ) {
        return ResponseEntity.ok(service.updateAssignment(id, req, principal, auth));
    }

    @DeleteMapping("/assignments/{id}")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','ADMIN')")
    @Operation(summary = "Delete an assignment")
    public ResponseEntity<Void> deleteAssignment(
        @PathVariable String id,
        @AuthenticationPrincipal AuthPrincipal principal,
        @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String auth
    ) {
        service.deleteAssignment(id, principal, auth);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/assignments/{id}/submissions")
    @PreAuthorize("hasRole('STUDENT')")
    @Operation(summary = "Submit or resubmit an assignment (enrolled STUDENT)")
    public ResponseEntity<SubmissionDto> submitAssignment(
        @PathVariable String id,
        @Valid @RequestBody SubmissionRequest req,
        @AuthenticationPrincipal AuthPrincipal principal,
        @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String auth
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.submitAssignment(id, req, principal, auth));
    }

    @GetMapping("/assignments/{id}/submissions")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','ADMIN')")
    @Operation(summary = "List all submissions for an assignment (owner INSTRUCTOR or ADMIN)")
    public ResponseEntity<List<SubmissionDto>> listSubmissions(
        @PathVariable String id,
        @AuthenticationPrincipal AuthPrincipal principal,
        @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String auth
    ) {
        return ResponseEntity.ok(service.listSubmissionsForAssignment(id, principal, auth));
    }

    @GetMapping("/submissions/me")
    @PreAuthorize("hasRole('STUDENT')")
    @Operation(summary = "List current student's assignment submissions")
    public ResponseEntity<List<SubmissionDto>> listMySubmissions(@AuthenticationPrincipal AuthPrincipal principal) {
        return ResponseEntity.ok(service.listMySubmissions(principal));
    }

    @PatchMapping("/submissions/{submissionId}/grade")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','ADMIN')")
    @Operation(summary = "Grade a submission and optionally publish results")
    public ResponseEntity<SubmissionDto> gradeSubmission(
        @PathVariable String submissionId,
        @Valid @RequestBody GradeSubmissionRequest req,
        @AuthenticationPrincipal AuthPrincipal principal,
        @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String auth
    ) {
        return ResponseEntity.ok(service.gradeSubmission(submissionId, req, principal, auth));
    }

    @PostMapping("/quizzes")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','ADMIN')")
    @Operation(summary = "Create a quiz (max attempts capped at 3)")
    public ResponseEntity<InstructorQuizDetailDto> createQuiz(
        @Valid @RequestBody QuizRequest req,
        @AuthenticationPrincipal AuthPrincipal principal,
        @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String auth
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.createQuiz(req, principal, auth));
    }

    @GetMapping("/courses/{courseId}/quizzes")
    @Operation(summary = "List quizzes for a course with caller attempt summary")
    public ResponseEntity<List<QuizSummaryDto>> listQuizzes(@PathVariable String courseId, @AuthenticationPrincipal AuthPrincipal principal) {
        return ResponseEntity.ok(service.listQuizzesByCourse(courseId, principal));
    }

    @GetMapping("/quizzes/{quizId}")
    @Operation(summary = "Get student-safe quiz questions (correct answers are never exposed)")
    public ResponseEntity<StudentQuizDetailDto> getQuiz(@PathVariable String quizId, @AuthenticationPrincipal AuthPrincipal principal) {
        return ResponseEntity.ok(service.getQuizForStudent(quizId, principal));
    }

    @GetMapping("/quizzes/{quizId}/manage")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','ADMIN')")
    @Operation(summary = "Get quiz including answer key (owner INSTRUCTOR or ADMIN)")
    public ResponseEntity<InstructorQuizDetailDto> getQuizManage(
        @PathVariable String quizId,
        @AuthenticationPrincipal AuthPrincipal principal,
        @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String auth
    ) {
        return ResponseEntity.ok(service.getQuizForInstructor(quizId, principal, auth));
    }

    @PostMapping("/quizzes/{quizId}/attempts")
    @PreAuthorize("hasRole('STUDENT')")
    @Operation(summary = "Submit a quiz attempt for server-side scoring (max 3 attempts)")
    public ResponseEntity<QuizAttemptResultDto> submitQuiz(
        @PathVariable String quizId,
        @Valid @RequestBody QuizAttemptSubmitRequest req,
        @AuthenticationPrincipal AuthPrincipal principal,
        @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String auth
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.submitQuizAttempt(quizId, req, principal, auth));
    }

    @GetMapping("/quizzes/{quizId}/attempts/me")
    @PreAuthorize("hasRole('STUDENT')")
    @Operation(summary = "List current student's attempts for a quiz")
    public ResponseEntity<List<QuizAttemptSummaryDto>> listMyAttempts(@PathVariable String quizId, @AuthenticationPrincipal AuthPrincipal principal) {
        return ResponseEntity.ok(service.listMyAttempts(quizId, principal));
    }

    @GetMapping("/eligibility/{courseId}")
    @PreAuthorize("hasRole('STUDENT')")
    @Operation(summary = "Check whether the student passed all mandatory assessments for certificate eligibility")
    public ResponseEntity<AssessmentEligibilityDto> eligibility(@PathVariable String courseId, @AuthenticationPrincipal AuthPrincipal principal) {
        return ResponseEntity.ok(service.checkEligibility(courseId, principal));
    }

    @GetMapping(value = "/courses/{courseId}/grades/export", produces = "text/csv")
    @PreAuthorize("hasAnyRole('INSTRUCTOR','ADMIN')")
    @Operation(summary = "Export course grades as CSV (owner INSTRUCTOR or ADMIN)")
    public ResponseEntity<String> exportCsv(
        @PathVariable String courseId,
        @AuthenticationPrincipal AuthPrincipal principal,
        @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String auth
    ) {
        return ResponseEntity.ok()
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=grades-" + courseId + ".csv")
            .contentType(MediaType.parseMediaType("text/csv"))
            .body(service.exportGradesCsv(courseId, principal, auth));
    }
}
