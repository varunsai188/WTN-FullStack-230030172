package edu.learnsphere.enrollment.repository;

import edu.learnsphere.enrollment.entity.Enrollment;
import edu.learnsphere.enrollment.entity.EnrollmentStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface EnrollmentRepository extends JpaRepository<Enrollment, String> {
    Optional<Enrollment> findByStudentIdAndCourseId(String studentId, String courseId);
    boolean existsByStudentIdAndCourseId(String studentId, String courseId);
    List<Enrollment> findByStudentIdOrderByEnrolledAtDesc(String studentId);
    List<Enrollment> findByCourseIdOrderByEnrolledAtDesc(String courseId);
    List<Enrollment> findByInstructorId(String instructorId);
    long countByStatus(EnrollmentStatus status);
    Page<Enrollment> findByCourseId(String courseId, Pageable pageable);
}
