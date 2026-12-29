package edu.learnsphere.auth.service;

import edu.learnsphere.auth.config.AuthProperties;
import edu.learnsphere.auth.dto.LoginRequest;
import edu.learnsphere.auth.dto.RegisterRequest;
import edu.learnsphere.auth.entity.AuthCredential;
import edu.learnsphere.auth.entity.RefreshToken;
import edu.learnsphere.auth.exception.AuthApiException;
import edu.learnsphere.auth.repository.AuthCredentialRepository;
import edu.learnsphere.auth.repository.RefreshTokenRepository;
import edu.learnsphere.events.user.UserRegisteredEvent;
import edu.learnsphere.security.AccountStatus;
import edu.learnsphere.security.JwtTokenService;
import edu.learnsphere.security.RsaKeyUtils;
import edu.learnsphere.security.UserRole;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.security.KeyPair;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class AuthServiceTest {

    private AuthCredentialRepository credentialRepo;
    private RefreshTokenRepository refreshRepo;
    private PasswordEncoder passwordEncoder;
    private JwtTokenService jwtTokenService;
    private RefreshTokenService refreshTokenService;
    private AuthEventPublisher eventPublisher;
    private AuthProperties properties;
    private AuthService authService;

    @BeforeEach
    void setUp() {
        credentialRepo = mock(AuthCredentialRepository.class);
        refreshRepo = mock(RefreshTokenRepository.class);
        passwordEncoder = new BCryptPasswordEncoder(4);
        KeyPair kp = RsaKeyUtils.generateEphemeralKeyPair();
        jwtTokenService = new JwtTokenService(kp.getPrivate(), kp.getPublic(), "learnsphere-auth", Duration.ofMinutes(15));
        properties = new AuthProperties();
        refreshTokenService = new RefreshTokenService(refreshRepo, properties);
        eventPublisher = mock(AuthEventPublisher.class);
        authService = new AuthService(credentialRepo, passwordEncoder, jwtTokenService, refreshTokenService, eventPublisher, properties);

        when(credentialRepo.save(any(AuthCredential.class))).thenAnswer(inv -> inv.getArgument(0));
        when(refreshRepo.save(any(RefreshToken.class))).thenAnswer(inv -> inv.getArgument(0));
    }

    @Test
    void registerShouldHashPasswordForceStudentRoleAndPublishEvent() {
        when(credentialRepo.existsByEmailIgnoreCase("new@learnsphere.edu")).thenReturn(false);

        var res = authService.register(new RegisterRequest("New Student", "new@learnsphere.edu", "SecurePass1", "Learner"), "JUnit");

        ArgumentCaptor<AuthCredential> credCaptor = ArgumentCaptor.forClass(AuthCredential.class);
        verify(credentialRepo).save(credCaptor.capture());
        AuthCredential saved = credCaptor.getValue();

        assertEquals(UserRole.STUDENT, saved.getRole());
        assertNotEquals("SecurePass1", saved.getPasswordHash());
        assertTrue(passwordEncoder.matches("SecurePass1", saved.getPasswordHash()));
        assertNotNull(res.response().accessToken());
        assertNotNull(res.refreshTokenRaw());

        verify(eventPublisher).publishUserRegistered(any(UserRegisteredEvent.class));
    }

    @Test
    void registerShouldRejectDuplicateEmail() {
        when(credentialRepo.existsByEmailIgnoreCase("dup@learnsphere.edu")).thenReturn(true);

        AuthApiException ex = assertThrows(
            AuthApiException.class,
            () -> authService.register(new RegisterRequest("Dup User", "dup@learnsphere.edu", "SecurePass1", null), "JUnit")
        );
        assertEquals(HttpStatus.CONFLICT, ex.getStatus());
        verify(eventPublisher, never()).publishUserRegistered(any());
    }

    @Test
    void loginShouldRejectInvalidPasswordAndIncrementAttempts() {
        AuthCredential cred = new AuthCredential();
        cred.setId("u1");
        cred.setEmail("u1@learnsphere.edu");
        cred.setPasswordHash(passwordEncoder.encode("RightPass1"));
        cred.setRole(UserRole.STUDENT);
        cred.setStatus(AccountStatus.ACTIVE);
        when(credentialRepo.findByEmailIgnoreCase("u1@learnsphere.edu")).thenReturn(Optional.of(cred));

        AuthApiException ex = assertThrows(
            AuthApiException.class,
            () -> authService.login(new LoginRequest("u1@learnsphere.edu", "WrongPass1"), "JUnit")
        );
        assertEquals(HttpStatus.UNAUTHORIZED, ex.getStatus());
        assertEquals(1, cred.getFailedAttempts());
    }

    @Test
    void loginShouldRejectSuspendedAccount() {
        AuthCredential cred = new AuthCredential();
        cred.setId("u2");
        cred.setEmail("u2@learnsphere.edu");
        cred.setPasswordHash(passwordEncoder.encode("RightPass1"));
        cred.setRole(UserRole.STUDENT);
        cred.setStatus(AccountStatus.SUSPENDED);
        when(credentialRepo.findByEmailIgnoreCase("u2@learnsphere.edu")).thenReturn(Optional.of(cred));

        AuthApiException ex = assertThrows(
            AuthApiException.class,
            () -> authService.login(new LoginRequest("u2@learnsphere.edu", "RightPass1"), "JUnit")
        );
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatus());
    }

    @Test
    void rotateShouldRevokeAllTokensOnReuseDetection() {
        RefreshToken revoked = new RefreshToken();
        revoked.setId("rt-1");
        revoked.setUserId("u1");
        revoked.setTokenHash(RefreshTokenService.sha256Hex("reused-raw"));
        revoked.setExpiresAt(Instant.now().plus(Duration.ofDays(1)));
        revoked.setRevoked(true);
        when(refreshRepo.findByTokenHash(revoked.getTokenHash())).thenReturn(Optional.of(revoked));

        AuthApiException ex = assertThrows(
            AuthApiException.class,
            () -> refreshTokenService.rotate("reused-raw", "JUnit")
        );
        assertEquals(HttpStatus.UNAUTHORIZED, ex.getStatus());
        verify(refreshRepo).revokeAllByUserId("u1");
    }

    @Test
    void rotateShouldIssueNewTokenAndRevokeOld() {
        RefreshToken active = new RefreshToken();
        active.setId("rt-old");
        active.setUserId("u1");
        active.setTokenHash(RefreshTokenService.sha256Hex("active-raw"));
        active.setExpiresAt(Instant.now().plus(Duration.ofDays(1)));
        active.setRevoked(false);
        when(refreshRepo.findByTokenHash(active.getTokenHash())).thenReturn(Optional.of(active));

        var rotated = refreshTokenService.rotate("active-raw", "JUnit");
        assertTrue(active.isRevoked());
        assertNotNull(active.getReplacedById());
        assertNotEquals("active-raw", rotated.rawToken());
    }
}
