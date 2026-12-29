package edu.learnsphere.enrollment.config;

import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.SimpleTransactionStatus;
import org.springframework.transaction.support.TransactionTemplate;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Map;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class InternalServiceAuthAndCorrelationTest {

    private static final String CERT_SECRET = "test-cert-service-dedicated-secret-0123456789";
    private static final String OTHER_SECRET = "test-other-service-isolated-secret-9876543210";

    private TransactionTemplate noopTx() {
        PlatformTransactionManager tm = new PlatformTransactionManager() {
            @Override public SimpleTransactionStatus getTransaction(TransactionDefinition def) { return new SimpleTransactionStatus(); }
            @Override public void commit(org.springframework.transaction.TransactionStatus status) {}
            @Override public void rollback(org.springframework.transaction.TransactionStatus status) {}
        };
        return new TransactionTemplate(tm);
    }

    private MockHttpServletRequest signedRequest(String secret, String serviceName, long ts, String nonce, String method, String path, String query, byte[] body) {
        MockHttpServletRequest req = new MockHttpServletRequest(method, path);
        req.setQueryString(query);
        if (body != null && body.length > 0) req.setContent(body);
        String bodyHash = InternalServiceAuthFilter.sha256Hex(body == null ? new byte[0] : body);
        String sig = InternalServiceAuthFilter.sign(secret, serviceName, ts, nonce, method, path, query, body);
        req.addHeader(InternalServiceAuthFilter.HEADER_SERVICE_NAME, serviceName);
        req.addHeader(InternalServiceAuthFilter.HEADER_SERVICE_TIMESTAMP, String.valueOf(ts));
        req.addHeader(InternalServiceAuthFilter.HEADER_SERVICE_NONCE, nonce);
        req.addHeader(InternalServiceAuthFilter.HEADER_SERVICE_BODY_HASH, bodyHash);
        req.addHeader(InternalServiceAuthFilter.HEADER_SERVICE_SIGNATURE, sig);
        return req;
    }

    @Test
    void acceptsValidSignedRequestAndRejectsReplayedNonce() throws Exception {
        InternalServiceNonceRepository repo = mock(InternalServiceNonceRepository.class);
        when(repo.insertNonce(any(), any(), any(), any()))
            .thenReturn(1)
            .thenThrow(new DataIntegrityViolationException("Duplicate nonce PK"));

        InternalServiceAuthFilter filter = new InternalServiceAuthFilter(
            Map.of("certificate-service", CERT_SECRET, "other-service", OTHER_SECRET),
            Set.of("certificate-service"), 60L, repo, noopTx()
        );
        long ts = Instant.now().getEpochSecond();
        String query = "studentId=s1&courseId=c1";

        MockHttpServletResponse res1 = new MockHttpServletResponse();
        filter.doFilter(signedRequest(CERT_SECRET, "certificate-service", ts, "nonce-unique-123456", "GET", "/internal/v1/enrollments/status", query, new byte[0]), res1, new MockFilterChain());
        assertEquals(200, res1.getStatus());

        // Exact replay -> 401
        MockHttpServletResponse res2 = new MockHttpServletResponse();
        filter.doFilter(signedRequest(CERT_SECRET, "certificate-service", ts, "nonce-unique-123456", "GET", "/internal/v1/enrollments/status", query, new byte[0]), res2, new MockFilterChain());
        assertEquals(401, res2.getStatus());
    }

    @Test
    void rejectsExpiredMissingSecretUnauthorizedImpersonationWrongMethodPathQueryAndBody() throws Exception {
        InternalServiceNonceRepository repo = mock(InternalServiceNonceRepository.class);
        InternalServiceAuthFilter filter = new InternalServiceAuthFilter(
            Map.of("certificate-service", CERT_SECRET, "other-service", OTHER_SECRET),
            Set.of("certificate-service"), 60L, repo, noopTx()
        );
        long ts = Instant.now().getEpochSecond();
        String path = "/internal/v1/enrollments/status";
        String query = "studentId=s1&courseId=c1";

        // 1. Missing dedicated secret -> 401 fail closed
        InternalServiceAuthFilter noKey = new InternalServiceAuthFilter(Map.of(), Set.of("certificate-service"), 60L, repo, noopTx());
        MockHttpServletResponse r0 = new MockHttpServletResponse();
        noKey.doFilter(signedRequest(CERT_SECRET, "certificate-service", ts, "nonce-nokey-123456", "GET", path, query, new byte[0]), r0, new MockFilterChain());
        assertEquals(401, r0.getStatus());

        // 2. Expired timestamp (> 60s) -> 401
        MockHttpServletResponse r1 = new MockHttpServletResponse();
        filter.doFilter(signedRequest(CERT_SECRET, "certificate-service", ts - 120, "nonce-exp-12345678", "GET", path, query, new byte[0]), r1, new MockFilterChain());
        assertEquals(401, r1.getStatus());

        // 3. Unauthorized caller -> 403
        MockHttpServletResponse r2 = new MockHttpServletResponse();
        filter.doFilter(signedRequest(OTHER_SECRET, "other-service", ts, "nonce-unauth-123456", "GET", path, query, new byte[0]), r2, new MockFilterChain());
        assertEquals(403, r2.getStatus());

        // 4. Cross-service impersonation (other-service secret claiming certificate-service) -> 401
        MockHttpServletResponse r3 = new MockHttpServletResponse();
        filter.doFilter(signedRequest(OTHER_SECRET, "certificate-service", ts, "nonce-imp-12345678", "GET", path, query, new byte[0]), r3, new MockFilterChain());
        assertEquals(401, r3.getStatus());

        // 5. Mutated query string -> 401
        MockHttpServletRequest mutatedQuery = signedRequest(CERT_SECRET, "certificate-service", ts, "nonce-q-1234567890", "GET", path, query, new byte[0]);
        mutatedQuery.setQueryString("studentId=victim&courseId=c1");
        MockHttpServletResponse r4 = new MockHttpServletResponse();
        filter.doFilter(mutatedQuery, r4, new MockFilterChain());
        assertEquals(401, r4.getStatus());

        // 6. Wrong HTTP method -> 401
        MockHttpServletRequest wrongMethod = signedRequest(CERT_SECRET, "certificate-service", ts, "nonce-m-1234567890", "GET", path, query, new byte[0]);
        wrongMethod.setMethod("POST");
        MockHttpServletResponse r5 = new MockHttpServletResponse();
        filter.doFilter(wrongMethod, r5, new MockFilterChain());
        assertEquals(401, r5.getStatus());

        // 7. Wrong path -> 401
        MockHttpServletRequest wrongPath = signedRequest(CERT_SECRET, "certificate-service", ts, "nonce-p-1234567890", "GET", path, query, new byte[0]);
        wrongPath.setRequestURI("/internal/v1/enrollments/other");
        MockHttpServletResponse r6 = new MockHttpServletResponse();
        filter.doFilter(wrongPath, r6, new MockFilterChain());
        assertEquals(401, r6.getStatus());

        // 8. Mutated body hash -> 401
        byte[] signedBody = "{\"ok\":true}".getBytes(StandardCharsets.UTF_8);
        MockHttpServletRequest mutatedBody = signedRequest(CERT_SECRET, "certificate-service", ts, "nonce-b-1234567890", "POST", path, "", signedBody);
        mutatedBody.setContent("{\"ok\":false}".getBytes(StandardCharsets.UTF_8));
        MockHttpServletResponse r7 = new MockHttpServletResponse();
        filter.doFilter(mutatedBody, r7, new MockFilterChain());
        assertEquals(401, r7.getStatus());

        // Invalid signatures must NEVER pollute the nonce table!
        verify(repo, never()).insertNonce(any(), any(), any(), any());
    }

    @Test
    void correlationIdPropagatesSanitizesAndClearsMdc() throws Exception {
        CorrelationIdFilter filter = new CorrelationIdFilter();

        MockHttpServletRequest valid = new MockHttpServletRequest("GET", "/api/v1/enrollments/me");
        valid.addHeader(CorrelationIdFilter.HEADER_NAME, "corr-abc-123");
        MockHttpServletResponse res1 = new MockHttpServletResponse();
        filter.doFilter(valid, res1, (req, res) -> assertEquals("corr-abc-123", org.slf4j.MDC.get(CorrelationIdFilter.MDC_KEY)));
        assertEquals("corr-abc-123", res1.getHeader(CorrelationIdFilter.HEADER_NAME));
        assertNull(org.slf4j.MDC.get(CorrelationIdFilter.MDC_KEY));

        MockHttpServletRequest invalid = new MockHttpServletRequest("GET", "/api/v1/enrollments/me");
        invalid.addHeader(CorrelationIdFilter.HEADER_NAME, "bad\r\ninjection");
        MockHttpServletResponse res2 = new MockHttpServletResponse();
        filter.doFilter(invalid, res2, new MockFilterChain());
        assertNotNull(res2.getHeader(CorrelationIdFilter.HEADER_NAME));
        assertNotEquals("bad\r\ninjection", res2.getHeader(CorrelationIdFilter.HEADER_NAME));
        assertNull(org.slf4j.MDC.get(CorrelationIdFilter.MDC_KEY));
    }
}
