package edu.learnsphere.assessment.dto;

import edu.learnsphere.assessment.entity.SubmissionStatus;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public class AssessmentDtos {

    public record AssignmentRequest(
        @NotBlank String courseId,
        @NotBlank @Size(max = 180) String title,
        @NotBlank String description,
        Instant dueDate,
        @Min(1) @Max(1000) int maxMarks,
        @Min(0) @Max(1000) int passingScore,
        boolean mandatory
    ) {}

    public record AssignmentDto(
        String id, String courseId, String instructorId, String title, String description,
        Instant dueDate, int maxMarks, int passingScore, boolean mandatory, Instant createdAt
    ) {}

    public record SubmissionRequest(
        @Size(max = 500) String contentUrl,
        @Size(max = 20000) String contentText,
        @Size(max = 120) String studentName
    ) {}

    public record GradeSubmissionRequest(
        @NotNull @DecimalMin("0") BigDecimal marks,
        @Size(max = 4000) String feedback,
        boolean published
    ) {}

    public record SubmissionDto(
        String id, String assignmentId, String courseId, String studentId, String studentName,
        String contentUrl, String contentText, BigDecimal marks, String feedback,
        SubmissionStatus status, boolean published, Instant submittedAt, Instant gradedAt
    ) {}

    public record QuizQuestionRequest(
        @NotBlank String prompt,
        @NotEmpty @Size(min = 2, max = 8) List<@NotBlank String> options,
        @Min(0) int correctIndex,
        String explanation
    ) {}

    public record QuizRequest(
        @NotBlank String courseId,
        @NotBlank @Size(max = 180) String title,
        String description,
        @Min(1) @Max(240) int durationMinutes,
        @Min(1) @Max(3) Integer maxAttempts,
        @DecimalMin("0") @DecimalMax("100") BigDecimal passingScore,
        boolean mandatory,
        @NotEmpty List<@Valid QuizQuestionRequest> questions
    ) {}

    /** Student-safe question view: never contains correctIndex or explanation. */
    public record StudentQuizQuestionDto(
        String id, String prompt, List<String> options, int sortOrder
    ) {}

    /** Instructor/Admin question view: includes answer key. */
    public record InstructorQuizQuestionDto(
        String id, String prompt, List<String> options, int correctIndex, String explanation, int sortOrder
    ) {}

    public record QuizSummaryDto(
        String id, String courseId, String instructorId, String title, String description,
        int durationMinutes, int maxAttempts, BigDecimal passingScore, boolean mandatory,
        int questionCount, int attemptsUsed, BigDecimal bestScore, boolean passed
    ) {}

    public record StudentQuizDetailDto(
        String id, String courseId, String title, String description,
        int durationMinutes, int maxAttempts, BigDecimal passingScore, boolean mandatory,
        int attemptsUsed, int attemptsRemaining, List<StudentQuizQuestionDto> questions
    ) {}

    public record InstructorQuizDetailDto(
        String id, String courseId, String title, String description,
        int durationMinutes, int maxAttempts, BigDecimal passingScore, boolean mandatory,
        List<InstructorQuizQuestionDto> questions
    ) {}

    public record QuizAttemptSubmitRequest(
        @NotNull List<Integer> answers
    ) {}

    public record QuestionFeedbackDto(
        String questionId, int selectedIndex, int correctIndex, boolean correct, String explanation
    ) {}

    public record QuizAttemptResultDto(
        String id, String quizId, String courseId, int attemptNumber, int maxAttempts,
        int attemptsRemaining, BigDecimal scorePercent, boolean passed, Instant submittedAt,
        List<QuestionFeedbackDto> feedback
    ) {}

    public record QuizAttemptSummaryDto(
        String id, String quizId, String courseId, String studentId,
        int attemptNumber, BigDecimal scorePercent, boolean passed, Instant submittedAt
    ) {}

    public record AssessmentEligibilityDto(
        String courseId, boolean eligible, BigDecimal finalGrade,
        int totalMandatoryAssignments, int passedMandatoryAssignments,
        int totalMandatoryQuizzes, int passedMandatoryQuizzes,
        List<String> missingItems
    ) {}
}
