package edu.learnsphere.enrollment.client;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;

import java.util.Optional;

@Component
public class CourseServiceClient {

    private static final Logger log = LoggerFactory.getLogger(CourseServiceClient.class);
    private final RestClient restClient;

    public record CourseSummary(String id, String title, String instructorId, String status) {}

    public CourseServiceClient(@Value("${learnsphere.clients.course-service-url:http://localhost:8083}") String baseUrl) {
        this.restClient = RestClient.builder().baseUrl(baseUrl).build();
    }

    public Optional<CourseSummary> getCourse(String courseId, String bearerToken) {
        try {
            RestClient.RequestHeadersSpec<?> req = restClient.get().uri("/api/v1/courses/{id}", courseId);
            if (bearerToken != null && !bearerToken.isBlank()) {
                req = req.header(HttpHeaders.AUTHORIZATION, bearerToken);
            }
            return Optional.ofNullable(req.retrieve().body(CourseSummary.class));
        } catch (HttpClientErrorException.NotFound e) {
            return Optional.empty();
        } catch (Exception e) {
            log.warn("Unable to query course-service for course {}: {}", courseId, e.getMessage());
            return Optional.empty();
        }
    }
}
