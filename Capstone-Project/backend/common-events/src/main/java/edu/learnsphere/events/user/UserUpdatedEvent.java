package edu.learnsphere.events.user;

/**
 * Published by user-service when a user updates safe profile attributes.
 */
public record UserUpdatedEvent(
    String userId,
    String name,
    String headline,
    String location
) {
    public static final String EVENT_TYPE = "UserUpdated";
    public static final int VERSION = 1;
}
