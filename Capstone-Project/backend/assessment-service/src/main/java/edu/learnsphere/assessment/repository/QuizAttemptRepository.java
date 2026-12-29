package edu.learnsphere.assessment.repository;

import edu.learnsphere.assessment.entity.QuizAttempt;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface QuizAttemptRepository extends JpaRepository<QuizAttempt, String> {
    List<QuizAttempt> findByQuizIdAndStudentIdOrderByAttemptNumberAsc(String quizId, String studentId);
    List<QuizAttempt> findByCourseIdAndStudentId(String courseId, String studentId);
    List<QuizAttempt> findByCourseId(String courseId);
    int countByQuizIdAndStudentId(String quizId, String studentId);
}
