package edu.learnsphere.assessment.controller;

import edu.learnsphere.assessment.dto.AssessmentDtos.AssessmentEligibilityDto;
import edu.learnsphere.assessment.service.AssessmentService;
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
@RequestMapping("/internal/v1/assessments")
public class InternalAssessmentController {

    private final AssessmentService assessmentService;

    public InternalAssessmentController(AssessmentService assessmentService) {
        this.assessmentService = assessmentService;
    }

    @GetMapping("/eligibility")
    public ResponseEntity<AssessmentEligibilityDto> eligibilityForStudent(
        @RequestParam String studentId,
        @RequestParam String courseId
    ) {
        return ResponseEntity.ok(assessmentService.checkEligibilityForStudent(courseId, studentId));
    }
}
