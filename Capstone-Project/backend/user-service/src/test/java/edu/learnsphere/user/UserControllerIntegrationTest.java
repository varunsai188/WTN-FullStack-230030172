package edu.learnsphere.user;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.learnsphere.security.AccountStatus;
import edu.learnsphere.security.JwtTokenService;
import edu.learnsphere.security.RsaKeyUtils;
import edu.learnsphere.security.UserRole;
import edu.learnsphere.user.dto.UpdateProfileRequest;
import edu.learnsphere.user.dto.UpdateStatusRequest;
import edu.learnsphere.user.entity.UserProfile;
import edu.learnsphere.user.repository.UserProfileRepository;
import edu.learnsphere.user.service.UserEventPublisher;
import org.junit.jupiter.api.BeforeEach;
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
import java.time.LocalDate;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:user_it;DB_CLOSE_DELAY=-1;MODE=MySQL",
    "spring.datasource.driver-class-name=org.h2.Driver",
    "spring.datasource.username=sa",
    "spring.datasource.password=",
    "spring.jpa.hibernate.ddl-auto=validate",
    "spring.flyway.enabled=true",
    "spring.kafka.listener.auto-startup=false",
    "eureka.client.enabled=false",
    "spring.cloud.discovery.enabled=false",
    "learnsphere.security.allow-ephemeral-keys-in-dev=true"
})
@AutoConfigureMockMvc
class UserControllerIntegrationTest {

    private static final KeyPair TEST_KEYS = RsaKeyUtils.generateEphemeralKeyPair();

    @TestConfiguration
    static class TestJwtConfig {
        @Bean
        @Primary
        JwtTokenService testJwtTokenService() {
            return new JwtTokenService(TEST_KEYS.getPrivate(), TEST_KEYS.getPublic(), "learnsphere-auth", Duration.ofMinutes(15));
        }
    }

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserProfileRepository profileRepository;

    @Autowired
    private JwtTokenService jwtTokenService;

    @MockitoBean
    private UserEventPublisher eventPublisher;

    @BeforeEach
    void seed() {
        profileRepository.deleteAll();
        seedUser("stu-1", "Aarav Mehta", "stu1@learnsphere.edu", UserRole.STUDENT);
        seedUser("stu-2", "Sophia Chen", "stu2@learnsphere.edu", UserRole.STUDENT);
        seedUser("adm-1", "Nadia Admin", "admin@learnsphere.edu", UserRole.ADMIN);
    }

    @Test
    void shouldEnforceAuthAndRbacAcrossUserEndpoints() throws Exception {
        String stu1Token = jwtTokenService.generateAccessToken("stu-1", "stu1@learnsphere.edu", UserRole.STUDENT);
        String adminToken = jwtTokenService.generateAccessToken("adm-1", "admin@learnsphere.edu", UserRole.ADMIN);

        // Unauthenticated -> 401
        mockMvc.perform(get("/api/v1/users/me"))
            .andExpect(status().isUnauthorized());

        // Student reads own profile -> 200
        mockMvc.perform(get("/api/v1/users/me").header("Authorization", "Bearer " + stu1Token))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.email").value("stu1@learnsphere.edu"));

        // Student updates own profile -> 200
        mockMvc.perform(put("/api/v1/users/me")
                .header("Authorization", "Bearer " + stu1Token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new UpdateProfileRequest(
                    "Aarav M.", "Engineer", "Bio", "Pune", true, true, true, true, true, 50
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.name").value("Aarav M."))
            .andExpect(jsonPath("$.role").value("STUDENT"));

        // Student cannot read another user's profile -> 403
        mockMvc.perform(get("/api/v1/users/stu-2").header("Authorization", "Bearer " + stu1Token))
            .andExpect(status().isForbidden());

        // Student cannot list all users -> 403
        mockMvc.perform(get("/api/v1/users").header("Authorization", "Bearer " + stu1Token))
            .andExpect(status().isForbidden());

        // Admin lists users -> 200
        mockMvc.perform(get("/api/v1/users").header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.totalElements").value(3));

        // Admin suspends stu-2 -> 200
        mockMvc.perform(patch("/api/v1/users/stu-2/status")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new UpdateStatusRequest(AccountStatus.SUSPENDED))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("SUSPENDED"));
    }

    private void seedUser(String id, String name, String email, UserRole role) {
        UserProfile p = new UserProfile();
        p.setId(id);
        p.setName(name);
        p.setEmail(email);
        p.setRole(role);
        p.setStatus(AccountStatus.ACTIVE);
        p.setJoinedDate(LocalDate.now());
        profileRepository.save(p);
    }
}
