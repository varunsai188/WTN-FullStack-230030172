package edu.learnsphere.course.exception;

import org.springframework.http.HttpStatus;

public class CourseApiException extends RuntimeException {
    private final HttpStatus status;
    private final String title;

    public CourseApiException(HttpStatus status, String title, String message) {
        super(message);
        this.status = status;
        this.title = title;
    }

    public HttpStatus getStatus() { return status; }
    public String getTitle() { return title; }
}
