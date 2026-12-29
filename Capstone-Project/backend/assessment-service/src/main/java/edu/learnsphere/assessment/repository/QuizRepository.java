package edu.learnsphere.assessment.repository;

import edu.learnsphere.assessment.entity.Quiz;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface QuizRepository extends JpaRepository<Quiz, String> {
    List<Quiz> findByCourseIdOrderByCreatedAtAsc(String courseId);
}
