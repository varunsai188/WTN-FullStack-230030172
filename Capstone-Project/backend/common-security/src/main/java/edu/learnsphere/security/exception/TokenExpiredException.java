package edu.learnsphere.security.exception;

public class TokenExpiredException extends InvalidTokenException {
    public TokenExpiredException(String message, Throwable cause) {
        super(message, cause);
    }
}
