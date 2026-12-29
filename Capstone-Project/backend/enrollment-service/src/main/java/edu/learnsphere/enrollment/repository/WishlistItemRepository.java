package edu.learnsphere.enrollment.repository;

import edu.learnsphere.enrollment.entity.WishlistItem;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface WishlistItemRepository extends JpaRepository<WishlistItem, String> {
    List<WishlistItem> findByStudentIdOrderByCreatedAtDesc(String studentId);
    Optional<WishlistItem> findByStudentIdAndCourseId(String studentId, String courseId);
    boolean existsByStudentIdAndCourseId(String studentId, String courseId);
}
