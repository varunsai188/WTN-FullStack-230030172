package edu.learnsphere.feedback;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.learnsphere.feedback.client.CourseServiceClient;
import edu.learnsphere.feedback.client.CourseServiceClient.CourseSummary;
import edu.learnsphere.feedback.client.EnrollmentServiceClient;
import edu.learnsphere.feedback.dto.FeedbackDtos.*;
import edu.learnsphere.feedback.entity.FeedbackStatus;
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
    "spring.datasource.url=jdbc:h2:mem:feedback_it;DB_CLOSE_DELAY=-1;MODE=MySQL",
    "spring.datasource.driver-class-name=org.h2.Driver",
    "spring.datasource.username=sa",
    "spring.datasource.password=",
    "spring.jpa.hibernate.ddl-auto=validate",
    "spring.flyway.enabled=true",
    "eureka.client.enabled=false",
    "spring.cloud.discovery.enabled=false",
    "learnsphere.security.allow-ephemeral-keys-in-dev=true"
})
@AutoConfigureMockMvc
class FeedbackControllerIntegrationTest {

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
    void oneReviewPerStudentInstructorReplyAndAdminModeration() throws Exception {
        String stu = jwt.generateAccessToken("stu-1", "stu@ls.edu", UserRole.STUDENT);
        String ins = jwt.generateAccessToken("ins-1", "ins@ls.edu", UserRole.INSTRUCTOR);
        String ins2 = jwt.generateAccessToken("ins-2", "ins2@ls.edu", UserRole.INSTRUCTOR);
        String adm = jwt.generateAccessToken("adm-1", "adm@ls.edu", UserRole.ADMIN);

        when(enrollmentClient.isStudentEnrolled(eq("c-1"), any())).thenReturn(true);
        when(courseClient.getCourse(eq("c-1"), any())).thenReturn(Optional.of(new CourseSummary("c-1", "ins-1", "PUBLISHED")));

        String json = mockMvc.perform(post("/api/v1/feedback")
                .header("Authorization", "Bearer " + stu)
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(new CreateFeedbackRequest("c-1", 5, "Excellent pacing and labs!", "Aarav"))))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.status").value("VISIBLE"))
            .andReturn().getResponse().getContentAsString();
        String id = mapper.readTree(json).get("id").asText();

        // Duplicate review rejected -> 409
        mockMvc.perform(post("/api/v1/feedback")
                .header("Authorization", "Bearer " + stu)
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(new CreateFeedbackRequest("c-1", 4, "Second attempt", "Aarav"))))
            .andExpect(status().isConflict());

        // Non-owner instructor cannot reply -> 403
        mockMvc.perform(post("/api/v1/feedback/" + id + "/reply")
                .header("Authorization", "Bearer " + ins2)
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(new ReplyRequest("Thanks"))))
            .andExpect(status().isForbidden());

        // Owner replies -> 200
        mockMvc.perform(post("/api/v1/feedback/" + id + "/reply")
                .header("Authorization", "Bearer " + ins)
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(new ReplyRequest("Thank you Aarav!"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.instructorReply").value("Thank you Aarav!"));

        // Public sees 1 visible review
        mockMvc.perform(get("/api/v1/feedback/course/c-1"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.reviewCount").value(1));

        // Admin hides review -> public sees 0
        mockMvc.perform(patch("/api/v1/feedback/" + id + "/moderate")
                .header("Authorization", "Bearer " + adm)
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(new ModerateRequest(FeedbackStatus.HIDDEN))))
            .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/feedback/course/c-1"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.reviewCount").value(0));

        // Public testimonials endpoint open
        mockMvc.perform(get("/api/v1/public/testimonials")).andExpect(status().isOk());
    }
}
