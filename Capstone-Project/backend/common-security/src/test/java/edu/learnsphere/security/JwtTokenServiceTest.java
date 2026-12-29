package edu.learnsphere.security;

import edu.learnsphere.security.exception.InvalidTokenException;
import edu.learnsphere.security.exception.TokenExpiredException;
import org.junit.jupiter.api.Test;

import java.security.KeyPair;
import java.security.PublicKey;
import java.time.Duration;

import static org.junit.jupiter.api.Assertions.*;

class JwtTokenServiceTest {

    @Test
    void shouldGenerateAndValidateRs256AccessToken() {
        KeyPair kp = RsaKeyUtils.generateEphemeralKeyPair();
        JwtTokenService signer = new JwtTokenService(kp.getPrivate(), kp.getPublic(), "learnsphere-auth", Duration.ofMinutes(15));
        JwtTokenService verifier = JwtTokenService.verifierOnly(kp.getPublic(), "learnsphere-auth");

        String token = signer.generateAccessToken("usr-42", "student@learnsphere.edu", UserRole.STUDENT);
        JwtClaims claims = verifier.parseAndValidate(token);

        assertEquals("usr-42", claims.userId());
        assertEquals("student@learnsphere.edu", claims.email());
        assertEquals(UserRole.STUDENT, claims.role());
        assertEquals("learnsphere-auth", claims.issuer());
        assertTrue(claims.toPrincipal().isStudent());
        assertFalse(claims.toPrincipal().isAdmin());
    }

    @Test
    void shouldRejectExpiredToken() throws Exception {
        KeyPair kp = RsaKeyUtils.generateEphemeralKeyPair();
        JwtTokenService signer = new JwtTokenService(kp.getPrivate(), kp.getPublic(), "learnsphere-auth", Duration.ofMillis(-1000));
        String token = signer.generateAccessToken("usr-1", "a@b.com", UserRole.STUDENT);

        assertThrows(TokenExpiredException.class, () -> signer.parseAndValidate(token));
    }

    @Test
    void shouldRejectTokenSignedByDifferentKey() {
        KeyPair kp1 = RsaKeyUtils.generateEphemeralKeyPair();
        KeyPair kp2 = RsaKeyUtils.generateEphemeralKeyPair();
        JwtTokenService signer = new JwtTokenService(kp1.getPrivate(), kp1.getPublic(), "learnsphere-auth", Duration.ofMinutes(15));
        JwtTokenService wrongVerifier = JwtTokenService.verifierOnly(kp2.getPublic(), "learnsphere-auth");

        String token = signer.generateAccessToken("usr-1", "a@b.com", UserRole.ADMIN);
        assertThrows(InvalidTokenException.class, () -> wrongVerifier.parseAndValidate(token));
    }

    @Test
    void shouldRoundTripPublicKeyPem() {
        KeyPair kp = RsaKeyUtils.generateEphemeralKeyPair();
        String pem = RsaKeyUtils.toPublicKeyPem(kp.getPublic());
        PublicKey loaded = RsaKeyUtils.loadPublicKey(pem);
        assertEquals(kp.getPublic(), loaded);
    }

    @Test
    void shouldBlockVerifierOnlyFromSigning() {
        KeyPair kp = RsaKeyUtils.generateEphemeralKeyPair();
        JwtTokenService verifier = JwtTokenService.verifierOnly(kp.getPublic(), "learnsphere-auth");
        assertThrows(IllegalStateException.class, () -> verifier.generateAccessToken("u", "e@x.com", UserRole.STUDENT));
    }
}
