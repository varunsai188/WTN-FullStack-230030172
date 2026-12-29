package edu.learnsphere.certificate.repository;

import edu.learnsphere.certificate.entity.Certificate;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface CertificateRepository extends JpaRepository<Certificate, String> {
    Optional<Certificate> findByCertificateCode(String code);
    Optional<Certificate> findByStudentIdAndCourseId(String studentId, String courseId);
    List<Certificate> findByStudentIdOrderByIssuedAtDesc(String studentId);
    boolean existsByCertificateCode(String code);
}
