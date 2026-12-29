package edu.learnsphere.content.client;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Component
public class EnrollmentServiceClient {

    private static final Logger log = LoggerFactory.getLogger(EnrollmentServiceClient.class);
    private final RestClient restClient;

    public record EnrollmentCheckResponse(boolean enrolled) {}

    public EnrollmentServiceClient(@Value("${learnsphere.clients.enrollment-service-url:http://localhost:8085}") String baseUrl) {
        this.restClient = RestClient.builder().baseUrl(baseUrl).build();
    }

    public boolean isStudentEnrolled(String courseId, String bearerToken) {
        if (bearerToken == null || bearerToken.isBlank()) {
            return false;
        }
        try {
            EnrollmentCheckResponse res = restClient.get()
                .uri(uriBuilder -> uriBuilder.path("/api/v1/enrollments/check").queryParam("courseId", courseId).build())
                .header(HttpHeaders.AUTHORIZATION, bearerToken)
                .retrieve()
                .body(EnrollmentCheckResponse.class);
            return res != null && res.enrolled();
        } catch (Exception e) {
            log.warn("Unable to verify enrollment for course {}: {}", courseId, e.getMessage());
            return false;
        }
    }
}
