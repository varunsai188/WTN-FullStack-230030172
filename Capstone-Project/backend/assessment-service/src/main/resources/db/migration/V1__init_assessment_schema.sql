CREATE TABLE IF NOT EXISTS assignments (
    id VARCHAR(36) NOT NULL,
    course_id VARCHAR(36) NOT NULL,
    instructor_id VARCHAR(36) NOT NULL,
    title VARCHAR(180) NOT NULL,
    description TEXT NOT NULL,
    due_date TIMESTAMP(3) NULL,
    max_marks INT NOT NULL DEFAULT 100,
    passing_score INT NOT NULL DEFAULT 50,
    mandatory BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_assignments PRIMARY KEY (id)
);

CREATE INDEX idx_assignments_course ON assignments (course_id);

CREATE TABLE IF NOT EXISTS assignment_submissions (
    id VARCHAR(36) NOT NULL,
    assignment_id VARCHAR(36) NOT NULL,
    course_id VARCHAR(36) NOT NULL,
    student_id VARCHAR(36) NOT NULL,
    student_name VARCHAR(120) NOT NULL,
    content_url VARCHAR(500) NULL,
    content_text TEXT NULL,
    marks DECIMAL(6, 2) NULL,
    feedback TEXT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'SUBMITTED',
    published BOOLEAN NOT NULL DEFAULT FALSE,
    submitted_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    graded_at TIMESTAMP(3) NULL,
    CONSTRAINT pk_assignment_submissions PRIMARY KEY (id),
    CONSTRAINT uq_submission_assignment_student UNIQUE (assignment_id, student_id),
    CONSTRAINT fk_submission_assignment FOREIGN KEY (assignment_id) REFERENCES assignments (id) ON DELETE CASCADE
);

CREATE INDEX idx_submissions_student ON assignment_submissions (student_id);
CREATE INDEX idx_submissions_course ON assignment_submissions (course_id);

CREATE TABLE IF NOT EXISTS quizzes (
    id VARCHAR(36) NOT NULL,
    course_id VARCHAR(36) NOT NULL,
    instructor_id VARCHAR(36) NOT NULL,
    title VARCHAR(180) NOT NULL,
    description TEXT NULL,
    duration_minutes INT NOT NULL DEFAULT 20,
    max_attempts INT NOT NULL DEFAULT 3,
    passing_score DECIMAL(5, 2) NOT NULL DEFAULT 60.00,
    mandatory BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_quizzes PRIMARY KEY (id)
);

CREATE INDEX idx_quizzes_course ON quizzes (course_id);

CREATE TABLE IF NOT EXISTS quiz_questions (
    id VARCHAR(36) NOT NULL,
    quiz_id VARCHAR(36) NOT NULL,
    prompt TEXT NOT NULL,
    options_json TEXT NOT NULL,
    correct_index INT NOT NULL,
    explanation TEXT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    CONSTRAINT pk_quiz_questions PRIMARY KEY (id),
    CONSTRAINT fk_questions_quiz FOREIGN KEY (quiz_id) REFERENCES quizzes (id) ON DELETE CASCADE
);

CREATE INDEX idx_questions_quiz_order ON quiz_questions (quiz_id, sort_order);

CREATE TABLE IF NOT EXISTS quiz_attempts (
    id VARCHAR(36) NOT NULL,
    quiz_id VARCHAR(36) NOT NULL,
    course_id VARCHAR(36) NOT NULL,
    student_id VARCHAR(36) NOT NULL,
    attempt_number INT NOT NULL,
    answers_json TEXT NOT NULL,
    score_percent DECIMAL(5, 2) NOT NULL,
    passed BOOLEAN NOT NULL,
    submitted_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_quiz_attempts PRIMARY KEY (id),
    CONSTRAINT uq_quiz_attempt_unique UNIQUE (quiz_id, student_id, attempt_number),
    CONSTRAINT fk_attempts_quiz FOREIGN KEY (quiz_id) REFERENCES quizzes (id) ON DELETE CASCADE
);

CREATE INDEX idx_attempts_quiz_student ON quiz_attempts (quiz_id, student_id);
