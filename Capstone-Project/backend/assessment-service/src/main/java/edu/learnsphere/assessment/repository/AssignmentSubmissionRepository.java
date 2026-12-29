package edu.learnsphere.assessment.repository;

import edu.learnsphere.assessment.entity.AssignmentSubmission;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface AssignmentSubmissionRepository extends JpaRepository<AssignmentSubmission, String> {
    Optional<AssignmentSubmission> findByAssignmentIdAndStudentId(String assignmentId, String studentId);
    List<AssignmentSubmission> findByAssignmentIdOrderBySubmittedAtDesc(String assignmentId);
    List<AssignmentSubmission> findByStudentIdOrderBySubmittedAtDesc(String studentId);
    List<AssignmentSubmission> findByCourseIdAndStudentId(String courseId, String studentId);
    List<AssignmentSubmission> findByCourseId(String courseId);
}
