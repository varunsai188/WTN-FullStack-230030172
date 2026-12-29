package edu.learnsphere.events.user;

/**
 * Published by user-service when an administrator changes an account status (e.g., ACTIVE/SUSPENDED).
 * Consumed by auth-service to mirror status and revoke active refresh tokens.
 */
public record UserStatusChangedEvent(
    String userId,
    String status,
    String changedBy
) {
    public static final String EVENT_TYPE = "UserStatusChanged";
    public static final int VERSION = 1;
}
