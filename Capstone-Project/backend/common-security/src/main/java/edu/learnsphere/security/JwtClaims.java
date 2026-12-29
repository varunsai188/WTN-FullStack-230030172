package edu.learnsphere.security;

import java.time.Instant;

public record JwtClaims(
    String tokenId,
    String userId,
    String email,
    UserRole role,
    String issuer,
    Instant issuedAt,
    Instant expiresAt
) {
    public AuthPrincipal toPrincipal() {
        return new AuthPrincipal(userId, email, role);
    }
}
