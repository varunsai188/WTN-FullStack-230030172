package edu.learnsphere.notification.entity;

import jakarta.persistence.*;
import java.io.Serializable;
import java.time.Instant;
import java.util.Objects;

@Entity
@Table(name = "notification_reads")
@IdClass(NotificationRead.PK.class)
public class NotificationRead {

    public static class PK implements Serializable {
        private String notificationId;
        private String userId;

        public PK() {}
        public PK(String notificationId, String userId) {
            this.notificationId = notificationId;
            this.userId = userId;
        }
        @Override public boolean equals(Object o) {
            if (this == o) return true;
            if (!(o instanceof PK pk)) return false;
            return Objects.equals(notificationId, pk.notificationId) && Objects.equals(userId, pk.userId);
        }
        @Override public int hashCode() { return Objects.hash(notificationId, userId); }
    }

    @Id @Column(name = "notification_id", length = 36)
    private String notificationId;

    @Id @Column(name = "user_id", length = 36)
    private String userId;

    @Column(name = "read_at", nullable = false, updatable = false)
    private Instant readAt;

    @PrePersist
    void onCreate() { if (readAt == null) readAt = Instant.now(); }

    public String getNotificationId() { return notificationId; }
    public void setNotificationId(String notificationId) { this.notificationId = notificationId; }
    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }
    public Instant getReadAt() { return readAt; }
    public void setReadAt(Instant readAt) { this.readAt = readAt; }
}
