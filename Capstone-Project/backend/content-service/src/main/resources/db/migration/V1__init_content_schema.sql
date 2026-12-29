CREATE TABLE IF NOT EXISTS course_sections (
    id VARCHAR(36) NOT NULL,
    course_id VARCHAR(36) NOT NULL,
    title VARCHAR(180) NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_course_sections PRIMARY KEY (id)
);

CREATE INDEX idx_sections_course_order ON course_sections (course_id, sort_order);

CREATE TABLE IF NOT EXISTS lessons (
    id VARCHAR(36) NOT NULL,
    section_id VARCHAR(36) NOT NULL,
    course_id VARCHAR(36) NOT NULL,
    title VARCHAR(180) NOT NULL,
    lesson_type VARCHAR(20) NOT NULL,
    duration_minutes INT NOT NULL DEFAULT 0,
    video_url VARCHAR(500) NULL,
    article_content TEXT NULL,
    free_preview BOOLEAN NOT NULL DEFAULT FALSE,
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_lessons PRIMARY KEY (id),
    CONSTRAINT fk_lessons_section FOREIGN KEY (section_id) REFERENCES course_sections (id) ON DELETE CASCADE
);

CREATE INDEX idx_lessons_course ON lessons (course_id);
CREATE INDEX idx_lessons_section_order ON lessons (section_id, sort_order);

CREATE TABLE IF NOT EXISTS lesson_resources (
    id VARCHAR(36) NOT NULL,
    lesson_id VARCHAR(36) NOT NULL,
    name VARCHAR(180) NOT NULL,
    resource_type VARCHAR(40) NOT NULL,
    url VARCHAR(500) NOT NULL,
    storage_key VARCHAR(500) NULL,
    size_bytes BIGINT NULL,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_lesson_resources PRIMARY KEY (id),
    CONSTRAINT fk_resources_lesson FOREIGN KEY (lesson_id) REFERENCES lessons (id) ON DELETE CASCADE
);

CREATE INDEX idx_resources_lesson ON lesson_resources (lesson_id);

CREATE TABLE IF NOT EXISTS lesson_notes (
    id VARCHAR(36) NOT NULL,
    user_id VARCHAR(36) NOT NULL,
    lesson_id VARCHAR(36) NOT NULL,
    content TEXT NOT NULL,
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_lesson_notes PRIMARY KEY (id),
    CONSTRAINT uq_lesson_notes_user_lesson UNIQUE (user_id, lesson_id),
    CONSTRAINT fk_notes_lesson FOREIGN KEY (lesson_id) REFERENCES lessons (id) ON DELETE CASCADE
);
