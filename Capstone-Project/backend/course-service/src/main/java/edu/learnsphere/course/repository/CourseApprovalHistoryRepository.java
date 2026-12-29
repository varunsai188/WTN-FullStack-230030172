package edu.learnsphere.course.repository;

import edu.learnsphere.course.entity.CourseApprovalHistory;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CourseApprovalHistoryRepository extends JpaRepository<CourseApprovalHistory, String> {
    List<CourseApprovalHistory> findByCourseIdOrderByCreatedAtDesc(String courseId);
}
