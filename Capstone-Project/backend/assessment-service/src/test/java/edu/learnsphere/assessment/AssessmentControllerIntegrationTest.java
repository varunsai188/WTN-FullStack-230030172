package edu.learnsphere.assessment;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.learnsphere.assessment.client.CourseServiceClient;
import edu.learnsphere.assessment.client.CourseServiceClient.CourseSummary;
import edu.learnsphere.assessment.client.EnrollmentServiceClient;
import edu.learnsphere.assessment.dto.AssessmentDtos.*;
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
    "spring.datasource.url=jdbc:h2:mem:assessment_it;DB_CLOSE_DELAY=-1;MODE=MySQL",
    "spring.datasource.driver-class-name=org.h2.Driver",
    "spring.datasource.username=sa",
    "spring.datasource.password=",
    "spring.jpa.hibernate.ddl-auto=validate",
    "spring.flyway.enabled=true",
    "eureka.client.enabled=false",
    "spring.cloud.discovery.enabled=false",
    "learnsphere.security.allow-ephemeral-keys-in-dev=true",
    "learnsphere.kafka.outbox.enabled=false",
    "learnsphere.security.internal-service-keys.certificate-service=it-cert-secret-1234567890abcdef",
    "learnsphere.security.internal-service-keys.analytics-service=it-analytics-other-secret-xyz"
})
@AutoConfigureMockMvc
class AssessmentControllerIntegrationTest {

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

    @MockitoBean CourseServiceClient courseClient;
    @MockitoBean EnrollmentServiceClient enrollmentClient;

    @Test
    void quizNeverExposesCorrectAnswerEnforcesThreeAttemptsAndChecksEligibility() throws Exception {
        String ins = jwt.generateAccessToken("ins-1", "ins@ls.edu", UserRole.INSTRUCTOR);
        String stu = jwt.generateAccessToken("stu-1", "stu@ls.edu", UserRole.STUDENT);

        when(courseClient.getCourse(eq("c-1"), any())).thenReturn(Optional.of(new CourseSummary("c-1", "ins-1", "PUBLISHED")));
        when(enrollmentClient.isStudentEnrolled(eq("c-1"), any())).thenReturn(true);

        var quizReq = new QuizRequest("c-1", "JWT Quiz", "Test JWT knowledge", 15, 3,
            new BigDecimal("100.00"), true,
            List.of(new QuizQuestionRequest("What signs JWT here?", List.of("HS256", "RS256"), 1, "Asymmetric RSA")));

        String quizJson = mockMvc.perform(post("/api/v1/assessments/quizzes")
                .header("Authorization", "Bearer " + ins)
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(quizReq)))
            .andExpect(status().isCreated())
            .andReturn().getResponse().getContentAsString();
        String quizId = mapper.readTree(quizJson).get("id").asText();

        // Student GET NEVER exposes correctIndex or explanation
        mockMvc.perform(get("/api/v1/assessments/quizzes/" + quizId)
                .header("Authorization", "Bearer " + stu))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.questions[0].correctIndex").doesNotExist())
            .andExpect(jsonPath("$.questions[0].explanation").doesNotExist());

        // Not yet eligible
        mockMvc.perform(get("/api/v1/assessments/eligibility/c-1")
                .header("Authorization", "Bearer " + stu))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.eligible").value(false));

        // 2 failing attempts
        for (int i = 1; i <= 2; i++) {
            mockMvc.perform(post("/api/v1/assessments/quizzes/" + quizId + "/attempts")
                    .header("Authorization", "Bearer " + stu)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(mapper.writeValueAsString(new QuizAttemptSubmitRequest(List.of(0)))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.passed").value(false))
                .andExpect(jsonPath("$.attemptNumber").value(i));
        }

        // 3rd attempt passes
        mockMvc.perform(post("/api/v1/assessments/quizzes/" + quizId + "/attempts")
                .header("Authorization", "Bearer " + stu)
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(new QuizAttemptSubmitRequest(List.of(1)))))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.passed").value(true))
            .andExpect(jsonPath("$.scorePercent").value(100.0))
            .andExpect(jsonPath("$.attemptsRemaining").value(0));

        // 4th attempt rejected -> 409 Conflict
        mockMvc.perform(post("/api/v1/assessments/quizzes/" + quizId + "/attempts")
                .header("Authorization", "Bearer " + stu)
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(new QuizAttemptSubmitRequest(List.of(1)))))
            .andExpect(status().isConflict());

        // Now eligible
        mockMvc.perform(get("/api/v1/assessments/eligibility/c-1")
                .header("Authorization", "Bearer " + stu))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.eligible").value(true))
            .andExpect(jsonPath("$.finalGrade").value(100.0));

        // Internal S2S endpoint rejects end-user JWT without HMAC signature -> 401
        String query = "studentId=stu-1&courseId=c-1";
        String path = "/internal/v1/assessments/eligibility";
        mockMvc.perform(get(path + "?" + query)
                .header("Authorization", "Bearer " + stu))
            .andExpect(status().isUnauthorized());

        // Valid signed request from certificate-service -> 200
        long ts = java.time.Instant.now().getEpochSecond();
        String nonce = "nonce-assessment-valid-0001";
        String bodyHash = edu.learnsphere.assessment.config.InternalServiceAuthFilter.sha256Hex(new byte[0]);
        String sig = edu.learnsphere.assessment.config.InternalServiceAuthFilter.sign(
            "it-cert-secret-1234567890abcdef", "certificate-service", ts, nonce, "GET", path, query, new byte[0]);
        mockMvc.perform(get(path + "?" + query)
                .header("X-Service-Name", "certificate-service")
                .header("X-Service-Timestamp", String.valueOf(ts))
                .header("X-Service-Nonce", nonce)
                .header("X-Service-Body-Hash", bodyHash)
                .header("X-Service-Signature", sig))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.eligible").value(true))
            .andExpect(jsonPath("$.finalGrade").value(100.0));

        // Exact replay of the SAME nonce -> 401 REJECTED!
        mockMvc.perform(get(path + "?" + query)
                .header("X-Service-Name", "certificate-service")
                .header("X-Service-Timestamp", String.valueOf(ts))
                .header("X-Service-Nonce", nonce)
                .header("X-Service-Body-Hash", bodyHash)
                .header("X-Service-Signature", sig))
            .andExpect(status().isUnauthorized());

        // Cross-service impersonation using another service's secret -> 401!
        String spoofNonce = "nonce-assessment-spoof-0002";
        String spoofSig = edu.learnsphere.assessment.config.InternalServiceAuthFilter.sign(
            "it-analytics-other-secret-xyz", "certificate-service", ts, spoofNonce, "GET", path, query, new byte[0]);
        mockMvc.perform(get(path + "?" + query)
                .header("X-Service-Name", "certificate-service")
                .header("X-Service-Timestamp", String.valueOf(ts))
                .header("X-Service-Nonce", spoofNonce)
                .header("X-Service-Body-Hash", bodyHash)
                .header("X-Service-Signature", spoofSig))
            .andExpect(status().isUnauthorized());
    }
}
