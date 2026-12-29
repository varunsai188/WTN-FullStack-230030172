package edu.learnsphere.enrollment.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ReadListener;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletInputStream;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.filter.OncePerRequestFilter;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.io.BufferedReader;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.*;
import java.util.regex.Pattern;

/**
 * Hardened HMAC-SHA256 internal S2S authentication filter for /internal/v1/**.
 * Canonical string (v2, newline-delimited to eliminate colon-injection):
 *   serviceName + "\n" + epochSeconds + "\n" + nonce + "\n" + method + "\n" + path + "\n" + queryString + "\n" + bodySha256Hex
 *
 * Security controls:
 * - Isolated per-service secret lookup (sharing another service's key cannot impersonate certificate-service).
 * - Allowlist check before cryptographic verification.
 * - Constant-time signature and body-hash comparison (MessageDigest.isEqual).
 * - Narrow replay window (default +-60s) PLUS atomic DB-backed one-time nonce consumption (PK constraint).
 * - Signature & body hash verified BEFORE consuming nonce so invalid requests cannot pollute the nonce table.
 * - Fails closed when any key, header, nonce, timestamp, body hash, or signature is missing/invalid.
 */
public class InternalServiceAuthFilter extends OncePerRequestFilter {

    public static final String HEADER_SERVICE_NAME = "X-Service-Name";
    public static final String HEADER_SERVICE_TIMESTAMP = "X-Service-Timestamp";
    public static final String HEADER_SERVICE_NONCE = "X-Service-Nonce";
    public static final String HEADER_SERVICE_BODY_HASH = "X-Service-Body-Hash";
    public static final String HEADER_SERVICE_SIGNATURE = "X-Service-Signature";
    public static final String INTERNAL_AUTHORITY = "ROLE_INTERNAL_SERVICE";

    private static final Pattern SAFE_SERVICE_NAME = Pattern.compile("^[a-z0-9-]{2,64}$");
    private static final Pattern SAFE_NONCE = Pattern.compile("^[A-Za-z0-9._-]{16,128}$");
    private static final Pattern HEX_SHA256 = Pattern.compile("^[0-9a-f]{64}$");
    private static final int MAX_BODY_BYTES = 1024 * 1024; // 1 MiB safety cap

    private static final Logger log = LoggerFactory.getLogger(InternalServiceAuthFilter.class);
    private final Map<String, String> serviceKeys;
    private final Set<String> allowedServices;
    private final long maxSkewSeconds;
    private final InternalServiceNonceRepository nonceRepository;
    private final TransactionTemplate txTemplate;

