package edu.learnsphere.feedback.dto;

import edu.learnsphere.feedback.entity.FeedbackStatus;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public class FeedbackDtos {

    public record CreateFeedbackRequest(
        @NotBlank String courseId,
        @Min(1) @Max(5) int rating,
        @NotBlank @Size(max = 2000) String comment,
        @Size(max = 120) String studentName
    ) {}

    public record ReplyRequest(@NotBlank @Size(max = 2000) String reply) {}

    public record ModerateRequest(@NotNull FeedbackStatus status) {}

    public record FeedbackDto(
        String id, String courseId, String instructorId, String studentId, String studentName,
        int rating, String comment, FeedbackStatus status, String instructorReply,
        Instant repliedAt, Instant createdAt, Instant updatedAt
    ) {}

    public record CourseFeedbackSummaryDto(
        String courseId, BigDecimal averageRating, int reviewCount, List<FeedbackDto> reviews
    ) {}

    public record TestimonialDto(
        String id, String authorName, String authorRole, String quote, int rating, String avatarInitials
    ) {}
}
