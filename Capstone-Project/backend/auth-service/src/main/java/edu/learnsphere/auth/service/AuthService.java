package edu.learnsphere.auth.service;

import edu.learnsphere.auth.config.AuthProperties;
import edu.learnsphere.auth.dto.AuthResponse;
import edu.learnsphere.auth.dto.AuthUserSummary;
import edu.learnsphere.auth.dto.LoginRequest;
import edu.learnsphere.auth.dto.RegisterRequest;
import edu.learnsphere.auth.entity.AuthCredential;
import edu.learnsphere.auth.exception.AuthApiException;
import edu.learnsphere.auth.repository.AuthCredentialRepository;
import edu.learnsphere.events.user.UserRegisteredEvent;
import edu.learnsphere.security.AccountStatus;
import edu.learnsphere.security.AuthPrincipal;
import edu.learnsphere.security.JwtTokenService;
import edu.learnsphere.security.UserRole;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

@Service
public class AuthService {

    public record AuthResult(AuthResponse response, String refreshTokenRaw) {}

    private final AuthCredentialRepository credentialRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenService jwtTokenService;
    private final RefreshTokenService refreshTokenService;
    private final AuthEventPublisher eventPublisher;
    private final AuthProperties properties;

    public AuthService(
        AuthCredentialRepository credentialRepository,
        PasswordEncoder passwordEncoder,
        JwtTokenService jwtTokenService,
        RefreshTokenService refreshTokenService,
        AuthEventPublisher eventPublisher,
        AuthProperties properties
    ) {
        this.credentialRepository = credentialRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtTokenService = jwtTokenService;
        this.refreshTokenService = refreshTokenService;
        this.eventPublisher = eventPublisher;
        this.properties = properties;
    }

    /**
     * Public registration always assigns STUDENT role server-side.
     * Prevents privilege escalation to INSTRUCTOR or ADMIN.
     */
    @Transactional
    public AuthResult register(RegisterRequest request, String userAgent) {
        String normalizedEmail = request.email().trim().toLowerCase();
        if (credentialRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new AuthApiException(
                HttpStatus.CONFLICT,
                "Email Already Registered",
                "An account with this email address already exists."
            );
        }

        AuthCredential cred = new AuthCredential();
        cred.setId(UUID.randomUUID().toString());
        cred.setEmail(normalizedEmail);
        cred.setPasswordHash(passwordEncoder.encode(request.password()));
        cred.setRole(UserRole.STUDENT);
        cred.setStatus(AccountStatus.ACTIVE);
        cred = credentialRepository.save(cred);

        String headline = request.headline() != null && !request.headline().isBlank()
            ? request.headline().trim()
            : "Lifelong Learner";

        eventPublisher.publishUserRegistered(new UserRegisteredEvent(
            cred.getId(),
            request.name().trim(),
            cred.getEmail(),
            cred.getRole().name(),
            headline
        ));

        return issueTokens(cred, userAgent);
    }

    @Transactional
    public AuthResult login(LoginRequest request, String userAgent) {
        String normalizedEmail = request.email().trim().toLowerCase();
        AuthCredential cred = credentialRepository.findByEmailIgnoreCase(normalizedEmail)
            .orElseThrow(() -> new AuthApiException(
                HttpStatus.UNAUTHORIZED,
                "Invalid Credentials",
                "Invalid email or password."
            ));

        if (cred.getLockedUntil() != null && cred.getLockedUntil().isAfter(Instant.now())) {
            throw new AuthApiException(
                HttpStatus.LOCKED,
                "Account Temporarily Locked",
                "Too many failed sign-in attempts. Please try again later."
            );
        }

        if (!passwordEncoder.matches(request.password(), cred.getPasswordHash())) {
            int attempts = cred.getFailedAttempts() + 1;
            cred.setFailedAttempts(attempts);
            if (attempts >= properties.getMaxFailedAttempts()) {
                cred.setLockedUntil(Instant.now().plus(properties.getLockoutDuration()));
            }
            credentialRepository.save(cred);
            throw new AuthApiException(
                HttpStatus.UNAUTHORIZED,
                "Invalid Credentials",
                "Invalid email or password."
            );
        }

        if (cred.getStatus() != AccountStatus.ACTIVE) {
            throw new AuthApiException(
                HttpStatus.FORBIDDEN,
                "Account Inactive",
                "Your account is currently " + cred.getStatus().name().toLowerCase() + ". Contact administration."
            );
        }

        cred.setFailedAttempts(0);
        cred.setLockedUntil(null);
        credentialRepository.save(cred);

        return issueTokens(cred, userAgent);
    }

    @Transactional
    public AuthResult refresh(String rawRefreshToken, String userAgent) {
        var rotated = refreshTokenService.rotate(rawRefreshToken, userAgent);
        AuthCredential cred = credentialRepository.findById(rotated.entity().getUserId())
            .orElseThrow(() -> new AuthApiException(HttpStatus.UNAUTHORIZED, "Unauthorized", "Account not found."));

        if (cred.getStatus() != AccountStatus.ACTIVE) {
            refreshTokenService.revokeAllForUser(cred.getId());
            throw new AuthApiException(HttpStatus.FORBIDDEN, "Account Inactive", "Account is not active.");
        }

        String accessToken = jwtTokenService.generateAccessToken(cred.getId(), cred.getEmail(), cred.getRole());
        return new AuthResult(toAuthResponse(accessToken, cred), rotated.rawToken());
    }

    @Transactional
    public void logout(String rawRefreshToken) {
        refreshTokenService.revokeByRawToken(rawRefreshToken);
    }

    @Transactional(readOnly = true)
    public AuthUserSummary getCurrentUser(AuthPrincipal principal) {
        AuthCredential cred = credentialRepository.findById(principal.userId())
            .orElseThrow(() -> new AuthApiException(HttpStatus.NOT_FOUND, "Not Found", "Account not found."));
        return new AuthUserSummary(cred.getId(), cred.getEmail(), cred.getRole(), cred.getStatus());
    }

    private AuthResult issueTokens(AuthCredential cred, String userAgent) {
        String accessToken = jwtTokenService.generateAccessToken(cred.getId(), cred.getEmail(), cred.getRole());
        var refresh = refreshTokenService.issue(cred.getId(), userAgent);
        return new AuthResult(toAuthResponse(accessToken, cred), refresh.rawToken());
    }

    private AuthResponse toAuthResponse(String accessToken, AuthCredential cred) {
        return new AuthResponse(
            accessToken,
            "Bearer",
            jwtTokenService.accessTokenExpiresInSeconds(),
            new AuthUserSummary(cred.getId(), cred.getEmail(), cred.getRole(), cred.getStatus())
        );
    }
}
