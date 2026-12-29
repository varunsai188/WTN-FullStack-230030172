package edu.learnsphere.security;

import edu.learnsphere.security.exception.InvalidTokenException;
import edu.learnsphere.security.exception.TokenExpiredException;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;

import java.security.PrivateKey;
import java.security.PublicKey;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import java.util.UUID;

/**
 * RS256 JWT generation and verification service.
 * - auth-service constructs with both privateKey and publicKey (signing + verification).
 * - api-gateway and downstream services construct with publicKey only (verification only).
 */
public class JwtTokenService {

    private final PrivateKey privateKey;
    private final PublicKey publicKey;
    private final String issuer;
    private final Duration accessTokenTtl;

    public JwtTokenService(PrivateKey privateKey, PublicKey publicKey, String issuer, Duration accessTokenTtl) {
        this.privateKey = privateKey;
        this.publicKey = publicKey;
        this.issuer = issuer;
        this.accessTokenTtl = accessTokenTtl;
    }

    public static JwtTokenService verifierOnly(PublicKey publicKey, String issuer) {
        return new JwtTokenService(null, publicKey, issuer, Duration.ZERO);
    }

    public String generateAccessToken(String userId, String email, UserRole role) {
        if (privateKey == null) {
            throw new IllegalStateException("Cannot sign JWT: private key is not configured");
        }
        Instant now = Instant.now();
        Instant expiry = now.plus(accessTokenTtl);
        return Jwts.builder()
            .id(UUID.randomUUID().toString())
            .subject(userId)
            .issuer(issuer)
            .issuedAt(Date.from(now))
            .expiration(Date.from(expiry))
            .claim(SecurityConstants.CLAIM_EMAIL, email)
            .claim(SecurityConstants.CLAIM_ROLE, role.name())
            .signWith(privateKey, Jwts.SIG.RS256)
            .compact();
    }

    public JwtClaims parseAndValidate(String token) {
        if (token == null || token.isBlank()) {
            throw new InvalidTokenException("Access token is missing");
        }
        try {
            Claims claims = Jwts.parser()
                .verifyWith(publicKey)
                .requireIssuer(issuer)
                .build()
                .parseSignedClaims(token)
                .getPayload();

            String roleClaim = claims.get(SecurityConstants.CLAIM_ROLE, String.class);
            String emailClaim = claims.get(SecurityConstants.CLAIM_EMAIL, String.class);
            if (claims.getSubject() == null || roleClaim == null || emailClaim == null) {
                throw new InvalidTokenException("Access token is missing required claims");
            }
            UserRole role = UserRole.valueOf(roleClaim);
            return new JwtClaims(
                claims.getId(),
                claims.getSubject(),
                emailClaim,
                role,
                claims.getIssuer(),
                claims.getIssuedAt().toInstant(),
                claims.getExpiration().toInstant()
            );
        } catch (ExpiredJwtException ex) {
            throw new TokenExpiredException("Access token has expired", ex);
        } catch (JwtException | IllegalArgumentException ex) {
            throw new InvalidTokenException("Access token is invalid", ex);
        }
    }

    public long accessTokenExpiresInSeconds() {
        return accessTokenTtl.toSeconds();
    }

    public PublicKey publicKey() {
        return publicKey;
    }

    public String issuer() {
        return issuer;
    }
}
