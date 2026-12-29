package edu.learnsphere.user.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "user_preferences")
public class UserPreference {

    @Id
    @Column(name = "user_id", length = 36, nullable = false)
    private String userId;

    @Column(name = "email_notifications", nullable = false)
    private boolean emailNotifications = true;

    @Column(name = "assignment_reminders", nullable = false)
    private boolean assignmentReminders = true;

    @Column(name = "grade_notifications", nullable = false)
    private boolean gradeNotifications = true;

    @Column(name = "announcement_alerts", nullable = false)
    private boolean announcementAlerts = true;

    @Column(name = "weekly_digest", nullable = false)
    private boolean weeklyDigest = true;

    @Column(name = "daily_goal_minutes", nullable = false)
    private int dailyGoalMinutes = 45;

    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }
    public boolean isEmailNotifications() { return emailNotifications; }
    public void setEmailNotifications(boolean emailNotifications) { this.emailNotifications = emailNotifications; }
    public boolean isAssignmentReminders() { return assignmentReminders; }
    public void setAssignmentReminders(boolean assignmentReminders) { this.assignmentReminders = assignmentReminders; }
    public boolean isGradeNotifications() { return gradeNotifications; }
    public void setGradeNotifications(boolean gradeNotifications) { this.gradeNotifications = gradeNotifications; }
    public boolean isAnnouncementAlerts() { return announcementAlerts; }
    public void setAnnouncementAlerts(boolean announcementAlerts) { this.announcementAlerts = announcementAlerts; }
    public boolean isWeeklyDigest() { return weeklyDigest; }
    public void setWeeklyDigest(boolean weeklyDigest) { this.weeklyDigest = weeklyDigest; }
    public int getDailyGoalMinutes() { return dailyGoalMinutes; }
    public void setDailyGoalMinutes(int dailyGoalMinutes) { this.dailyGoalMinutes = dailyGoalMinutes; }
}
