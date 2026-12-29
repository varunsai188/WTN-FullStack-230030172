package edu.learnsphere.events.certificate;

/**
 * Published by certificate-service when an administrator revokes an issued certificate.
 */
public record CertificateRevokedEvent(
    String certificateId,
    String certificateCode,
    String studentId,
    String courseId,
    String courseTitle,
    String revokedBy,
    String reason
) {
    public static final String EVENT_TYPE = "CertificateRevoked";
    public static final int VERSION = 1;
}
