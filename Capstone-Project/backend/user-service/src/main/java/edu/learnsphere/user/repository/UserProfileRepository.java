package edu.learnsphere.user.repository;

import edu.learnsphere.security.AccountStatus;
import edu.learnsphere.security.UserRole;
import edu.learnsphere.user.entity.UserProfile;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UserProfileRepository extends JpaRepository<UserProfile, String> {

    @Query("""
        SELECT u FROM UserProfile u
        WHERE (:q IS NULL OR :q = '' OR LOWER(u.name) LIKE LOWER(CONCAT('%', :q, '%')) OR LOWER(u.email) LIKE LOWER(CONCAT('%', :q, '%')))
          AND (:role IS NULL OR u.role = :role)
          AND (:status IS NULL OR u.status = :status)
        """)
    Page<UserProfile> searchUsers(
        @Param("q") String q,
        @Param("role") UserRole role,
        @Param("status") AccountStatus status,
        Pageable pageable
    );
}
