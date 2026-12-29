package edu.learnsphere.feedback.repository;

import edu.learnsphere.feedback.entity.Testimonial;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface TestimonialRepository extends JpaRepository<Testimonial, String> {
    List<Testimonial> findByFeaturedTrueOrderByCreatedAtDesc();
}
