ALTER TABLE assignment_submissions
    ADD COLUMN graded_event_emitted BOOLEAN NOT NULL DEFAULT FALSE;
