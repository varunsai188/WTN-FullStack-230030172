package edu.learnsphere.auth.service;

import edu.learnsphere.auth.config.AuthProperties;
import edu.learnsphere.auth.entity.RefreshToken;
import edu.learnsphere.auth.exception.AuthApiException;
import edu.learnsphere.auth.repository.RefreshTokenRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.UUID;

/**
 * Manages cryptographically random opaque refresh tokens.
 * Stores ONLY SHA-256 hashes in MySQL; performs strict rotation and reuse
 * detection.
 */
@Service
public class RefreshTokenService {

    public record IssuedRefreshToken(String rawToken, RefreshToken entity) {
    }

    private final RefreshTokenRepository repository;
    private final AuthProperties properties;
    private final SecureRandom secureRandom = new SecureRandom();

    public RefreshTokenService(RefreshTokenRepository repository, AuthProperties properties) {
        this.repository = repository;
        this.properties = properties;
    }

    @Transactional
    public IssuedRefreshToken issue(String userId, String userAgent) {
        byte[] bytes = new byte[32];
        secureRandom.nextBytes(bytes);
        String raw = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);

        RefreshToken entity = new RefreshToken();
        entity.setId(UUID.randomUUID().toString());
        entity.setUserId(userId);
        entity.setTokenHash(sha256Hex(raw));
        entity.setExpiresAt(Instant.now().plus(properties.getRefreshTokenTtl()));
        entity.setRevoked(false);
        entity.setUserAgent(truncate(userAgent, 255));
        return new IssuedRefreshToken(raw, repository.save(entity));
    }

    @Transactional
    public IssuedRefreshToken rotate(String rawToken, String userAgent) {
        if (rawToken == null || rawToken.isBlank()) {
            throw new AuthApiException(HttpStatus.UNAUTHORIZED, "Unauthorized", "Refresh token is missing.");
        }
        String hash = sha256Hex(rawToken);
        RefreshToken existing = repository.findByTokenHash(hash)
                .orElseThrow(
                        () -> new AuthApiException(HttpStatus.UNAUTHORIZED, "Unauthorized", "Invalid refresh token."));

        if (existing.isRevoked()) {
            // Token reuse detected: revoke every active session for this user as a
            // precaution.
            repository.revokeAllByUserId(existing.getUserId());
            throw new AuthApiException(
                    HttpStatus.UNAUTHORIZED,
                    "Token Reuse Detected",
                    "Refresh token has already been revoked. Please sign in again.");
        }

        if (existing.getExpiresAt().isBefore(Instant.now())) {
            existing.setRevoked(true);
            repository.save(existing);
            throw new AuthApiException(HttpStatus.UNAUTHORIZED, "Token Expired", "Refresh token has expired.");
        }

        IssuedRefreshToken next = issue(existing.getUserId(), userAgent);
        existing.setRevoked(true);
        existing.setReplacedById(next.entity().getId());
        repository.save(existing);
        return next;
    }

    @Transactional
    public void revokeByRawToken(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            return;
        }
        repository.findByTokenHash(sha256Hex(rawToken)).ifPresent(token -> {
            token.setRevoked(true);
            repository.save(token);
        });
    }

    @Transactional
    public int revokeAllForUser(String userId) {
        return repository.revokeAllByUserId(userId);
    }

    public static String sha256Hex(String value) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (Exception ex) {
            throw new IllegalStateException("SHA-256 unavailable", ex);
        }
    }

    private String truncate(String s, int max) {
        if (s == null)
            return null;
        return s.length() <= max ? s : s.substring(0, max);
    }
}
