package edu.learnsphere.security.exception;

public class UnauthorizedAccessException extends SecurityException {
    public UnauthorizedAccessException(String message) {
        super(message);
    }
}
