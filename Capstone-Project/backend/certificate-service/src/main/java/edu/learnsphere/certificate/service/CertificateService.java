package edu.learnsphere.certificate.service;

import edu.learnsphere.certificate.client.AssessmentServiceClient;
import edu.learnsphere.certificate.client.AssessmentServiceClient.AssessmentEligibility;
import edu.learnsphere.certificate.client.CourseServiceClient;
import edu.learnsphere.certificate.client.CourseServiceClient.CourseInfo;
import edu.learnsphere.certificate.client.EnrollmentServiceClient;
import edu.learnsphere.certificate.client.EnrollmentServiceClient.EnrollmentStatus;
import edu.learnsphere.certificate.dto.CertificateDtos.*;
import edu.learnsphere.certificate.entity.Certificate;
import edu.learnsphere.certificate.entity.CertificateAuditLog;
import edu.learnsphere.certificate.entity.CertificateStatus;
import edu.learnsphere.certificate.exception.CertificateApiException;
import edu.learnsphere.certificate.kafka.OutboxService;
import edu.learnsphere.certificate.repository.CertificateAuditLogRepository;
import edu.learnsphere.certificate.repository.CertificateRepository;
import edu.learnsphere.events.KafkaTopics;
import edu.learnsphere.events.certificate.CertificateIssuedEvent;
import edu.learnsphere.events.certificate.CertificateRevokedEvent;
import edu.learnsphere.security.AuthPrincipal;
import edu.learnsphere.security.UserRole;
import org.slf4j.MDC;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.security.SecureRandom;
import java.time.Year;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
public class CertificateService {

    private static final String CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private final SecureRandom random = new SecureRandom();

    private final CertificateRepository certRepo;
    private final CertificateAuditLogRepository auditRepo;
    private final EnrollmentServiceClient enrollmentClient;
    private final AssessmentServiceClient assessmentClient;
    private final CourseServiceClient courseClient;
    private final OutboxService outboxService;

    public CertificateService(
        CertificateRepository certRepo,
        CertificateAuditLogRepository auditRepo,
        EnrollmentServiceClient enrollmentClient,
        AssessmentServiceClient assessmentClient,
        CourseServiceClient courseClient,
        OutboxService outboxService
    ) {
        this.certRepo = certRepo;
        this.auditRepo = auditRepo;
        this.enrollmentClient = enrollmentClient;
        this.assessmentClient = assessmentClient;
        this.courseClient = courseClient;
        this.outboxService = outboxService;
    }

