package edu.learnsphere.course.repository;

import edu.learnsphere.course.entity.Course;
import edu.learnsphere.course.entity.CourseLevel;
import edu.learnsphere.course.entity.CourseStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;

public interface CourseRepository extends JpaRepository<Course, String> {

    long countByCategoryId(String categoryId);

    Page<Course> findByInstructorId(String instructorId, Pageable pageable);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE Course c SET c.enrolledCount = c.enrolledCount + 1 WHERE c.id = :courseId")
    int incrementEnrolledCount(@Param("courseId") String courseId);

    @Query("""
        SELECT c FROM Course c
        WHERE (:status IS NULL OR c.status = :status)
          AND (:categoryId IS NULL OR :categoryId = '' OR c.categoryId = :categoryId)
          AND (:level IS NULL OR c.level = :level)
          AND (:featured IS NULL OR c.featured = :featured)
          AND (:minRating IS NULL OR c.rating >= :minRating)
          AND (:instructorId IS NULL OR :instructorId = '' OR c.instructorId = :instructorId)
          AND (:freeOnly = false OR c.price = 0)
          AND (:paidOnly = false OR c.price > 0)
          AND (:minDuration IS NULL OR c.durationHours >= :minDuration)
          AND (:maxDuration IS NULL OR c.durationHours <= :maxDuration)
          AND (:q IS NULL OR :q = '' OR LOWER(c.title) LIKE LOWER(CONCAT('%', :q, '%'))
               OR LOWER(c.subtitle) LIKE LOWER(CONCAT('%', :q, '%'))
               OR LOWER(c.instructorName) LIKE LOWER(CONCAT('%', :q, '%')))
        """)
    Page<Course> searchCourses(
        @Param("status") CourseStatus status,
        @Param("categoryId") String categoryId,
        @Param("level") CourseLevel level,
        @Param("featured") Boolean featured,
        @Param("minRating") BigDecimal minRating,
        @Param("instructorId") String instructorId,
        @Param("freeOnly") boolean freeOnly,
        @Param("paidOnly") boolean paidOnly,
        @Param("minDuration") Integer minDuration,
        @Param("maxDuration") Integer maxDuration,
        @Param("q") String q,
        Pageable pageable
    );
}
