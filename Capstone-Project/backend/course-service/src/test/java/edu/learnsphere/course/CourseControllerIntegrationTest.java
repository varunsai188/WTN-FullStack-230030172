package edu.learnsphere.course;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.learnsphere.course.dto.CategoryRequest;
import edu.learnsphere.course.dto.CourseUpsertRequest;
import edu.learnsphere.course.dto.RejectCourseRequest;
import edu.learnsphere.course.entity.CourseLevel;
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
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.security.KeyPair;
import java.time.Duration;
import java.util.List;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:course_it;DB_CLOSE_DELAY=-1;MODE=MySQL",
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
class CourseControllerIntegrationTest {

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

    @Test
    void shouldRunFullCourseApprovalWorkflowWithOwnershipAndRbac() throws Exception {
        String admin = jwt.generateAccessToken("adm-1", "admin@ls.edu", UserRole.ADMIN);
        String ins1 = jwt.generateAccessToken("ins-1", "ins1@ls.edu", UserRole.INSTRUCTOR);
        String ins2 = jwt.generateAccessToken("ins-2", "ins2@ls.edu", UserRole.INSTRUCTOR);
        String stu = jwt.generateAccessToken("stu-1", "stu@ls.edu", UserRole.STUDENT);

        // Anonymous GET /courses/mine -> 401
        mockMvc.perform(get("/api/v1/courses/mine")).andExpect(status().isUnauthorized());

        // Student cannot create category -> 403
        mockMvc.perform(post("/api/v1/categories")
                .header("Authorization", "Bearer " + stu)
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(new CategoryRequest("Backend", "Backend APIs", "code", "#3730a3"))))
            .andExpect(status().isForbidden());

        // Admin creates category -> 201
        String catRes = mockMvc.perform(post("/api/v1/categories")
                .header("Authorization", "Bearer " + admin)
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(new CategoryRequest("Engineering", "Core engineering", "code", "#3730a3"))))
            .andExpect(status().isCreated())
            .andReturn().getResponse().getContentAsString();
        String catId = mapper.readTree(catRes).get("id").asText();

        // Instructor 1 creates course -> 201 DRAFT
        var req = new CourseUpsertRequest(
            "Spring Boot Microservices", "Distributed systems mastery",
            "Learn Spring Cloud, Eureka, API Gateway, JWT security, and Resilience4J.",
            catId, CourseLevel.Advanced, BigDecimal.ZERO, 24, null, null, "English",
            "Dr. Elena Rostova", List.of("Build APIs"), List.of("Java", "Spring"), List.of("Java basics")
        );
        String crsRes = mockMvc.perform(post("/api/v1/courses")
                .header("Authorization", "Bearer " + ins1)
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(req)))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.status").value("DRAFT"))
            .andReturn().getResponse().getContentAsString();
        String courseId = mapper.readTree(crsRes).get("id").asText();

        // Draft is hidden publicly -> 403
        mockMvc.perform(get("/api/v1/courses/" + courseId)).andExpect(status().isForbidden());

        // Other instructor cannot edit -> 403
        mockMvc.perform(put("/api/v1/courses/" + courseId)
                .header("Authorization", "Bearer " + ins2)
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(req)))
            .andExpect(status().isForbidden());

        // Owner submits -> PENDING_APPROVAL
        mockMvc.perform(post("/api/v1/courses/" + courseId + "/submit")
                .header("Authorization", "Bearer " + ins1))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("PENDING_APPROVAL"));

        // Admin rejects -> REJECTED
        mockMvc.perform(post("/api/v1/courses/" + courseId + "/reject")
                .header("Authorization", "Bearer " + admin)
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(new RejectCourseRequest("Please add lab details"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("REJECTED"));

        // Resubmit & approve -> PUBLISHED
        mockMvc.perform(post("/api/v1/courses/" + courseId + "/submit")
                .header("Authorization", "Bearer " + ins1))
            .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/courses/" + courseId + "/approve")
                .header("Authorization", "Bearer " + admin))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("PUBLISHED"));

        // Public GET now succeeds
        mockMvc.perform(get("/api/v1/courses/" + courseId)).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/courses?level=Advanced")).andExpect(status().isOk())
            .andExpect(jsonPath("$.totalElements").value(1));
    }
}
