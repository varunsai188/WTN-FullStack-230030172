package edu.learnsphere.course.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RejectCourseRequest(@NotBlank @Size(min = 5, max = 1000) String reason) {}
