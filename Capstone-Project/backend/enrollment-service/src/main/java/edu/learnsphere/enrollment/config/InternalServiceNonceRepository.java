package edu.learnsphere.enrollment.config;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.Instant;

public interface InternalServiceNonceRepository extends JpaRepository<InternalServiceNonce, InternalServiceNonce.PK> {
    @Modifying
    @Query("DELETE FROM InternalServiceNonce n WHERE n.expiresAt < :now")
    int deleteExpired(@Param("now") Instant now);

    @Modifying(flushAutomatically = true)
    @Query(value = "INSERT INTO internal_service_nonces (service_name, nonce, expires_at, created_at) VALUES (:serviceName, :nonce, :expiresAt, :createdAt)", nativeQuery = true)
    int insertNonce(
        @Param("serviceName") String serviceName,
        @Param("nonce") String nonce,
        @Param("expiresAt") Instant expiresAt,
        @Param("createdAt") Instant createdAt
    );
}
