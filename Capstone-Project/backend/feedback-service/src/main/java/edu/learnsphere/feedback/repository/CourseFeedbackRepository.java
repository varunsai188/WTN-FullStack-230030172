package edu.learnsphere.feedback.repository;

import edu.learnsphere.feedback.entity.CourseFeedback;
import edu.learnsphere.feedback.entity.FeedbackStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface CourseFeedbackRepository extends JpaRepository<CourseFeedback, String> {
    boolean existsByCourseIdAndStudentId(String courseId, String studentId);
    List<CourseFeedback> findByCourseIdAndStatusOrderByCreatedAtDesc(String courseId, FeedbackStatus status);
    List<CourseFeedback> findByInstructorIdOrderByCreatedAtDesc(String instructorId);
    List<CourseFeedback> findAllByOrderByCreatedAtDesc();
}
