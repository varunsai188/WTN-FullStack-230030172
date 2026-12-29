package edu.learnsphere.certificate.client;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;

import static org.junit.jupiter.api.Assertions.*;

class InternalServiceSignerTest {

    @Test
    void signsWithUniqueNonceBodyHashAndFailsClosedWhenSecretBlank() {
        InternalServiceSigner unconfigured = new InternalServiceSigner("certificate-service", "");
        assertFalse(unconfigured.isConfigured());
        assertThrows(IllegalStateException.class, () -> unconfigured.signHeaders("GET", "/internal/v1/enrollments/status", "a=1", new byte[0]));

        InternalServiceSigner signer = new InternalServiceSigner("certificate-service", "dedicated-cert-secret-1234567890");
        assertTrue(signer.isConfigured());

        HttpHeaders h1 = new HttpHeaders();
        signer.signHeaders("GET", "/internal/v1/enrollments/status", "studentId=s1&courseId=c1", new byte[0]).accept(h1);
        HttpHeaders h2 = new HttpHeaders();
        signer.signHeaders("GET", "/internal/v1/enrollments/status", "studentId=s1&courseId=c1", new byte[0]).accept(h2);

        assertEquals("certificate-service", h1.getFirst(InternalServiceSigner.HEADER_SERVICE_NAME));
        assertNotNull(h1.getFirst(InternalServiceSigner.HEADER_SERVICE_NONCE));
        assertNotEquals(h1.getFirst(InternalServiceSigner.HEADER_SERVICE_NONCE), h2.getFirst(InternalServiceSigner.HEADER_SERVICE_NONCE));
        assertEquals("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
            h1.getFirst(InternalServiceSigner.HEADER_SERVICE_BODY_HASH));
        assertNotNull(h1.getFirst(InternalServiceSigner.HEADER_SERVICE_SIGNATURE));
    }
}
