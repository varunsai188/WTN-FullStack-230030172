package edu.learnsphere.course.dto;

import edu.learnsphere.course.entity.CourseLevel;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.util.List;

public record CourseUpsertRequest(
    @NotBlank @Size(min = 5, max = 180) String title,
    @NotBlank @Size(max = 280) String subtitle,
    @NotBlank @Size(min = 10, max = 5000) String description,
    @NotBlank String categoryId,
    @NotNull CourseLevel level,
    @NotNull @DecimalMin("0.00") BigDecimal price,
    @Min(1) @Max(500) int durationHours,
    @Size(max = 500) String thumbnailUrl,
    @Size(max = 500) String thumbnailStorageKey,
    @Size(max = 40) String language,
    @Size(max = 120) String instructorName,
    List<String> outcomes,
    List<String> skills,
    List<String> requirements
) {}
