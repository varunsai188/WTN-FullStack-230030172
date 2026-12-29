package edu.learnsphere.notification.controller;

import edu.learnsphere.notification.dto.NotificationDtos.*;
import edu.learnsphere.notification.service.NotificationService;
import edu.learnsphere.security.AuthPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "Notifications & Announcements", description = "Personal/role/broadcast notifications and platform announcements")
public class NotificationController {

    private final NotificationService service;

    public NotificationController(NotificationService service) {
        this.service = service;
    }

    @GetMapping("/notifications/me")
    @Operation(summary = "Get current user's notification inbox with unread count")
    public ResponseEntity<NotificationInboxDto> inbox(@AuthenticationPrincipal AuthPrincipal principal) {
        return ResponseEntity.ok(service.getInbox(principal));
    }

    @PatchMapping("/notifications/{id}/read")
    @Operation(summary = "Mark a notification as read")
    public ResponseEntity<Void> markRead(@PathVariable String id, @AuthenticationPrincipal AuthPrincipal principal) {
        service.markRead(id, principal);
        return ResponseEntity.noContent().build();
    }

    @PatchMapping("/notifications/read-all")
    @Operation(summary = "Mark all visible notifications as read")
    public ResponseEntity<Map<String, Integer>> markAllRead(@AuthenticationPrincipal AuthPrincipal principal) {
        return ResponseEntity.ok(Map.of("markedRead", service.markAllRead(principal)));
    }

    @PostMapping("/notifications")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Create a targeted or broadcast notification (ADMIN)")
    public ResponseEntity<NotificationDto> create(@Valid @RequestBody CreateNotificationRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.createNotification(req));
    }

    @GetMapping("/announcements")
    @Operation(summary = "List platform announcements visible to the caller's role")
    public ResponseEntity<List<AnnouncementDto>> listAnnouncements(@AuthenticationPrincipal AuthPrincipal principal) {
        return ResponseEntity.ok(service.listAnnouncements(principal));
    }

    @PostMapping("/announcements")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Publish an announcement and mirror to matching notification inboxes (ADMIN)")
    public ResponseEntity<AnnouncementDto> createAnnouncement(
        @Valid @RequestBody CreateAnnouncementRequest req,
        @AuthenticationPrincipal AuthPrincipal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.createAnnouncement(req, principal));
    }

    @DeleteMapping("/announcements/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Delete an announcement (ADMIN)")
    public ResponseEntity<Void> deleteAnnouncement(@PathVariable String id) {
        service.deleteAnnouncement(id);
        return ResponseEntity.noContent().build();
    }
}