    @Transactional
    public CertificateDto issue(IssueCertificateRequest req, AuthPrincipal student, String bearerToken) {
        if (student.role() != UserRole.STUDENT) {
            throw new CertificateApiException(HttpStatus.FORBIDDEN, "Forbidden", "Only students can request certificates.");
        }

        Optional<Certificate> existing = certRepo.findByStudentIdAndCourseId(student.userId(), req.courseId());
        if (existing.isPresent()) {
            Certificate c = existing.get();
            if (c.getStatus() == CertificateStatus.REVOKED) {
                throw new CertificateApiException(HttpStatus.CONFLICT, "Certificate Revoked",
                    "Your certificate for this course has been revoked by an administrator.");
            }
            return toDto(c);
        }

        EnrollmentStatus enr = enrollmentClient.getStatus(req.courseId(), bearerToken)
            .orElseThrow(() -> new CertificateApiException(HttpStatus.BAD_GATEWAY, "Enrollment Unavailable",
                "Could not verify course enrollment progress."));
        if (!enr.enrolled()) {
            throw new CertificateApiException(HttpStatus.FORBIDDEN, "Not Enrolled", "You are not enrolled in this course.");
        }
        if (enr.progressPercent() == null || enr.progressPercent().compareTo(new BigDecimal("100.00")) < 0) {
            throw new CertificateApiException(HttpStatus.BAD_REQUEST, "Course Incomplete",
                "100% of course lessons must be completed before issuing a certificate. Current progress: "
                    + (enr.progressPercent() != null ? enr.progressPercent() : "0") + "%.");
        }

        AssessmentEligibility elig = assessmentClient.checkEligibility(req.courseId(), bearerToken)
            .orElseThrow(() -> new CertificateApiException(HttpStatus.BAD_GATEWAY, "Assessments Unavailable",
                "Could not verify mandatory assessment results."));
        if (!elig.eligible()) {
            String missing = elig.missingItems() == null ? "" : String.join(", ", elig.missingItems());
            throw new CertificateApiException(HttpStatus.BAD_REQUEST, "Assessments Incomplete",
                "All mandatory assessments must be passed before issuing a certificate. Missing: " + missing);
        }

        Optional<CourseInfo> courseInfo = courseClient.getCourse(req.courseId(), bearerToken);
        String courseTitle = courseInfo.map(CourseInfo::title)
            .orElse(enr.courseTitle() != null ? enr.courseTitle() : req.courseId());
        String instructorName = courseInfo.map(CourseInfo::instructorName).orElse("LearnSphere Instructor");

        Certificate c = new Certificate();
        c.setId(UUID.randomUUID().toString());
        c.setCertificateCode(generateUniqueCode());
        c.setStudentId(student.userId());
        c.setStudentName(req.studentName() != null && !req.studentName().isBlank() ? req.studentName().trim() : student.email());
        c.setCourseId(req.courseId());
        c.setCourseTitle(courseTitle);
        c.setInstructorName(instructorName);
        c.setFinalGrade(elig.finalGrade() != null ? elig.finalGrade() : new BigDecimal("100.00"));
        c.setStatus(CertificateStatus.VALID);
        c = certRepo.save(c);

        writeAudit(c.getId(), student.userId(), "ISSUED", "Eligibility verified (100% lessons + mandatory assessments)");
        enqueueCertificateIssued(c, MDC.get("correlationId"));
        return toDto(c);
    }

    /**
     * Authoritative event-driven eligibility recheck. Never bypasses the Stage 2 rules:
     * requires BOTH 100% lesson completion AND all mandatory assessments passed.
     * Fails closed if authoritative services are unavailable or return ineligible.
     */
    @Transactional
    public Optional<CertificateDto> recheckAndIssueIfEligible(String studentId, String courseId, String traceId) {
        Optional<Certificate> existing = certRepo.findByStudentIdAndCourseId(studentId, courseId);
        if (existing.isPresent()) {
            return Optional.empty();
        }

        Optional<EnrollmentStatus> enrOpt = enrollmentClient.getStatusForStudent(studentId, courseId);
        if (enrOpt.isEmpty() || !enrOpt.get().enrolled()
            || enrOpt.get().progressPercent() == null
            || enrOpt.get().progressPercent().compareTo(new BigDecimal("100.00")) < 0) {
            return Optional.empty();
        }
        EnrollmentStatus enr = enrOpt.get();

        Optional<AssessmentEligibility> eligOpt = assessmentClient.checkEligibilityForStudent(studentId, courseId);
        if (eligOpt.isEmpty() || !eligOpt.get().eligible()) {
            return Optional.empty();
        }
        AssessmentEligibility elig = eligOpt.get();

        Optional<CourseInfo> courseInfo = courseClient.getCourse(courseId, null);
        String courseTitle = courseInfo.map(CourseInfo::title)
            .orElse(enr.courseTitle() != null ? enr.courseTitle() : courseId);
        String instructorName = courseInfo.map(CourseInfo::instructorName).orElse("LearnSphere Instructor");

        Certificate c = new Certificate();
        c.setId(UUID.randomUUID().toString());
        c.setCertificateCode(generateUniqueCode());
        c.setStudentId(studentId);
        c.setStudentName(studentId);
        c.setCourseId(courseId);
        c.setCourseTitle(courseTitle);
        c.setInstructorName(instructorName);
        c.setFinalGrade(elig.finalGrade() != null ? elig.finalGrade() : new BigDecimal("100.00"));
        c.setStatus(CertificateStatus.VALID);
        try {
            c = certRepo.saveAndFlush(c);
        } catch (DataIntegrityViolationException ex) {
            return Optional.empty();
        }

        writeAudit(c.getId(), studentId, "ISSUED", "Authoritative event-triggered eligibility verified (100% lessons + mandatory assessments)");
        enqueueCertificateIssued(c, traceId);
        return Optional.of(toDto(c));
    }