    public InternalServiceAuthFilter(
        Map<String, String> serviceKeys,
        Set<String> allowedServices,
        long maxSkewSeconds,
        InternalServiceNonceRepository nonceRepository,
        TransactionTemplate txTemplate
    ) {
        this.serviceKeys = serviceKeys == null ? Map.of() : Map.copyOf(serviceKeys);
        this.allowedServices = allowedServices == null ? Set.of() : Set.copyOf(allowedServices);
        this.maxSkewSeconds = maxSkewSeconds;
        this.nonceRepository = nonceRepository;
        this.txTemplate = txTemplate;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !request.getRequestURI().startsWith("/internal/v1/");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
        throws ServletException, IOException {
        String serviceName = trimOrEmpty(req.getHeader(HEADER_SERVICE_NAME));
        String tsHeader = trimOrEmpty(req.getHeader(HEADER_SERVICE_TIMESTAMP));
        String nonce = trimOrEmpty(req.getHeader(HEADER_SERVICE_NONCE));
        String bodyHashHeader = trimOrEmpty(req.getHeader(HEADER_SERVICE_BODY_HASH));
        String sigHeader = trimOrEmpty(req.getHeader(HEADER_SERVICE_SIGNATURE));

        if (serviceName.isEmpty() || tsHeader.isEmpty() || nonce.isEmpty() || bodyHashHeader.isEmpty() || sigHeader.isEmpty()) {
            reject(res, HttpServletResponse.SC_UNAUTHORIZED, "Missing internal service authentication headers.");
            return;
        }
        if (!SAFE_SERVICE_NAME.matcher(serviceName).matches()) {
            reject(res, HttpServletResponse.SC_BAD_REQUEST, "Malformed service identity header.");
            return;
        }
        if (!SAFE_NONCE.matcher(nonce).matches()) {
            reject(res, HttpServletResponse.SC_BAD_REQUEST, "Malformed service nonce header.");
            return;
        }
        if (!HEX_SHA256.matcher(bodyHashHeader).matches() || sigHeader.length() > 128) {
            reject(res, HttpServletResponse.SC_BAD_REQUEST, "Malformed signature or body hash header.");
            return;
        }
        if (!allowedServices.contains(serviceName)) {
            reject(res, HttpServletResponse.SC_FORBIDDEN, "Service is not authorized to access this internal endpoint.");
            return;
        }

        String secret = trimOrEmpty(serviceKeys.get(serviceName));
        if (secret.isEmpty()) {
            log.warn("Rejected internal request {} for service={} because its dedicated secret is not configured.", req.getRequestURI(), serviceName);
            reject(res, HttpServletResponse.SC_UNAUTHORIZED, "Internal service credential is not configured.");
            return;
        }

        long epochSeconds;
        try {
            epochSeconds = Long.parseLong(tsHeader);
        } catch (NumberFormatException ex) {
            reject(res, HttpServletResponse.SC_UNAUTHORIZED, "Invalid internal service timestamp.");
            return;
        }
        Instant now = Instant.now();
        if (Math.abs(now.getEpochSecond() - epochSeconds) > maxSkewSeconds) {
            reject(res, HttpServletResponse.SC_UNAUTHORIZED, "Internal service request timestamp expired.");
            return;
        }

        byte[] bodyBytes = req.getInputStream().readNBytes(MAX_BODY_BYTES + 1);
        if (bodyBytes.length > MAX_BODY_BYTES) {
            reject(res, HttpServletResponse.SC_REQUEST_ENTITY_TOO_LARGE, "Internal request body exceeds maximum size.");
            return;
        }
        String actualBodyHash = sha256Hex(bodyBytes);
        if (!MessageDigest.isEqual(actualBodyHash.getBytes(StandardCharsets.US_ASCII), bodyHashHeader.getBytes(StandardCharsets.US_ASCII))) {
            reject(res, HttpServletResponse.SC_UNAUTHORIZED, "Internal request body hash mismatch.");
            return;
        }

        String query = req.getQueryString() == null ? "" : req.getQueryString();
        String canonical = canonical(serviceName, epochSeconds, nonce, req.getMethod(), req.getRequestURI(), query, actualBodyHash);
        byte[] expectedSig = hmacSha256(secret, canonical);
        byte[] providedSig;
        try {
            providedSig = Base64.getDecoder().decode(sigHeader);
        } catch (IllegalArgumentException ex) {
            reject(res, HttpServletResponse.SC_UNAUTHORIZED, "Malformed internal service signature.");
            return;
        }
        if (!MessageDigest.isEqual(expectedSig, providedSig)) {
            reject(res, HttpServletResponse.SC_UNAUTHORIZED, "Invalid internal service signature.");
            return;
        }

        // Signature is authentic; atomically consume one-time nonce to block replay attacks.
        if (!consumeNonceAtomically(serviceName, nonce, now)) {
            log.warn("Rejected replayed internal request service={} path={} noncePresent=true", serviceName, req.getRequestURI());
            reject(res, HttpServletResponse.SC_UNAUTHORIZED, "Replayed internal service nonce rejected.");
            return;
        }

        var auth = new UsernamePasswordAuthenticationToken(
            serviceName, null, List.of(new SimpleGrantedAuthority(INTERNAL_AUTHORITY))
        );
        SecurityContextHolder.getContext().setAuthentication(auth);
        try {
            chain.doFilter(new CachedBodyHttpServletRequest(req, bodyBytes), res);
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    private boolean consumeNonceAtomically(String serviceName, String nonce, Instant now) {
        try {
            Boolean accepted = txTemplate.execute(status -> {
                nonceRepository.deleteExpired(now);
                nonceRepository.insertNonce(serviceName, nonce, now.plusSeconds(maxSkewSeconds * 2), now);
                return Boolean.TRUE;
            });
            return Boolean.TRUE.equals(accepted);
        } catch (DataIntegrityViolationException ex) {
            return false;
        }
    }

    public static String canonical(String serviceName, long epochSeconds, String nonce, String method, String path, String query, String bodyHashHex) {
        return serviceName + "\n" + epochSeconds + "\n" + nonce + "\n"
            + method.toUpperCase(Locale.ROOT) + "\n" + path + "\n"
            + (query == null ? "" : query) + "\n" + bodyHashHex;
    }

    public static String sign(String secret, String serviceName, long epochSeconds, String nonce, String method, String path, String query, byte[] body) {
        String bodyHash = sha256Hex(body == null ? new byte[0] : body);
        return Base64.getEncoder().encodeToString(hmacSha256(secret, canonical(serviceName, epochSeconds, nonce, method, path, query, bodyHash)));
    }

    public static String sha256Hex(byte[] bytes) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(bytes == null ? new byte[0] : bytes);
            return HexFormat.of().formatHex(digest);
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to compute SHA-256", ex);
        }
    }

    private static byte[] hmacSha256(String secret, String data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            return mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to compute HMAC-SHA256", ex);
        }
    }

    private void reject(HttpServletResponse res, int status, String detail) throws IOException {
        res.setStatus(status);
        res.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        res.getWriter().write("{\"title\":\"Internal Auth Error\",\"status\":" + status + ",\"detail\":\"" + detail + "\"}");
    }

    private static String trimOrEmpty(String s) {
        return s == null ? "" : s.trim();
    }

    private static final class CachedBodyHttpServletRequest extends HttpServletRequestWrapper {
        private final byte[] body;
        CachedBodyHttpServletRequest(HttpServletRequest req, byte[] body) {
            super(req);
            this.body = body;
        }
        @Override public ServletInputStream getInputStream() {
            ByteArrayInputStream bais = new ByteArrayInputStream(body);
            return new ServletInputStream() {
                @Override public boolean isFinished() { return bais.available() == 0; }
                @Override public boolean isReady() { return true; }
                @Override public void setReadListener(ReadListener listener) {}
                @Override public int read() { return bais.read(); }
            };
        }
        @Override public BufferedReader getReader() {
            return new BufferedReader(new InputStreamReader(getInputStream(), StandardCharsets.UTF_8));
        }
    }
}
