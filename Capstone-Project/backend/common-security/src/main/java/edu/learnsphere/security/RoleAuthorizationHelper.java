package edu.learnsphere.security;

import edu.learnsphere.security.exception.UnauthorizedAccessException;

public final class RoleAuthorizationHelper {

    private RoleAuthorizationHelper() {
    }

    public static void requireSelfOrAdmin(AuthPrincipal principal, String targetUserId) {
        if (principal == null) {
            throw new UnauthorizedAccessException("Authentication is required");
        }
        if (!principal.isAdmin() && !principal.userId().equals(targetUserId)) {
            throw new UnauthorizedAccessException("You are not authorized to access this resource");
        }
    }

    public static void requireRole(AuthPrincipal principal, UserRole requiredRole) {
        if (principal == null) {
            throw new UnauthorizedAccessException("Authentication is required");
        }
        if (principal.role() != requiredRole) {
            throw new UnauthorizedAccessException("Required role: " + requiredRole.name());
        }
    }
}
