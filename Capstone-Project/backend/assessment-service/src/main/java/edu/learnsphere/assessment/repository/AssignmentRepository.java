package edu.learnsphere.assessment.repository;

import edu.learnsphere.assessment.entity.Assignment;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface AssignmentRepository extends JpaRepository<Assignment, String> {
    List<Assignment> findByCourseIdOrderByCreatedAtAsc(String courseId);
}
