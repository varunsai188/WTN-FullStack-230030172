package edu.learnsphere.certificate.dto;

import edu.learnsphere.certificate.entity.CertificateStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;

public class CertificateDtos {

    public record IssueCertificateRequest(
        @NotBlank String courseId,
        @Size(max = 120) String studentName
    ) {}

    public record UpdateCertificateStatusRequest(
        @NotNull CertificateStatus status,
        @Size(max = 500) String reason
    ) {}

    public record CertificateDto(
        String id, String certificateCode, String studentId, String studentName,
        String courseId, String courseTitle, String instructorName,
        BigDecimal finalGrade, CertificateStatus status, Instant issuedAt, Instant updatedAt
    ) {}

    public record CertificateVerificationDto(
        boolean valid, String certificateCode, String studentName,
        String courseTitle, String instructorName, BigDecimal finalGrade,
        CertificateStatus status, Instant issuedAt
    ) {}
}
