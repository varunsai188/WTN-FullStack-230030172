package edu.learnsphere.notification.service;

import edu.learnsphere.notification.dto.NotificationDtos.CreateNotificationRequest;
import edu.learnsphere.notification.entity.TargetType;
import edu.learnsphere.notification.exception.NotificationApiException;
import edu.learnsphere.notification.kafka.OutboxService;
import edu.learnsphere.notification.repository.AnnouncementRepository;
import edu.learnsphere.notification.repository.NotificationReadRepository;
import edu.learnsphere.notification.repository.NotificationRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import static org.junit.jupiter.api.Assertions.*;

@ExtendWith(MockitoExtension.class)
class NotificationServiceTest {

    @Mock private NotificationRepository notifRepo;
    @Mock private NotificationReadRepository readRepo;
    @Mock private AnnouncementRepository announcementRepo;
    @Mock private OutboxService outboxService;

    private NotificationService service;

    @BeforeEach
    void setUp() {
        service = new NotificationService(notifRepo, readRepo, announcementRepo, outboxService);
    }

    @Test
    void targetedNotificationRequiresTargetValue() {
        var req = new CreateNotificationRequest(TargetType.USER, "", "INFO", "Hello", "World", null);
        NotificationApiException ex = assertThrows(NotificationApiException.class, () -> service.createNotification(req));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
    }
}
