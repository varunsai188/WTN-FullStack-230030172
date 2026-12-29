package edu.learnsphere.enrollment.dto;

import edu.learnsphere.enrollment.entity.EnrollmentStatus;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public class EnrollmentDtos {

    public record EnrollRequest(@NotBlank String courseId) {}

    public record ToggleLessonRequest(@Min(0) @Max(600) Integer minutesSpent) {}

    public record EnrollmentDto(
        String id, String studentId, String courseId, String courseTitle, String instructorId,
        EnrollmentStatus status, BigDecimal progressPercent, BigDecimal hoursSpent,
        String lastLessonId, List<String> completedLessonIds,
        Instant enrolledAt, Instant completedAt, Instant updatedAt
    ) {}

    public record EnrollmentCheckDto(boolean enrolled, String enrollmentId) {}

    public record EnrollmentStatusDto(
        boolean enrolled, String enrollmentId, EnrollmentStatus status,
        BigDecimal progressPercent, String courseTitle, String instructorId,
        List<String> completedLessonIds
    ) {}

    public record WishlistItemDto(String id, String courseId, Instant createdAt) {}

    public record StudentAnalyticsDto(
        long totalEnrolled, long completedCourses, long activeCourses,
        BigDecimal totalHoursSpent, BigDecimal averageProgressPercent,
        long studyMinutesLast7Days
    ) {}

    public record InstructorAnalyticsDto(
        long totalEnrollments, long completedEnrollments,
        long uniqueStudents, BigDecimal averageProgressPercent
    ) {}

    public record AdminAnalyticsDto(
        long totalEnrollments, long activeEnrollments, long completedEnrollments,
        long uniqueStudents, BigDecimal averageProgressPercent
    ) {}
}
