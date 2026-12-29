package edu.learnsphere.content.dto;

import edu.learnsphere.content.entity.LessonType;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;

public class ContentDtos {

    public record SectionRequest(
        @NotBlank @Size(max = 180) String title,
        @Min(0) int sortOrder
    ) {}

    public record LessonRequest(
        @NotBlank @Size(max = 180) String title,
        @NotNull LessonType lessonType,
        @Min(0) int durationMinutes,
        @Size(max = 500) String videoUrl,
        String articleContent,
        boolean freePreview,
        @Min(0) int sortOrder
    ) {}

    public record ResourceRequest(
        @NotBlank @Size(max = 180) String name,
        @NotBlank @Size(max = 40) String resourceType,
        @NotBlank @Size(max = 500) String url,
        @Size(max = 500) String storageKey,
        Long sizeBytes
    ) {}

    public record NoteRequest(@NotNull @Size(max = 20000) String content) {}

    public record ResourceDto(
        String id, String lessonId, String name, String resourceType,
        String url, String storageKey, Long sizeBytes, Instant createdAt
    ) {}

    public record LessonDto(
        String id, String sectionId, String courseId, String title, LessonType lessonType,
        int durationMinutes, String videoUrl, String articleContent, boolean freePreview,
        boolean locked, int sortOrder, List<ResourceDto> resources
    ) {}

    public record SectionDto(
        String id, String courseId, String title, int sortOrder, List<LessonDto> lessons
    ) {}

    public record CurriculumDto(
        String courseId, int sectionCount, int totalLessons, int totalDurationMinutes,
        boolean hasFullAccess, List<SectionDto> sections
    ) {}

    public record CourseContentStatsDto(
        String courseId, int sectionCount, int totalLessons, int totalDurationMinutes
    ) {}

    public record NoteDto(String id, String lessonId, String content, Instant updatedAt) {}
}
