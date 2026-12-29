package edu.learnsphere.user.dto;

public record UserPreferenceDto(
    boolean emailNotifications,
    boolean assignmentReminders,
    boolean gradeNotifications,
    boolean announcementAlerts,
    boolean weeklyDigest,
    int dailyGoalMinutes
) {
}
