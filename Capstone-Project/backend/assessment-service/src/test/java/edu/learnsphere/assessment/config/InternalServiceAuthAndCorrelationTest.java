package edu.learnsphere.assessment.config;

import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.SimpleTransactionStatus;
import org.springframework.transaction.support.TransactionTemplate;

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

    private MockHttpServletRequest signedRequest(String secret, String serviceName, long ts, String nonce, String method, String path, String query) {
        MockHttpServletRequest req = new MockHttpServletRequest(method, path);
        req.setQueryString(query);
        String bodyHash = InternalServiceAuthFilter.sha256Hex(new byte[0]);
        String sig = InternalServiceAuthFilter.sign(secret, serviceName, ts, nonce, method, path, query, new byte[0]);
        req.addHeader(InternalServiceAuthFilter.HEADER_SERVICE_NAME, serviceName);
        req.addHeader(InternalServiceAuthFilter.HEADER_SERVICE_TIMESTAMP, String.valueOf(ts));
        req.addHeader(InternalServiceAuthFilter.HEADER_SERVICE_NONCE, nonce);
        req.addHeader(InternalServiceAuthFilter.HEADER_SERVICE_BODY_HASH, bodyHash);
        req.addHeader(InternalServiceAuthFilter.HEADER_SERVICE_SIGNATURE, sig);
        return req;
    }

    @Test
    void acceptsValidRequestRejectsReplayExpiredAndImpersonation() throws Exception {
        InternalServiceNonceRepository repo = mock(InternalServiceNonceRepository.class);
        when(repo.insertNonce(any(), any(), any(), any()))
            .thenReturn(1)
            .thenThrow(new DataIntegrityViolationException("Duplicate nonce PK"));

        InternalServiceAuthFilter filter = new InternalServiceAuthFilter(
            Map.of("certificate-service", CERT_SECRET, "other-service", OTHER_SECRET),
            Set.of("certificate-service"), 60L, repo, noopTx()
        );
        long ts = Instant.now().getEpochSecond();
        String path = "/internal/v1/assessments/eligibility";
        String query = "studentId=stu-1&courseId=c-1";

        MockHttpServletResponse ok = new MockHttpServletResponse();
        filter.doFilter(signedRequest(CERT_SECRET, "certificate-service", ts, "nonce-assess-valid-1", "GET", path, query), ok, new MockFilterChain());
        assertEquals(200, ok.getStatus());

        // Replay -> 401
        MockHttpServletResponse replay = new MockHttpServletResponse();
        filter.doFilter(signedRequest(CERT_SECRET, "certificate-service", ts, "nonce-assess-valid-1", "GET", path, query), replay, new MockFilterChain());
        assertEquals(401, replay.getStatus());

        // Expired -> 401
        MockHttpServletResponse exp = new MockHttpServletResponse();
        filter.doFilter(signedRequest(CERT_SECRET, "certificate-service", ts - 120, "nonce-assess-exp-002", "GET", path, query), exp, new MockFilterChain());
        assertEquals(401, exp.getStatus());

        // Impersonation using other service key -> 401
        MockHttpServletResponse imp = new MockHttpServletResponse();
        filter.doFilter(signedRequest(OTHER_SECRET, "certificate-service", ts, "nonce-assess-imp-003", "GET", path, query), imp, new MockFilterChain());
        assertEquals(401, imp.getStatus());

        // Unauthorized caller -> 403
        MockHttpServletResponse unauth = new MockHttpServletResponse();
        filter.doFilter(signedRequest(OTHER_SECRET, "other-service", ts, "nonce-assess-unauth4", "GET", path, query), unauth, new MockFilterChain());
        assertEquals(403, unauth.getStatus());
    }

    @Test
    void correlationIdIsGeneratedWhenMissingAndAlwaysCleared() throws Exception {
        CorrelationIdFilter filter = new CorrelationIdFilter();
        MockHttpServletResponse res = new MockHttpServletResponse();
        filter.doFilter(new MockHttpServletRequest("GET", "/api/v1/assessments/submissions/me"), res,
            (req, r) -> assertNotNull(org.slf4j.MDC.get(CorrelationIdFilter.MDC_KEY)));
        assertNotNull(res.getHeader(CorrelationIdFilter.HEADER_NAME));
        assertNull(org.slf4j.MDC.get(CorrelationIdFilter.MDC_KEY));
    }
}
