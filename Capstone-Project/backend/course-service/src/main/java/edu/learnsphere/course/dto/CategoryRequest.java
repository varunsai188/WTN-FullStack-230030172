package edu.learnsphere.course.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CategoryRequest(
    @NotBlank @Size(min = 2, max = 100) String name,
    @Size(max = 255) String description,
    @Size(max = 50) String icon,
    @Size(max = 16) String accentColor
) {}
