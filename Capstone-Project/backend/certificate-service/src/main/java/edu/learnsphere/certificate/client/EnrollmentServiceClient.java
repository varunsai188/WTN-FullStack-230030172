package edu.learnsphere.certificate.client;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.math.BigDecimal;
import java.util.Optional;

@Component
public class EnrollmentServiceClient {

    private static final Logger log = LoggerFactory.getLogger(EnrollmentServiceClient.class);
    private final RestClient restClient;
    private final InternalServiceSigner signer;

    public record EnrollmentStatus(
        boolean enrolled, String enrollmentId, String status,
        BigDecimal progressPercent, String courseTitle, String instructorId
    ) {}

    public EnrollmentServiceClient(
        @Value("${learnsphere.clients.enrollment-service-url:http://localhost:8085}") String baseUrl,
        InternalServiceSigner signer
    ) {
        this.restClient = RestClient.builder().baseUrl(baseUrl).build();
        this.signer = signer;
    }

    public Optional<EnrollmentStatus> getStatus(String courseId, String bearerToken) {
        try {
            EnrollmentStatus res = restClient.get()
                .uri(b -> b.path("/api/v1/enrollments/status").queryParam("courseId", courseId).build())
                .header(HttpHeaders.AUTHORIZATION, bearerToken)
                .retrieve()
                .body(EnrollmentStatus.class);
            return Optional.ofNullable(res);
        } catch (Exception e) {
            log.warn("Unable to query enrollment status for course {}: {}", courseId, e.getMessage());
            return Optional.empty();
        }
    }

    /** Internal HMAC-signed S2S lookup used by Kafka background eligibility rechecks. */
    public Optional<EnrollmentStatus> getStatusForStudent(String studentId, String courseId) {
        if (!signer.isConfigured()) {
            log.warn("INTERNAL_SERVICE_SECRET not configured; failing closed on internal enrollment check.");
            return Optional.empty();
        }
        String path = "/internal/v1/enrollments/status";
        try {
            java.net.URI uri = org.springframework.web.util.UriComponentsBuilder.fromPath(path)
                .queryParam("studentId", studentId)
                .queryParam("courseId", courseId)
                .build()
                .encode()
                .toUri();
            EnrollmentStatus res = restClient.get()
                .uri(uri.toString())
                .headers(signer.signHeaders("GET", path, uri.getRawQuery(), new byte[0]))
                .retrieve()
                .body(EnrollmentStatus.class);
            return Optional.ofNullable(res);
        } catch (Exception e) {
            log.warn("Unable to perform internal enrollment check for course {}: {}", courseId, e.getMessage());
            return Optional.empty();
        }
    }
}
