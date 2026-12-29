package edu.learnsphere.notification.repository;

import edu.learnsphere.notification.entity.NotificationRead;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface NotificationReadRepository extends JpaRepository<NotificationRead, NotificationRead.PK> {
    List<NotificationRead> findByUserId(String userId);
}
