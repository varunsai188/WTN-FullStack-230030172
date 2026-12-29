package edu.learnsphere.certificate.client;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

@Component
public class AssessmentServiceClient {

    private static final Logger log = LoggerFactory.getLogger(AssessmentServiceClient.class);
    private final RestClient restClient;
    private final InternalServiceSigner signer;

    public record AssessmentEligibility(
        String courseId, boolean eligible, BigDecimal finalGrade, List<String> missingItems
    ) {}

    public AssessmentServiceClient(
        @Value("${learnsphere.clients.assessment-service-url:http://localhost:8086}") String baseUrl,
        InternalServiceSigner signer
    ) {
        this.restClient = RestClient.builder().baseUrl(baseUrl).build();
        this.signer = signer;
    }

    public Optional<AssessmentEligibility> checkEligibility(String courseId, String bearerToken) {
        try {
            AssessmentEligibility res = restClient.get()
                .uri("/api/v1/assessments/eligibility/{courseId}", courseId)
                .header(HttpHeaders.AUTHORIZATION, bearerToken)
                .retrieve()
                .body(AssessmentEligibility.class);
            return Optional.ofNullable(res);
        } catch (Exception e) {
            log.warn("Unable to query assessment eligibility for course {}: {}", courseId, e.getMessage());
            return Optional.empty();
        }
    }

    /** Internal HMAC-signed S2S lookup used by Kafka background eligibility rechecks. */
    public Optional<AssessmentEligibility> checkEligibilityForStudent(String studentId, String courseId) {
        if (!signer.isConfigured()) {
            log.warn("INTERNAL_SERVICE_SECRET not configured; failing closed on internal assessment check.");
            return Optional.empty();
        }
        String path = "/internal/v1/assessments/eligibility";
        try {
            java.net.URI uri = org.springframework.web.util.UriComponentsBuilder.fromPath(path)
                .queryParam("studentId", studentId)
                .queryParam("courseId", courseId)
                .build()
                .encode()
                .toUri();
            AssessmentEligibility res = restClient.get()
                .uri(uri.toString())
                .headers(signer.signHeaders("GET", path, uri.getRawQuery(), new byte[0]))
                .retrieve()
                .body(AssessmentEligibility.class);
            return Optional.ofNullable(res);
        } catch (Exception e) {
            log.warn("Unable to perform internal assessment eligibility check for course {}: {}", courseId, e.getMessage());
            return Optional.empty();
        }
    }
}
