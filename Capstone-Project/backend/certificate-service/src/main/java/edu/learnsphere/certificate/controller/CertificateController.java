package edu.learnsphere.certificate.controller;

import edu.learnsphere.certificate.dto.CertificateDtos.*;
import edu.learnsphere.certificate.service.CertificateService;
import edu.learnsphere.security.AuthPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/certificates")
@Tag(name = "Certificates", description = "Certificate issuance, public verification, and admin revocation audit")
public class CertificateController {

    private final CertificateService service;

    public CertificateController(CertificateService service) {
        this.service = service;
    }

    @PostMapping("/issue")
    @PreAuthorize("hasRole('STUDENT')")
    @Operation(summary = "Issue a certificate (requires 100% lessons and all mandatory assessments passed)")
    public ResponseEntity<CertificateDto> issue(
        @Valid @RequestBody IssueCertificateRequest req,
        @AuthenticationPrincipal AuthPrincipal principal,
        @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String auth
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.issue(req, principal, auth));
    }

    @GetMapping("/me")
    @PreAuthorize("hasRole('STUDENT')")
    @Operation(summary = "List authenticated student's certificates")
    public ResponseEntity<List<CertificateDto>> listMine(@AuthenticationPrincipal AuthPrincipal principal) {
        return ResponseEntity.ok(service.listMine(principal));
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "List all issued certificates (ADMIN)")
    public ResponseEntity<List<CertificateDto>> listAll() {
        return ResponseEntity.ok(service.listAllAdmin());
    }

    @GetMapping("/verify/{code}")
    @Operation(summary = "Publicly verify a certificate by its verification code")
    public ResponseEntity<CertificateVerificationDto> verify(@PathVariable String code) {
        return ResponseEntity.ok(service.verifyByCode(code));
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Revoke or restore a certificate with audit log (ADMIN)")
    public ResponseEntity<CertificateDto> updateStatus(
        @PathVariable String id,
        @Valid @RequestBody UpdateCertificateStatusRequest req,
        @AuthenticationPrincipal AuthPrincipal principal
    ) {
        return ResponseEntity.ok(service.updateStatus(id, req, principal));
    }
}
