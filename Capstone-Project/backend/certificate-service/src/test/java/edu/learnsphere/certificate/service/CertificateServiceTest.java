package edu.learnsphere.certificate.service;

import edu.learnsphere.certificate.client.AssessmentServiceClient;
import edu.learnsphere.certificate.client.AssessmentServiceClient.AssessmentEligibility;
import edu.learnsphere.certificate.client.CourseServiceClient;
import edu.learnsphere.certificate.client.EnrollmentServiceClient;
import edu.learnsphere.certificate.client.EnrollmentServiceClient.EnrollmentStatus;
import edu.learnsphere.certificate.dto.CertificateDtos.IssueCertificateRequest;
import edu.learnsphere.certificate.exception.CertificateApiException;
import edu.learnsphere.certificate.kafka.OutboxService;
import edu.learnsphere.certificate.repository.CertificateAuditLogRepository;
import edu.learnsphere.certificate.repository.CertificateRepository;
import edu.learnsphere.security.AuthPrincipal;
import edu.learnsphere.security.UserRole;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CertificateServiceTest {

    @Mock private CertificateRepository certRepo;
    @Mock private CertificateAuditLogRepository auditRepo;
    @Mock private EnrollmentServiceClient enrollmentClient;
    @Mock private AssessmentServiceClient assessmentClient;
    @Mock private CourseServiceClient courseClient;
    @Mock private OutboxService outboxService;

    private CertificateService service;
    private final AuthPrincipal student = new AuthPrincipal("stu-1", "s@ls.edu", UserRole.STUDENT);

    @BeforeEach
    void setUp() {
        service = new CertificateService(certRepo, auditRepo, enrollmentClient, assessmentClient, courseClient, outboxService);
    }

    @Test
    void rejectsWhenLessonsBelowHundredPercent() {
        when(certRepo.findByStudentIdAndCourseId("stu-1", "c1")).thenReturn(Optional.empty());
        when(enrollmentClient.getStatus("c1", "Bearer t"))
            .thenReturn(Optional.of(new EnrollmentStatus(true, "e1", "ACTIVE", new BigDecimal("85.00"), "Java", "ins-1")));

        CertificateApiException ex = assertThrows(CertificateApiException.class,
            () -> service.issue(new IssueCertificateRequest("c1", "Aarav"), student, "Bearer t"));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
        assertTrue(ex.getMessage().contains("100%"));
    }

    @Test
    void rejectsWhenMandatoryAssessmentsNotPassed() {
        when(certRepo.findByStudentIdAndCourseId("stu-1", "c1")).thenReturn(Optional.empty());
        when(enrollmentClient.getStatus("c1", "Bearer t"))
            .thenReturn(Optional.of(new EnrollmentStatus(true, "e1", "COMPLETED", new BigDecimal("100.00"), "Java", "ins-1")));
        when(assessmentClient.checkEligibility("c1", "Bearer t"))
            .thenReturn(Optional.of(new AssessmentEligibility("c1", false, BigDecimal.ZERO, List.of("Quiz: Final"))));

        CertificateApiException ex = assertThrows(CertificateApiException.class,
            () -> service.issue(new IssueCertificateRequest("c1", "Aarav"), student, "Bearer t"));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
        assertTrue(ex.getMessage().contains("Quiz: Final"));
    }
}
