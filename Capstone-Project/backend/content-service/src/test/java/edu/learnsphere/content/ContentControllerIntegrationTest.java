package edu.learnsphere.content;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.learnsphere.content.client.CourseServiceClient;
import edu.learnsphere.content.client.CourseServiceClient.CourseSummary;
import edu.learnsphere.content.client.EnrollmentServiceClient;
import edu.learnsphere.content.dto.ContentDtos.*;
import edu.learnsphere.content.entity.LessonType;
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
    "spring.datasource.url=jdbc:h2:mem:content_it;DB_CLOSE_DELAY=-1;MODE=MySQL",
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
class ContentControllerIntegrationTest {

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
    void fullContentWorkflowWithPreviewRedactionAndPersonalNotes() throws Exception {
        String ins1 = jwt.generateAccessToken("ins-1", "ins1@ls.edu", UserRole.INSTRUCTOR);
        String ins2 = jwt.generateAccessToken("ins-2", "ins2@ls.edu", UserRole.INSTRUCTOR);
        String stu = jwt.generateAccessToken("stu-1", "stu@ls.edu", UserRole.STUDENT);

        when(courseClient.getCourse(eq("course-1"), any())).thenReturn(Optional.of(new CourseSummary("course-1", "ins-1", "PUBLISHED")));
        when(enrollmentClient.isStudentEnrolled(eq("course-1"), any())).thenReturn(false);

        // Other instructor cannot create section -> 403
        mockMvc.perform(post("/api/v1/content/courses/course-1/sections")
                .header("Authorization", "Bearer " + ins2)
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(new SectionRequest("Module 1", 0))))
            .andExpect(status().isForbidden());

        // Owner creates section -> 201
        String secJson = mockMvc.perform(post("/api/v1/content/courses/course-1/sections")
                .header("Authorization", "Bearer " + ins1)
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(new SectionRequest("Module 1", 0))))
            .andExpect(status().isCreated())
            .andReturn().getResponse().getContentAsString();
        String secId = mapper.readTree(secJson).get("id").asText();

        // Add locked lesson -> 201
        String lessonJson = mockMvc.perform(post("/api/v1/content/sections/" + secId + "/lessons")
                .header("Authorization", "Bearer " + ins1)
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(new LessonRequest("Lesson 1", LessonType.VIDEO, 15, "https://cdn/1.mp4", "Body", false, 0))))
            .andExpect(status().isCreated())
            .andReturn().getResponse().getContentAsString();
        String lessonId = mapper.readTree(lessonJson).get("id").asText();

        // Public curriculum sees metadata but redacted body
        mockMvc.perform(get("/api/v1/content/courses/course-1/curriculum"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.totalLessons").value(1))
            .andExpect(jsonPath("$.sections[0].lessons[0].locked").value(true))
            .andExpect(jsonPath("$.sections[0].lessons[0].videoUrl").doesNotExist());

        // Stats endpoint works
        mockMvc.perform(get("/api/v1/content/courses/course-1/stats"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.totalLessons").value(1))
            .andExpect(jsonPath("$.totalDurationMinutes").value(15));

        // Enrolled student sees full content
        when(enrollmentClient.isStudentEnrolled(eq("course-1"), any())).thenReturn(true);
        mockMvc.perform(get("/api/v1/content/courses/course-1/curriculum")
                .header("Authorization", "Bearer " + stu))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.sections[0].lessons[0].locked").value(false))
            .andExpect(jsonPath("$.sections[0].lessons[0].videoUrl").value("https://cdn/1.mp4"));

        // Student personal note CRUD
        mockMvc.perform(put("/api/v1/content/lessons/" + lessonId + "/note")
                .header("Authorization", "Bearer " + stu)
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(new NoteRequest("Remember JWT flow"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.content").value("Remember JWT flow"));
    }
}
