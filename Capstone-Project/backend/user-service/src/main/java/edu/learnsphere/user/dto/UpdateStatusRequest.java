package edu.learnsphere.user.dto;

import edu.learnsphere.security.AccountStatus;
import jakarta.validation.constraints.NotNull;

public record UpdateStatusRequest(
    @NotNull(message = "Status is required")
    AccountStatus status
) {
}
