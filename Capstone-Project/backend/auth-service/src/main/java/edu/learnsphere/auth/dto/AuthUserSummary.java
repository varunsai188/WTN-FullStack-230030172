package edu.learnsphere.auth.dto;

import edu.learnsphere.security.AccountStatus;
import edu.learnsphere.security.UserRole;

public record AuthUserSummary(
    String id,
    String email,
    UserRole role,
    AccountStatus status
) {
}
