package edu.learnsphere.security;

import java.security.Principal;

public record AuthPrincipal(
    String userId,
    String email,
    UserRole role
) implements Principal {

    @Override
    public String getName() {
        return userId;
    }

    public boolean isAdmin() {
        return role == UserRole.ADMIN;
    }

    public boolean isInstructor() {
        return role == UserRole.INSTRUCTOR;
    }

    public boolean isStudent() {
        return role == UserRole.STUDENT;
    }
}
