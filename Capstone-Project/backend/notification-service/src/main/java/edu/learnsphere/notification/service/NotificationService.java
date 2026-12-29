package edu.learnsphere.notification.service;

import edu.learnsphere.notification.dto.NotificationDtos.*;
import edu.learnsphere.notification.entity.Announcement;
import edu.learnsphere.notification.entity.Notification;
import edu.learnsphere.notification.entity.NotificationRead;
import edu.learnsphere.notification.entity.TargetType;
import edu.learnsphere.events.KafkaTopics;
import edu.learnsphere.events.notification.NotificationCreatedEvent;
import edu.learnsphere.notification.exception.NotificationApiException;
import edu.learnsphere.notification.kafka.OutboxService;
import edu.learnsphere.notification.repository.AnnouncementRepository;
import edu.learnsphere.notification.repository.NotificationReadRepository;
import edu.learnsphere.notification.repository.NotificationRepository;
import edu.learnsphere.security.AuthPrincipal;
import org.slf4j.MDC;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class NotificationService {

    private final NotificationRepository notifRepo;
    private final NotificationReadRepository readRepo;
    private final AnnouncementRepository announcementRepo;
    private final OutboxService outboxService;

    public NotificationService(
        NotificationRepository notifRepo,
        NotificationReadRepository readRepo,
        AnnouncementRepository announcementRepo,
        OutboxService outboxService
    ) {
        this.notifRepo = notifRepo;
        this.readRepo = readRepo;
        this.announcementRepo = announcementRepo;
        this.outboxService = outboxService;
    }

    @Transactional(readOnly = true)
    public NotificationInboxDto getInbox(AuthPrincipal principal) {
        List<Notification> visible = notifRepo.findVisibleForUser(principal.userId(), principal.role().name());
        Set<String> readIds = readRepo.findByUserId(principal.userId()).stream()
            .map(NotificationRead::getNotificationId).collect(Collectors.toSet());
        List<NotificationDto> dtos = visible.stream().map(n -> new NotificationDto(
            n.getId(), n.getTargetType(), n.getTargetValue(), n.getNotificationType(),
            n.getTitle(), n.getMessage(), n.getLinkUrl(), readIds.contains(n.getId()), n.getCreatedAt()
        )).toList();
        long unread = dtos.stream().filter(d -> !d.read()).count();
        return new NotificationInboxDto(unread, dtos);
    }

    @Transactional
    public void markRead(String notificationId, AuthPrincipal principal) {
        if (!notifRepo.existsById(notificationId)) {
            throw new NotificationApiException(HttpStatus.NOT_FOUND, "Not Found", "Notification not found: " + notificationId);
        }
        NotificationRead.PK pk = new NotificationRead.PK(notificationId, principal.userId());
        if (!readRepo.existsById(pk)) {
            NotificationRead nr = new NotificationRead();
            nr.setNotificationId(notificationId);
            nr.setUserId(principal.userId());
            readRepo.save(nr);
        }
    }

    @Transactional
    public int markAllRead(AuthPrincipal principal) {
        List<Notification> visible = notifRepo.findVisibleForUser(principal.userId(), principal.role().name());
        Set<String> alreadyRead = readRepo.findByUserId(principal.userId()).stream()
            .map(NotificationRead::getNotificationId).collect(Collectors.toSet());
        int marked = 0;
        for (Notification n : visible) {
            if (!alreadyRead.contains(n.getId())) {
                NotificationRead nr = new NotificationRead();
                nr.setNotificationId(n.getId());
                nr.setUserId(principal.userId());
                readRepo.save(nr);
                marked++;
            }
        }
        return marked;
    }

    @Transactional
    public NotificationDto createNotification(CreateNotificationRequest req) {
        if (req.targetType() != TargetType.ALL && (req.targetValue() == null || req.targetValue().isBlank())) {
            throw new NotificationApiException(HttpStatus.BAD_REQUEST, "Missing Target", "targetValue is required for USER or ROLE notifications.");
        }
        Notification n = new Notification();
        n.setId(UUID.randomUUID().toString());
        n.setTargetType(req.targetType());
        n.setTargetValue(req.targetType() == TargetType.ALL ? null : req.targetValue().trim());
        n.setNotificationType(req.notificationType() != null && !req.notificationType().isBlank() ? req.notificationType().trim() : "INFO");
        n.setTitle(req.title().trim());
        n.setMessage(req.message().trim());
        n.setLinkUrl(req.linkUrl());
        n = notifRepo.save(n);
        outboxService.enqueue(
            KafkaTopics.NOTIFICATION_CREATED, n.getId(), "Notification", n.getId(),
            NotificationCreatedEvent.EVENT_TYPE, NotificationCreatedEvent.VERSION, MDC.get("correlationId"),
            new NotificationCreatedEvent(n.getId(), n.getTargetType().name(), n.getTargetValue(), n.getNotificationType(), n.getTitle())
        );
        return new NotificationDto(n.getId(), n.getTargetType(), n.getTargetValue(), n.getNotificationType(),
            n.getTitle(), n.getMessage(), n.getLinkUrl(), false, n.getCreatedAt());
    }

    @Transactional(readOnly = true)
    public List<AnnouncementDto> listAnnouncements(AuthPrincipal principal) {
        return announcementRepo.findAllByOrderByCreatedAtDesc().stream()
            .filter(a -> principal.isAdmin() || "ALL".equalsIgnoreCase(a.getAudience())
                || principal.role().name().equalsIgnoreCase(a.getAudience()))
            .map(this::toAnnouncementDto).toList();
    }

    @Transactional
    public AnnouncementDto createAnnouncement(CreateAnnouncementRequest req, AuthPrincipal admin) {
        String audience = (req.audience() == null || req.audience().isBlank()) ? "ALL" : req.audience().trim().toUpperCase();
        Announcement a = new Announcement();
        a.setId(UUID.randomUUID().toString());
        a.setTitle(req.title().trim());
        a.setBody(req.body().trim());
        a.setAudience(audience);
        a.setCreatedBy(admin.userId());
        a = announcementRepo.save(a);

        // Mirror announcement into notification inbox
        Notification n = new Notification();
        n.setId(UUID.randomUUID().toString());
        n.setTargetType("ALL".equals(audience) ? TargetType.ALL : TargetType.ROLE);
        n.setTargetValue("ALL".equals(audience) ? null : audience);
        n.setNotificationType("ANNOUNCEMENT");
        n.setTitle(a.getTitle());
        n.setMessage(a.getBody());
        n = notifRepo.save(n);
        outboxService.enqueue(
            KafkaTopics.NOTIFICATION_CREATED, n.getId(), "Notification", n.getId(),
            NotificationCreatedEvent.EVENT_TYPE, NotificationCreatedEvent.VERSION, MDC.get("correlationId"),
            new NotificationCreatedEvent(n.getId(), n.getTargetType().name(), n.getTargetValue(), n.getNotificationType(), n.getTitle())
        );

        return toAnnouncementDto(a);
    }

    @Transactional
    public void deleteAnnouncement(String id) {
        Announcement a = announcementRepo.findById(id)
            .orElseThrow(() -> new NotificationApiException(HttpStatus.NOT_FOUND, "Not Found", "Announcement not found: " + id));
        announcementRepo.delete(a);
    }

    private AnnouncementDto toAnnouncementDto(Announcement a) {
        return new AnnouncementDto(a.getId(), a.getTitle(), a.getBody(), a.getAudience(), a.getCreatedBy(), a.getCreatedAt());
    }
}