    @Transactional(readOnly = true)
    public List<CertificateDto> listMine(AuthPrincipal student) {
        return certRepo.findByStudentIdOrderByIssuedAtDesc(student.userId()).stream().map(this::toDto).toList();
    }

    @Transactional(readOnly = true)
    public List<CertificateDto> listAllAdmin() {
        return certRepo.findAll().stream().map(this::toDto).toList();
    }

    @Transactional(readOnly = true)
    public CertificateVerificationDto verifyByCode(String code) {
        Certificate c = certRepo.findByCertificateCode(code.trim().toUpperCase())
            .orElseThrow(() -> new CertificateApiException(HttpStatus.NOT_FOUND, "Certificate Not Found",
                "No certificate found for code: " + code));
        return new CertificateVerificationDto(
            c.getStatus() == CertificateStatus.VALID,
            c.getCertificateCode(), c.getStudentName(), c.getCourseTitle(),
            c.getInstructorName(), c.getFinalGrade(), c.getStatus(), c.getIssuedAt()
        );
    }

    @Transactional
    public CertificateDto updateStatus(String id, UpdateCertificateStatusRequest req, AuthPrincipal admin) {
        if (admin.role() != UserRole.ADMIN) {
            throw new CertificateApiException(HttpStatus.FORBIDDEN, "Forbidden", "Administrator role is required.");
        }
        Certificate c = certRepo.findById(id)
            .orElseThrow(() -> new CertificateApiException(HttpStatus.NOT_FOUND, "Certificate Not Found", "No certificate found: " + id));
        c.setStatus(req.status());
        c = certRepo.save(c);
        writeAudit(c.getId(), admin.userId(), req.status() == CertificateStatus.REVOKED ? "REVOKED" : "RESTORED", req.reason());
        if (req.status() == CertificateStatus.REVOKED) {
            outboxService.enqueue(
                KafkaTopics.CERTIFICATE_REVOKED, c.getCourseId(), "Certificate", c.getId(),
                CertificateRevokedEvent.EVENT_TYPE, CertificateRevokedEvent.VERSION, MDC.get("correlationId"),
                new CertificateRevokedEvent(c.getId(), c.getCertificateCode(), c.getStudentId(),
                    c.getCourseId(), c.getCourseTitle(), admin.userId(), req.reason())
            );
        }
        return toDto(c);
    }

    private void enqueueCertificateIssued(Certificate c, String traceId) {
        outboxService.enqueue(
            KafkaTopics.CERTIFICATE_ISSUED, c.getCourseId(), "Certificate", c.getId(),
            CertificateIssuedEvent.EVENT_TYPE, CertificateIssuedEvent.VERSION, traceId,
            new CertificateIssuedEvent(c.getId(), c.getCertificateCode(), c.getStudentId(),
                c.getStudentName(), c.getCourseId(), c.getCourseTitle(), c.getFinalGrade())
        );
    }

    private void writeAudit(String certId, String actorId, String action, String reason) {
        CertificateAuditLog log = new CertificateAuditLog();
        log.setId(UUID.randomUUID().toString());
        log.setCertificateId(certId);
        log.setActorId(actorId);
        log.setAction(action);
        log.setReason(reason);
        auditRepo.save(log);
    }

    private String generateUniqueCode() {
        String code;
        do {
            StringBuilder sb = new StringBuilder("LS-").append(Year.now().getValue()).append('-');
            for (int i = 0; i < 6; i++) {
                sb.append(CODE_CHARS.charAt(random.nextInt(CODE_CHARS.length())));
            }
            code = sb.toString();
        } while (certRepo.existsByCertificateCode(code));
        return code;
    }

    private CertificateDto toDto(Certificate c) {
        return new CertificateDto(c.getId(), c.getCertificateCode(), c.getStudentId(), c.getStudentName(),
            c.getCourseId(), c.getCourseTitle(), c.getInstructorName(), c.getFinalGrade(), c.getStatus(),
            c.getIssuedAt(), c.getUpdatedAt());
    }
}
