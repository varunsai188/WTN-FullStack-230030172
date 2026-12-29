package edu.learnsphere.content.repository;

import edu.learnsphere.content.entity.LessonResource;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface LessonResourceRepository extends JpaRepository<LessonResource, String> {
    List<LessonResource> findByLessonId(String lessonId);
    List<LessonResource> findByLessonIdIn(List<String> lessonIds);
}
