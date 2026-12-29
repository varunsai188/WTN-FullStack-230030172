package edu.learnsphere.events.certificate;

import java.math.BigDecimal;

/**
 * Published by certificate-service after verifying 100% lesson completion and all mandatory assessments passed.
 */
public record CertificateIssuedEvent(
    String certificateId,
    String certificateCode,
    String studentId,
    String studentName,
    String courseId,
    String courseTitle,
    BigDecimal finalGrade
) {
    public static final String EVENT_TYPE = "CertificateIssued";
    public static final int VERSION = 1;
}
