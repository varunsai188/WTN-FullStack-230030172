package edu.learnsphere.user.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Safe self-update request.
 * Intentionally omits role, status, and email so users cannot escalate privileges.
 */
public record UpdateProfileRequest(
    @NotBlank(message = "Name is required")
    @Size(min = 2, max = 120)
    String name,

    @Size(max = 200)
    String headline,

    @Size(max = 2000)
    String bio,

    @Size(max = 120)
    String location,

    Boolean emailNotifications,
    Boolean assignmentReminders,
    Boolean gradeNotifications,
    Boolean announcementAlerts,
    Boolean weeklyDigest,

    @Min(10) @Max(240)
    Integer dailyGoalMinutes
) {
}
