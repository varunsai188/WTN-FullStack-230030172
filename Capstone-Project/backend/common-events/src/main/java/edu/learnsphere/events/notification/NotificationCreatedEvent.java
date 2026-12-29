package edu.learnsphere.events.notification;

/**
 * Published by notification-service after persisting a notification record.
 */
public record NotificationCreatedEvent(
    String notificationId,
    String targetType,
    String targetValue,
    String notificationType,
    String title
) {
    public static final String EVENT_TYPE = "NotificationCreated";
    public static final int VERSION = 1;
}
