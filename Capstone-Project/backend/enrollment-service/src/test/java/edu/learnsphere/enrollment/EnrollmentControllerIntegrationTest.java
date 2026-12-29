package edu.learnsphere.enrollment;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.learnsphere.enrollment.client.ContentServiceClient;
import edu.learnsphere.enrollment.client.CourseServiceClient;
import edu.learnsphere.enrollment.client.CourseServiceClient.CourseSummary;
import edu.learnsphere.enrollment.dto.EnrollmentDtos.EnrollRequest;
import edu.learnsphere.enrollment.dto.EnrollmentDtos.ToggleLessonRequest;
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

import java.security.KeyPair;
import java.time.Duration;
import java.util.Optional;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:enrollment_it;DB_CLOSE_DELAY=-1;MODE=MySQL",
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
class EnrollmentControllerIntegrationTest {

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
    @MockitoBean ContentServiceClient contentClient;

    @Test
    void studentEnrollmentProgressWishlistAndCsvExport() throws Exception {
        String stu = jwt.generateAccessToken("stu-1", "stu@ls.edu", UserRole.STUDENT);
        String ins = jwt.generateAccessToken("ins-1", "ins@ls.edu", UserRole.INSTRUCTOR);
        String adm = jwt.generateAccessToken("adm-1", "adm@ls.edu", UserRole.ADMIN);

        when(courseClient.getCourse(eq("c-1"), any())).thenReturn(Optional.of(new CourseSummary("c-1", "Angular 22", "ins-1", "PUBLISHED")));
        when(contentClient.getTotalLessons("c-1")).thenReturn(2);

        // Instructor cannot enroll -> 403
        mockMvc.perform(post("/api/v1/enrollments")
                .header("Authorization", "Bearer " + ins)
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(new EnrollRequest("c-1"))))
            .andExpect(status().isForbidden());

