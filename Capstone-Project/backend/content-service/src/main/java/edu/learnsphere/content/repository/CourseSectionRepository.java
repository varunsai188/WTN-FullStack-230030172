package edu.learnsphere.content.repository;

import edu.learnsphere.content.entity.CourseSection;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface CourseSectionRepository extends JpaRepository<CourseSection, String> {
    List<CourseSection> findByCourseIdOrderBySortOrderAsc(String courseId);
}
