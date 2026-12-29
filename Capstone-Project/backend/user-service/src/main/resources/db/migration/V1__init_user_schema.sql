CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(36) NOT NULL,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(190) NOT NULL,
    role VARCHAR(20) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    headline VARCHAR(200) NULL,
    bio TEXT NULL,
    avatar_initials VARCHAR(4) NULL,
    avatar_color VARCHAR(16) NULL,
    location VARCHAR(120) NULL,
    verified BOOLEAN NOT NULL DEFAULT FALSE,
    joined_date DATE NOT NULL,
    last_active TIMESTAMP(3) NULL,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_users PRIMARY KEY (id),
    CONSTRAINT uq_users_email UNIQUE (email)
);

CREATE INDEX idx_users_role_status ON users (role, status);
CREATE INDEX idx_users_name ON users (name);

CREATE TABLE IF NOT EXISTS user_preferences (
    user_id VARCHAR(36) NOT NULL,
    email_notifications BOOLEAN NOT NULL DEFAULT TRUE,
    assignment_reminders BOOLEAN NOT NULL DEFAULT TRUE,
    grade_notifications BOOLEAN NOT NULL DEFAULT TRUE,
    announcement_alerts BOOLEAN NOT NULL DEFAULT TRUE,
    weekly_digest BOOLEAN NOT NULL DEFAULT TRUE,
    daily_goal_minutes INT NOT NULL DEFAULT 45,
    CONSTRAINT pk_user_preferences PRIMARY KEY (user_id),
    CONSTRAINT fk_user_preferences_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);
