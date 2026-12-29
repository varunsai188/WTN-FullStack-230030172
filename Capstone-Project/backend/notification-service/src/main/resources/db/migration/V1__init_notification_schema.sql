CREATE TABLE IF NOT EXISTS notifications (
    id VARCHAR(36) NOT NULL,
    target_type VARCHAR(16) NOT NULL,
    target_value VARCHAR(64) NULL,
    notification_type VARCHAR(24) NOT NULL DEFAULT 'INFO',
    title VARCHAR(180) NOT NULL,
    message TEXT NOT NULL,
    link_url VARCHAR(300) NULL,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_notifications PRIMARY KEY (id)
);

CREATE INDEX idx_notifications_target ON notifications (target_type, target_value);

CREATE TABLE IF NOT EXISTS notification_reads (
    notification_id VARCHAR(36) NOT NULL,
    user_id VARCHAR(36) NOT NULL,
    read_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_notification_reads PRIMARY KEY (notification_id, user_id),
    CONSTRAINT fk_notif_read_notif FOREIGN KEY (notification_id) REFERENCES notifications (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS announcements (
    id VARCHAR(36) NOT NULL,
    title VARCHAR(180) NOT NULL,
    body TEXT NOT NULL,
    audience VARCHAR(20) NOT NULL DEFAULT 'ALL',
    created_by VARCHAR(36) NOT NULL,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_announcements PRIMARY KEY (id)
);
