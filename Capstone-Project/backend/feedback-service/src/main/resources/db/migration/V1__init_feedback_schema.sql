CREATE TABLE IF NOT EXISTS course_feedback (
    id VARCHAR(36) NOT NULL,
    course_id VARCHAR(36) NOT NULL,
    instructor_id VARCHAR(36) NOT NULL,
    student_id VARCHAR(36) NOT NULL,
    student_name VARCHAR(120) NOT NULL,
    rating INT NOT NULL,
    comment TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'VISIBLE',
    instructor_reply TEXT NULL,
    replied_at TIMESTAMP(3) NULL,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_course_feedback PRIMARY KEY (id),
    CONSTRAINT uq_feedback_course_student UNIQUE (course_id, student_id),
    CONSTRAINT chk_feedback_rating CHECK (rating >= 1 AND rating <= 5)
);

CREATE INDEX idx_feedback_course_status ON course_feedback (course_id, status);
CREATE INDEX idx_feedback_instructor ON course_feedback (instructor_id);

CREATE TABLE IF NOT EXISTS testimonials (
    id VARCHAR(36) NOT NULL,
    author_name VARCHAR(120) NOT NULL,
    author_role VARCHAR(120) NOT NULL,
    quote TEXT NOT NULL,
    rating INT NOT NULL DEFAULT 5,
    avatar_initials VARCHAR(4) NULL,
    featured BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_testimonials PRIMARY KEY (id)
);
