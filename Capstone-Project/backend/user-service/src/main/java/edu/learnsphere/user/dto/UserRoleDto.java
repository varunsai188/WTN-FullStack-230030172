package edu.learnsphere.user.dto;

import edu.learnsphere.security.UserRole;

public record UserRoleDto(
    String userId,
    UserRole role
) {
}
