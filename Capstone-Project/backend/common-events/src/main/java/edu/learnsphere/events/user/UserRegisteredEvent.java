package edu.learnsphere.events.user;

/**
 * Published by auth-service when a new account is registered.
 * Contains strictly non-sensitive profile initialization data.
 */
public record UserRegisteredEvent(
    String userId,
    String name,
    String email,
    String role,
    String headline
) {
    public static final String EVENT_TYPE = "UserRegistered";
    public static final int VERSION = 1;
}