        // Student enrolls -> 201
        String enrJson = mockMvc.perform(post("/api/v1/enrollments")
                .header("Authorization", "Bearer " + stu)
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(new EnrollRequest("c-1"))))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.status").value("ACTIVE"))
            .andReturn().getResponse().getContentAsString();
        String enrId = mapper.readTree(enrJson).get("id").asText();

        // Duplicate enrollment -> 409
        mockMvc.perform(post("/api/v1/enrollments")
                .header("Authorization", "Bearer " + stu)
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(new EnrollRequest("c-1"))))
            .andExpect(status().isConflict());

        // Toggle 2 lessons -> 100% COMPLETED
        mockMvc.perform(post("/api/v1/enrollments/" + enrId + "/lessons/l1/toggle")
                .header("Authorization", "Bearer " + stu)
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(new ToggleLessonRequest(30))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.progressPercent").value(50.0));

        mockMvc.perform(post("/api/v1/enrollments/" + enrId + "/lessons/l2/toggle")
                .header("Authorization", "Bearer " + stu)
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(new ToggleLessonRequest(30))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("COMPLETED"))
            .andExpect(jsonPath("$.progressPercent").value(100.0));

        // Admin CSV export
        mockMvc.perform(get("/api/v1/enrollments/export")
                .header("Authorization", "Bearer " + adm))
            .andExpect(status().isOk())
            .andExpect(content().contentTypeCompatibleWith("text/csv"));

        // Internal S2S endpoint rejects end-user JWT without HMAC signature -> 401
        String query = "studentId=stu-1&courseId=c-1";
        String path = "/internal/v1/enrollments/status";
        mockMvc.perform(get(path + "?" + query)
                .header("Authorization", "Bearer " + stu))
            .andExpect(status().isUnauthorized());

        // Valid signed request from certificate-service -> 200
        long ts = java.time.Instant.now().getEpochSecond();
        String nonce = "nonce-enrollment-valid-0001";
        String bodyHash = edu.learnsphere.enrollment.config.InternalServiceAuthFilter.sha256Hex(new byte[0]);
        String sig = edu.learnsphere.enrollment.config.InternalServiceAuthFilter.sign(
            "it-cert-secret-1234567890abcdef", "certificate-service", ts, nonce, "GET", path, query, new byte[0]);
        mockMvc.perform(get(path + "?" + query)
                .header("X-Service-Name", "certificate-service")
                .header("X-Service-Timestamp", String.valueOf(ts))
                .header("X-Service-Nonce", nonce)
                .header("X-Service-Body-Hash", bodyHash)
                .header("X-Service-Signature", sig))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.enrolled").value(true))
            .andExpect(jsonPath("$.progressPercent").value(100.0));

        // Exact replay of the SAME nonce -> 401 REJECTED!
        mockMvc.perform(get(path + "?" + query)
                .header("X-Service-Name", "certificate-service")
                .header("X-Service-Timestamp", String.valueOf(ts))
                .header("X-Service-Nonce", nonce)
                .header("X-Service-Body-Hash", bodyHash)
                .header("X-Service-Signature", sig))
            .andExpect(status().isUnauthorized());

        // Mutated query string with reused signature -> 401 REJECTED!
        mockMvc.perform(get(path + "?studentId=victim&courseId=c-1")
                .header("X-Service-Name", "certificate-service")
                .header("X-Service-Timestamp", String.valueOf(ts))
                .header("X-Service-Nonce", "nonce-enrollment-tampered-02")
                .header("X-Service-Body-Hash", bodyHash)
                .header("X-Service-Signature", sig))
            .andExpect(status().isUnauthorized());

        // Cross-service impersonation: analytics-service key trying to claim certificate-service -> 401!
        String spoofNonce = "nonce-enrollment-spoof-0003";
        String spoofSig = edu.learnsphere.enrollment.config.InternalServiceAuthFilter.sign(
            "it-analytics-other-secret-xyz", "certificate-service", ts, spoofNonce, "GET", path, query, new byte[0]);
        mockMvc.perform(get(path + "?" + query)
                .header("X-Service-Name", "certificate-service")
                .header("X-Service-Timestamp", String.valueOf(ts))
                .header("X-Service-Nonce", spoofNonce)
                .header("X-Service-Body-Hash", bodyHash)
                .header("X-Service-Signature", spoofSig))
            .andExpect(status().isUnauthorized());

        // Wrong HTTP method (POST signed as GET) -> 401!
        String wrongMethodNonce = "nonce-enrollment-method-004";
        String wrongMethodSig = edu.learnsphere.enrollment.config.InternalServiceAuthFilter.sign(
            "it-cert-secret-1234567890abcdef", "certificate-service", ts, wrongMethodNonce, "GET", path, query, new byte[0]);
        mockMvc.perform(post(path + "?" + query)
                .header("X-Service-Name", "certificate-service")
                .header("X-Service-Timestamp", String.valueOf(ts))
                .header("X-Service-Nonce", wrongMethodNonce)
                .header("X-Service-Body-Hash", bodyHash)
                .header("X-Service-Signature", wrongMethodSig))
            .andExpect(status().isUnauthorized());

        // Wrong path (signed for /status, sent to /other) -> 401!
        String wrongPathNonce = "nonce-enrollment-path-00005";
        String wrongPathSig = edu.learnsphere.enrollment.config.InternalServiceAuthFilter.sign(
            "it-cert-secret-1234567890abcdef", "certificate-service", ts, wrongPathNonce, "GET", path, query, new byte[0]);
        mockMvc.perform(get("/internal/v1/enrollments/other?" + query)
                .header("X-Service-Name", "certificate-service")
                .header("X-Service-Timestamp", String.valueOf(ts))
                .header("X-Service-Nonce", wrongPathNonce)
                .header("X-Service-Body-Hash", bodyHash)
                .header("X-Service-Signature", wrongPathSig))
            .andExpect(status().isUnauthorized());
    }
}
