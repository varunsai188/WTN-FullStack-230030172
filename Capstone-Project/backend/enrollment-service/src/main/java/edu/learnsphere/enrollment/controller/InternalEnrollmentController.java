package edu.learnsphere.enrollment.controller;

import edu.learnsphere.enrollment.dto.EnrollmentDtos.EnrollmentStatusDto;
import edu.learnsphere.enrollment.service.EnrollmentService;
import io.swagger.v3.oas.annotations.Hidden;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Internal service-to-service endpoint protected by InternalServiceAuthFilter (HMAC-SHA256).
 * Not routed through api-gateway.
 */
@Hidden
@RestController
@RequestMapping("/internal/v1/enrollments")
public class InternalEnrollmentController {

    private final EnrollmentService enrollmentService;

    public InternalEnrollmentController(EnrollmentService enrollmentService) {
        this.enrollmentService = enrollmentService;
    }

    @GetMapping("/status")
    public ResponseEntity<EnrollmentStatusDto> statusForStudent(
        @RequestParam String studentId,
        @RequestParam String courseId
    ) {
        return ResponseEntity.ok(enrollmentService.getStatusForStudent(studentId, courseId));
    }
}
