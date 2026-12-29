package edu.learnsphere.certificate.repository;

import edu.learnsphere.certificate.entity.CertificateAuditLog;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface CertificateAuditLogRepository extends JpaRepository<CertificateAuditLog, String> {
    List<CertificateAuditLog> findByCertificateIdOrderByCreatedAtDesc(String certificateId);
}
