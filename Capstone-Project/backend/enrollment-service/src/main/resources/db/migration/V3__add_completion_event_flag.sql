ALTER TABLE enrollments
    ADD COLUMN completion_event_emitted BOOLEAN NOT NULL DEFAULT FALSE;
