package edu.learnsphere.auth;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.learnsphere.auth.dto.LoginRequest;
import edu.learnsphere.auth.dto.RegisterRequest;
import edu.learnsphere.auth.service.AuthEventPublisher;
import edu.learnsphere.security.SecurityConstants;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:auth_it;DB_CLOSE_DELAY=-1;MODE=MySQL",
    "spring.datasource.driver-class-name=org.h2.Driver",
    "spring.datasource.username=sa",
    "spring.datasource.password=",
    "spring.jpa.hibernate.ddl-auto=validate",
    "spring.flyway.enabled=true",
    "spring.kafka.listener.auto-startup=false",
    "eureka.client.enabled=false",
    "spring.cloud.discovery.enabled=false",
    "learnsphere.auth.allow-ephemeral-keys-in-dev=true",
    "learnsphere.auth.cookie-secure=false"
})
@AutoConfigureMockMvc
class AuthControllerIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockitoBean
    private AuthEventPublisher eventPublisher;

    @Test
    void fullRegisterLoginMeRefreshLogoutLifecycleShouldWork() throws Exception {
        // 1. Register
        RegisterRequest reg = new RegisterRequest("Integration User", "it.user@learnsphere.edu", "StrongPass12", "QA Engineer");
        MvcResult regResult = mockMvc.perform(post("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(reg)))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.accessToken").isNotEmpty())
            .andExpect(jsonPath("$.user.role").value("STUDENT"))
            .andExpect(jsonPath("$.user.passwordHash").doesNotExist())
            .andExpect(cookie().exists(SecurityConstants.REFRESH_TOKEN_COOKIE))
            .andExpect(cookie().httpOnly(SecurityConstants.REFRESH_TOKEN_COOKIE, true))
            .andReturn();

        Cookie refreshCookie = regResult.getResponse().getCookie(SecurityConstants.REFRESH_TOKEN_COOKIE);
        assertNotNull(refreshCookie);

        // 2. Duplicate registration rejected
        mockMvc.perform(post("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(reg)))
            .andExpect(status().isConflict());

        // 3. Login
        MvcResult loginResult = mockMvc.perform(post("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new LoginRequest("it.user@learnsphere.edu", "StrongPass12"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.accessToken").isNotEmpty())
            .andReturn();

        String accessToken = objectMapper.readTree(loginResult.getResponse().getContentAsString())
            .get("accessToken").asText();
        Cookie loginRefresh = loginResult.getResponse().getCookie(SecurityConstants.REFRESH_TOKEN_COOKIE);
        assertNotNull(loginRefresh);

        // 4. /me without token -> 401
        mockMvc.perform(get("/api/v1/auth/me"))
            .andExpect(status().isUnauthorized());

        // 5. /me with valid token -> 200
        mockMvc.perform(get("/api/v1/auth/me")
                .header("Authorization", "Bearer " + accessToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.email").value("it.user@learnsphere.edu"))
            .andExpect(jsonPath("$.role").value("STUDENT"));

        // 6. Refresh rotates cookie & issues new token
        MvcResult refreshRes = mockMvc.perform(post("/api/v1/auth/refresh")
                .cookie(loginRefresh))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.accessToken").isNotEmpty())
            .andReturn();

        Cookie rotatedCookie = refreshRes.getResponse().getCookie(SecurityConstants.REFRESH_TOKEN_COOKIE);
        assertNotNull(rotatedCookie);
        assertNotEquals(loginRefresh.getValue(), rotatedCookie.getValue());

        // 7. Logout revokes rotated refresh token
        mockMvc.perform(post("/api/v1/auth/logout")
                .cookie(rotatedCookie))
            .andExpect(status().isNoContent());

        // 8. Reusing revoked token fails with 401
        mockMvc.perform(post("/api/v1/auth/refresh")
                .cookie(rotatedCookie))
            .andExpect(status().isUnauthorized());
    }
}
