package edu.learnsphere.user.dto;

import edu.learnsphere.security.AccountStatus;
import edu.learnsphere.security.UserRole;

import java.time.Instant;
import java.time.LocalDate;

public record UserProfileDto(
    String id,
    String name,
    String email,
    UserRole role,
    AccountStatus status,
    String headline,
    String bio,
    String avatarInitials,
    String avatarColor,
    String location,
    boolean verified,
    LocalDate joinedDate,
    Instant lastActive,
    UserPreferenceDto preferences
) {
}
