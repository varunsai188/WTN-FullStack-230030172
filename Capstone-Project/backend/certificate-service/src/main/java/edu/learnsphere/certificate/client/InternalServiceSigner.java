package edu.learnsphere.certificate.client;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Component;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Locale;
import java.util.function.Consumer;

/**
 * Signs internal service-to-service requests with HMAC-SHA256 (v2) using INTERNAL_CERT_SERVICE_SECRET.
 * Canonical string:
 *   serviceName + "\n" + epochSeconds + "\n" + nonce + "\n" + method + "\n" + path + "\n" + queryString + "\n" + bodySha256Hex
 */
@Component
public class InternalServiceSigner {

    public static final String HEADER_SERVICE_NAME = "X-Service-Name";
    public static final String HEADER_SERVICE_TIMESTAMP = "X-Service-Timestamp";
    public static final String HEADER_SERVICE_NONCE = "X-Service-Nonce";
    public static final String HEADER_SERVICE_BODY_HASH = "X-Service-Body-Hash";
    public static final String HEADER_SERVICE_SIGNATURE = "X-Service-Signature";

    private static final SecureRandom RANDOM = new SecureRandom();
    private final String serviceName;
    private final String secret;

    public InternalServiceSigner(
        @Value("${spring.application.name:certificate-service}") String serviceName,
        @Value("${learnsphere.security.internal-service-secret:}") String secret
    ) {
        this.serviceName = serviceName;
        this.secret = secret == null ? "" : secret.trim();
    }

    public boolean isConfigured() {
        return !secret.isBlank();
    }

    public Consumer<HttpHeaders> signHeaders(String method, String path, String queryString, byte[] body) {
        if (secret.isBlank()) {
            throw new IllegalStateException("INTERNAL_CERT_SERVICE_SECRET is not configured for certificate-service.");
        }
        long ts = Instant.now().getEpochSecond();
        String nonce = generateNonce();
        String bodyHash = sha256Hex(body == null ? new byte[0] : body);
        String canonical = serviceName + "\n" + ts + "\n" + nonce + "\n"
            + method.toUpperCase(Locale.ROOT) + "\n" + path + "\n"
            + (queryString == null ? "" : queryString) + "\n" + bodyHash;
        String sig = hmacSha256Base64(secret, canonical);
        return headers -> {
            headers.set(HEADER_SERVICE_NAME, serviceName);
            headers.set(HEADER_SERVICE_TIMESTAMP, String.valueOf(ts));
            headers.set(HEADER_SERVICE_NONCE, nonce);
            headers.set(HEADER_SERVICE_BODY_HASH, bodyHash);
            headers.set(HEADER_SERVICE_SIGNATURE, sig);
        };
    }

    private static String generateNonce() {
        byte[] bytes = new byte[18]; // 24 Base64URL chars (>= 16 required)
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private static String sha256Hex(byte[] bytes) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to compute SHA-256", ex);
        }
    }

    private static String hmacSha256Base64(String secret, String data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            return Base64.getEncoder().encodeToString(mac.doFinal(data.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to sign internal request", ex);
        }
    }
}
