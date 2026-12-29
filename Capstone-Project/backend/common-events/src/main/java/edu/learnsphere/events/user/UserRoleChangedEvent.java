package edu.learnsphere.events.user;

/**
 * Published by user-service when an administrator changes an account role.
 */
public record UserRoleChangedEvent(
    String userId,
    String role,
    String changedBy
) {
    public static final String EVENT_TYPE = "UserRoleChanged";
    public static final int VERSION = 1;
}
