CREATE TABLE IF NOT EXISTS categories (
    id VARCHAR(36) NOT NULL,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(120) NOT NULL,
    description VARCHAR(255) NULL,
    icon VARCHAR(50) NULL,
    accent_color VARCHAR(16) NULL,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_categories PRIMARY KEY (id),
    CONSTRAINT uq_categories_name UNIQUE (name),
    CONSTRAINT uq_categories_slug UNIQUE (slug)
);

CREATE TABLE IF NOT EXISTS courses (
    id VARCHAR(36) NOT NULL,
    title VARCHAR(180) NOT NULL,
    subtitle VARCHAR(280) NOT NULL,
    description TEXT NOT NULL,
    category_id VARCHAR(36) NOT NULL,
    category_name VARCHAR(100) NOT NULL,
    instructor_id VARCHAR(36) NOT NULL,
    instructor_name VARCHAR(120) NOT NULL,
    level VARCHAR(20) NOT NULL,
    price DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    duration_hours INT NOT NULL,
    thumbnail_url VARCHAR(500) NULL,
    thumbnail_storage_key VARCHAR(500) NULL,
    rating DECIMAL(3, 2) NOT NULL DEFAULT 0.00,
    review_count INT NOT NULL DEFAULT 0,
    enrolled_count INT NOT NULL DEFAULT 0,
    completion_rate DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    status VARCHAR(25) NOT NULL DEFAULT 'DRAFT',
    featured BOOLEAN NOT NULL DEFAULT FALSE,
    rejection_reason TEXT NULL,
    language VARCHAR(40) NOT NULL DEFAULT 'English',
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_courses PRIMARY KEY (id),
    CONSTRAINT fk_courses_category FOREIGN KEY (category_id) REFERENCES categories (id)
);

CREATE INDEX idx_courses_status_featured ON courses (status, featured);
CREATE INDEX idx_courses_cat_level ON courses (category_id, level);
CREATE INDEX idx_courses_instructor ON courses (instructor_id);

CREATE TABLE IF NOT EXISTS course_outcomes (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    course_id VARCHAR(36) NOT NULL,
    text VARCHAR(255) NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    CONSTRAINT fk_course_outcomes_course FOREIGN KEY (course_id) REFERENCES courses (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS course_skills (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    course_id VARCHAR(36) NOT NULL,
    skill VARCHAR(60) NOT NULL,
    CONSTRAINT uq_course_skills UNIQUE (course_id, skill),
    CONSTRAINT fk_course_skills_course FOREIGN KEY (course_id) REFERENCES courses (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS course_requirements (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    course_id VARCHAR(36) NOT NULL,
    text VARCHAR(255) NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    CONSTRAINT fk_course_requirements_course FOREIGN KEY (course_id) REFERENCES courses (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS course_approval_history (
    id VARCHAR(36) NOT NULL,
    course_id VARCHAR(36) NOT NULL,
    actor_id VARCHAR(36) NOT NULL,
    decision VARCHAR(25) NOT NULL,
    reason TEXT NULL,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_course_approval_history PRIMARY KEY (id),
    CONSTRAINT fk_approval_course FOREIGN KEY (course_id) REFERENCES courses (id) ON DELETE CASCADE
);
