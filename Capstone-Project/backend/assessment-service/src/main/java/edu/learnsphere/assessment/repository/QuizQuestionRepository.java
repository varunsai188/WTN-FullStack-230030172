package edu.learnsphere.assessment.repository;

import edu.learnsphere.assessment.entity.QuizQuestion;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface QuizQuestionRepository extends JpaRepository<QuizQuestion, String> {
    List<QuizQuestion> findByQuizIdOrderBySortOrderAsc(String quizId);
    void deleteByQuizId(String quizId);
}
