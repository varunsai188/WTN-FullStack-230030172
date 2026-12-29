package edu.learnsphere.notification;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.learnsphere.notification.dto.NotificationDtos.CreateAnnouncementRequest;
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

import java.security.KeyPair;
import java.time.Duration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:notif_it;DB_CLOSE_DELAY=-1;MODE=MySQL",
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
class NotificationControllerIntegrationTest {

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
    void announcementBroadcastsToInboxAndTracksReadState() throws Exception {
        String adm = jwt.generateAccessToken("adm-1", "adm@ls.edu", UserRole.ADMIN);
        String stu = jwt.generateAccessToken("stu-1", "stu@ls.edu", UserRole.STUDENT);

        // Student cannot publish announcement -> 403
        mockMvc.perform(post("/api/v1/announcements")
                .header("Authorization", "Bearer " + stu)
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(new CreateAnnouncementRequest("Title", "Body", "ALL"))))
            .andExpect(status().isForbidden());

        // Admin publishes announcement -> mirrored to student inbox
        mockMvc.perform(post("/api/v1/announcements")
                .header("Authorization", "Bearer " + adm)
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(new CreateAnnouncementRequest("Maintenance Window", "Scheduled Sunday.", "STUDENT"))))
            .andExpect(status().isCreated());

        // Student sees 1 unread notification
        mockMvc.perform(get("/api/v1/notifications/me")
                .header("Authorization", "Bearer " + stu))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.unreadCount").value(1));

        // Mark all read -> unreadCount becomes 0
        mockMvc.perform(patch("/api/v1/notifications/read-all")
                .header("Authorization", "Bearer " + stu))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.markedRead").value(1));

        mockMvc.perform(get("/api/v1/notifications/me")
                .header("Authorization", "Bearer " + stu))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.unreadCount").value(0));
    }
}
