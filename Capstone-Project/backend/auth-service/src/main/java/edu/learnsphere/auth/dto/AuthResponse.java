package edu.learnsphere.auth.dto;

public record AuthResponse(
    String accessToken,
    String tokenType,
    long expiresInSeconds,
    AuthUserSummary user
) {
}
