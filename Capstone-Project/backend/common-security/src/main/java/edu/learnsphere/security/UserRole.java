package edu.learnsphere.security;

public enum UserRole {
    STUDENT,
    INSTRUCTOR,
    ADMIN;

    public String authority() {
        return "ROLE_" + name();
    }
}
