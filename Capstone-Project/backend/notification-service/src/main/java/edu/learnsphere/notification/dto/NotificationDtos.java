package edu.learnsphere.notification.dto;

import edu.learnsphere.notification.entity.TargetType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;

public class NotificationDtos {

    public record CreateNotificationRequest(
        @NotNull TargetType targetType,
        @Size(max = 64) String targetValue,
        @Size(max = 24) String notificationType,
        @NotBlank @Size(max = 180) String title,
        @NotBlank @Size(max = 4000) String message,
        @Size(max = 300) String linkUrl
    ) {}

    public record NotificationDto(
        String id, TargetType targetType, String targetValue, String notificationType,
        String title, String message, String linkUrl, boolean read, Instant createdAt
    ) {}

    public record NotificationInboxDto(long unreadCount, List<NotificationDto> items) {}

    public record CreateAnnouncementRequest(
        @NotBlank @Size(max = 180) String title,
        @NotBlank @Size(max = 5000) String body,
        @Size(max = 20) String audience
    ) {}

    public record AnnouncementDto(
        String id, String title, String body, String audience, String createdBy, Instant createdAt
    ) {}
}
