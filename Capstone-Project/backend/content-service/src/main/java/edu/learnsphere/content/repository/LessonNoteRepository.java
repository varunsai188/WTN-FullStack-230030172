package edu.learnsphere.content.repository;

import edu.learnsphere.content.entity.LessonNote;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface LessonNoteRepository extends JpaRepository<LessonNote, String> {
    Optional<LessonNote> findByUserIdAndLessonId(String userId, String lessonId);
}
