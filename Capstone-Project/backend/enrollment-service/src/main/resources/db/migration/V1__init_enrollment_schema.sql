CREATE TABLE IF NOT EXISTS enrollments (
    id VARCHAR(36) NOT NULL,
    student_id VARCHAR(36) NOT NULL,
    course_id VARCHAR(36) NOT NULL,
    course_title VARCHAR(180) NOT NULL,
    instructor_id VARCHAR(36) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    progress_percent DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    hours_spent DECIMAL(7, 2) NOT NULL DEFAULT 0.00,
    last_lesson_id VARCHAR(36) NULL,
    enrolled_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    completed_at TIMESTAMP(3) NULL,
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_enrollments PRIMARY KEY (id),
    CONSTRAINT uq_enrollments_student_course UNIQUE (student_id, course_id)
);

CREATE INDEX idx_enrollments_student ON enrollments (student_id);
CREATE INDEX idx_enrollments_course ON enrollments (course_id);
CREATE INDEX idx_enrollments_instructor ON enrollments (instructor_id);

CREATE TABLE IF NOT EXISTS completed_lessons (
    id VARCHAR(36) NOT NULL,
    enrollment_id VARCHAR(36) NOT NULL,
    lesson_id VARCHAR(36) NOT NULL,
    completed_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_completed_lessons PRIMARY KEY (id),
    CONSTRAINT uq_completed_lessons_enr_lesson UNIQUE (enrollment_id, lesson_id),
    CONSTRAINT fk_completed_enrollment FOREIGN KEY (enrollment_id) REFERENCES enrollments (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS study_sessions (
    id VARCHAR(36) NOT NULL,
    student_id VARCHAR(36) NOT NULL,
    course_id VARCHAR(36) NOT NULL,
    minutes INT NOT NULL,
    study_date DATE NOT NULL,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_study_sessions PRIMARY KEY (id)
);

CREATE INDEX idx_study_sessions_student_date ON study_sessions (student_id, study_date);

CREATE TABLE IF NOT EXISTS wishlist_items (
    id VARCHAR(36) NOT NULL,
    student_id VARCHAR(36) NOT NULL,
    course_id VARCHAR(36) NOT NULL,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_wishlist_items PRIMARY KEY (id),
    CONSTRAINT uq_wishlist_student_course UNIQUE (student_id, course_id)
);
