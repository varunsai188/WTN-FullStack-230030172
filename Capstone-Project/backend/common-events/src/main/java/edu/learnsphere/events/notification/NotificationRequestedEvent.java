package edu.learnsphere.events.notification;

/**
 * Published by an authorized internal service to request an asynchronous notification inbox entry.
 */
public record NotificationRequestedEvent(
    String targetType,
    String targetValue,
    String notificationType,
    String title,
    String message,
    String linkUrl
) {
    public static final String EVENT_TYPE = "NotificationRequested";
    public static final int VERSION = 1;
}
