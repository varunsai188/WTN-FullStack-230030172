package edu.learnsphere.security;

import edu.learnsphere.security.exception.InvalidTokenException;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.KeyFactory;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.PrivateKey;
import java.security.PublicKey;
import java.security.spec.PKCS8EncodedKeySpec;
import java.security.spec.X509EncodedKeySpec;
import java.util.Base64;

/**
 * Loads RSA PKCS#8 private keys and X.509 public keys from PEM strings or file paths.
 * Never embeds hardcoded production keys.
 */
public final class RsaKeyUtils {

    private RsaKeyUtils() {
    }

    public static KeyPair generateEphemeralKeyPair() {
        try {
            KeyPairGenerator generator = KeyPairGenerator.getInstance("RSA");
            generator.initialize(2048);
            return generator.generateKeyPair();
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to generate ephemeral RSA key pair", ex);
        }
    }

    public static PrivateKey loadPrivateKey(String pemOrBase64OrPath) {
        try {
            String pem = resolveContent(pemOrBase64OrPath);
            byte[] der = decodePem(pem, "PRIVATE KEY");
            PKCS8EncodedKeySpec spec = new PKCS8EncodedKeySpec(der);
            return KeyFactory.getInstance("RSA").generatePrivate(spec);
        } catch (Exception ex) {
            throw new InvalidTokenException("Failed to load RSA private key", ex);
        }
    }

    public static PublicKey loadPublicKey(String pemOrBase64OrPath) {
        try {
            String pem = resolveContent(pemOrBase64OrPath);
            byte[] der = decodePem(pem, "PUBLIC KEY");
            X509EncodedKeySpec spec = new X509EncodedKeySpec(der);
            return KeyFactory.getInstance("RSA").generatePublic(spec);
        } catch (Exception ex) {
            throw new InvalidTokenException("Failed to load RSA public key", ex);
        }
    }

    public static String toPublicKeyPem(PublicKey publicKey) {
        String encoded = Base64.getMimeEncoder(64, "\n".getBytes(StandardCharsets.UTF_8))
            .encodeToString(publicKey.getEncoded());
        return "-----BEGIN PUBLIC KEY-----\n" + encoded + "\n-----END PUBLIC KEY-----";
    }

    private static String resolveContent(String value) throws Exception {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException("Key material must not be blank");
        }
        String trimmed = value.trim();
        if (trimmed.contains("-----BEGIN")) {
            return trimmed.replace("\\n", "\n");
        }
        if (trimmed.startsWith("file:")) {
            return Files.readString(Path.of(trimmed.substring(5)), StandardCharsets.UTF_8);
        }
        Path possiblePath = Path.of(trimmed);
        if (Files.exists(possiblePath) && Files.isRegularFile(possiblePath)) {
            return Files.readString(possiblePath, StandardCharsets.UTF_8);
        }
        // Treat as Base64-encoded PEM text
        byte[] decoded = Base64.getDecoder().decode(trimmed);
        String asText = new String(decoded, StandardCharsets.UTF_8);
        if (asText.contains("-----BEGIN")) {
            return asText;
        }
        return Base64.getEncoder().encodeToString(decoded);
    }

    private static byte[] decodePem(String pem, String label) {
        String cleaned = pem
            .replace("-----BEGIN " + label + "-----", "")
            .replace("-----END " + label + "-----", "")
            .replaceAll("\\s+", "");
        return Base64.getDecoder().decode(cleaned);
    }
}
