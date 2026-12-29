package edu.learnsphere.enrollment.client;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Component
public class ContentServiceClient {

    private static final Logger log = LoggerFactory.getLogger(ContentServiceClient.class);
    private final RestClient restClient;

    public record CourseStats(String courseId, int sectionCount, int totalLessons, int totalDurationMinutes) {}

    public ContentServiceClient(@Value("${learnsphere.clients.content-service-url:http://localhost:8084}") String baseUrl) {
        this.restClient = RestClient.builder().baseUrl(baseUrl).build();
    }

    public int getTotalLessons(String courseId) {
        try {
            CourseStats stats = restClient.get()
                .uri("/api/v1/content/courses/{courseId}/stats", courseId)
                .retrieve()
                .body(CourseStats.class);
            return stats != null ? stats.totalLessons() : 0;
        } catch (Exception e) {
            log.warn("Unable to query content-service stats for course {}: {}", courseId, e.getMessage());
            return 0;
        }
    }
}
