package edu.learnsphere.enrollment.repository;

import edu.learnsphere.enrollment.entity.CompletedLesson;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CompletedLessonRepository extends JpaRepository<CompletedLesson, String> {
    Optional<CompletedLesson> findByEnrollmentIdAndLessonId(String enrollmentId, String lessonId);
    List<CompletedLesson> findByEnrollmentId(String enrollmentId);
    long countByEnrollmentId(String enrollmentId);
}
