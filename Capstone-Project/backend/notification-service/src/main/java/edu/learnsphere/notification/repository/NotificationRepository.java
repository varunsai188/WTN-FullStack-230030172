package edu.learnsphere.notification.repository;

import edu.learnsphere.notification.entity.Notification;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;

public interface NotificationRepository extends JpaRepository<Notification, String> {
    @Query("SELECT n FROM Notification n WHERE n.targetType = edu.learnsphere.notification.entity.TargetType.ALL " +
           "OR (n.targetType = edu.learnsphere.notification.entity.TargetType.USER AND n.targetValue = :userId) " +
           "OR (n.targetType = edu.learnsphere.notification.entity.TargetType.ROLE AND n.targetValue = :role) " +
           "ORDER BY n.createdAt DESC")
    List<Notification> findVisibleForUser(@Param("userId") String userId, @Param("role") String role);
}
