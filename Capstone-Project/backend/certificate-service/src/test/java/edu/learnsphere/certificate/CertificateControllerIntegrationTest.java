package edu.learnsphere.certificate;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.learnsphere.certificate.client.AssessmentServiceClient;
import edu.learnsphere.certificate.client.AssessmentServiceClient.AssessmentEligibility;
import edu.learnsphere.certificate.client.CourseServiceClient;
import edu.learnsphere.certificate.client.CourseServiceClient.CourseInfo;
import edu.learnsphere.certificate.client.EnrollmentServiceClient;
import edu.learnsphere.certificate.client.EnrollmentServiceClient.EnrollmentStatus;
import edu.learnsphere.certificate.dto.CertificateDtos.IssueCertificateRequest;
import edu.learnsphere.certificate.dto.CertificateDtos.UpdateCertificateStatusRequest;
import edu.learnsphere.certificate.entity.CertificateStatus;
import edu.learnsphere.security.JwtTokenService;
import edu.learnsphere.security.RsaKeyUtils;
import edu.learnsphere.security.UserRole;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.security.KeyPair;
import java.time.Duration;
import java.util.List;
import java.util.Optional;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:cert_it;DB_CLOSE_DELAY=-1;MODE=MySQL",
    "spring.datasource.driver-class-name=org.h2.Driver",
    "spring.datasource.username=sa",
    "spring.datasource.password=",
    "spring.jpa.hibernate.ddl-auto=validate",
    "spring.flyway.enabled=true",
    "eureka.client.enabled=false",
    "spring.cloud.discovery.enabled=false",
    "learnsphere.security.allow-ephemeral-keys-in-dev=true",
    "learnsphere.kafka.outbox.enabled=false",
    "spring.kafka.listener.auto-startup=false"
})
@AutoConfigureMockMvc
class CertificateControllerIntegrationTest {

    private static final KeyPair KEYS = RsaKeyUtils.generateEphemeralKeyPair();

    @TestConfiguration
    static class TestJwtConfig {
        @Bean @Primary
        JwtTokenService testJwt() {
            return new JwtTokenService(KEYS.getPrivate(), KEYS.getPublic(), "learnsphere-auth", Duration.ofMinutes(15));
        }
    }

    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper mapper;
    @Autowired JwtTokenService jwt;

    @MockitoBean EnrollmentServiceClient enrollmentClient;
    @MockitoBean AssessmentServiceClient assessmentClient;
    @MockitoBean CourseServiceClient courseClient;

    @Test
    void issueVerifyAndAdminRevokeWorkflow() throws Exception {
        String stu = jwt.generateAccessToken("stu-1", "stu@ls.edu", UserRole.STUDENT);
        String adm = jwt.generateAccessToken("adm-1", "adm@ls.edu", UserRole.ADMIN);

        when(enrollmentClient.getStatus(eq("c-1"), any()))
            .thenReturn(Optional.of(new EnrollmentStatus(true, "e-1", "COMPLETED", new BigDecimal("100.00"), "Cloud Mastery", "ins-1")));
        when(assessmentClient.checkEligibility(eq("c-1"), any()))
            .thenReturn(Optional.of(new AssessmentEligibility("c-1", true, new BigDecimal("92.50"), List.of())));
        when(courseClient.getCourse(eq("c-1"), any()))
            .thenReturn(Optional.of(new CourseInfo("c-1", "Cloud Mastery", "Dr. Elena")));

        String json = mockMvc.perform(post("/api/v1/certificates/issue")
                .header("Authorization", "Bearer " + stu)
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(new IssueCertificateRequest("c-1", "Aarav Sharma"))))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.status").value("VALID"))
            .andExpect(jsonPath("$.finalGrade").value(92.5))
            .andReturn().getResponse().getContentAsString();
        String certId = mapper.readTree(json).get("id").asText();
        String code = mapper.readTree(json).get("certificateCode").asText();

        // Public verification works -> valid: true
        mockMvc.perform(get("/api/v1/certificates/verify/" + code))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.valid").value(true))
            .andExpect(jsonPath("$.studentName").value("Aarav Sharma"));

        // Admin revokes -> valid: false
        mockMvc.perform(patch("/api/v1/certificates/" + certId + "/status")
                .header("Authorization", "Bearer " + adm)
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(new UpdateCertificateStatusRequest(CertificateStatus.REVOKED, "Audit flag"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("REVOKED"));

        mockMvc.perform(get("/api/v1/certificates/verify/" + code))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.valid").value(false))
            .andExpect(jsonPath("$.status").value("REVOKED"));
    }
}
