package edu.learnsphere.course.dto;

import edu.learnsphere.course.entity.CourseLevel;
import edu.learnsphere.course.entity.CourseStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record CourseDto(
    String id,
    String title,
    String subtitle,
    String description,
    String categoryId,
    String categoryName,
    String instructorId,
    String instructorName,
    CourseLevel level,
    BigDecimal price,
    int durationHours,
    String thumbnailUrl,
    BigDecimal rating,
    int reviewCount,
    int enrolledCount,
    BigDecimal completionRate,
    CourseStatus status,
    boolean featured,
    String rejectionReason,
    String language,
    List<String> outcomes,
    List<String> skills,
    List<String> requirements,
    Instant createdAt,
    Instant updatedAt
) {}
