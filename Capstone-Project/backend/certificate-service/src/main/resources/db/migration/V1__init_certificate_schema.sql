CREATE TABLE IF NOT EXISTS certificates (
    id VARCHAR(36) NOT NULL,
    certificate_code VARCHAR(32) NOT NULL,
    student_id VARCHAR(36) NOT NULL,
    student_name VARCHAR(120) NOT NULL,
    course_id VARCHAR(36) NOT NULL,
    course_title VARCHAR(180) NOT NULL,
    instructor_name VARCHAR(120) NOT NULL,
    final_grade DECIMAL(5, 2) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'VALID',
    issued_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_certificates PRIMARY KEY (id),
    CONSTRAINT uq_certificates_code UNIQUE (certificate_code),
    CONSTRAINT uq_certificates_student_course UNIQUE (student_id, course_id)
);

CREATE INDEX idx_certificates_student ON certificates (student_id);
CREATE INDEX idx_certificates_course ON certificates (course_id);

CREATE TABLE IF NOT EXISTS certificate_audit_log (
    id VARCHAR(36) NOT NULL,
    certificate_id VARCHAR(36) NOT NULL,
    actor_id VARCHAR(36) NOT NULL,
    action VARCHAR(30) NOT NULL,
    reason VARCHAR(500) NULL,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_certificate_audit_log PRIMARY KEY (id),
    CONSTRAINT fk_cert_audit_cert FOREIGN KEY (certificate_id) REFERENCES certificates (id) ON DELETE CASCADE
);
