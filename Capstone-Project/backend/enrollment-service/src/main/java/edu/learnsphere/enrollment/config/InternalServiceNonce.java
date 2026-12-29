package edu.learnsphere.enrollment.config;

import jakarta.persistence.*;
import java.io.Serializable;
import java.time.Instant;
import java.util.Objects;

@Entity
@Table(name = "internal_service_nonces")
@IdClass(InternalServiceNonce.PK.class)
public class InternalServiceNonce {

    public static class PK implements Serializable {
        private String serviceName;
        private String nonce;
        public PK() {}
        public PK(String serviceName, String nonce) {
            this.serviceName = serviceName;
            this.nonce = nonce;
        }
        @Override public boolean equals(Object o) {
            if (this == o) return true;
            if (!(o instanceof PK pk)) return false;
            return Objects.equals(serviceName, pk.serviceName) && Objects.equals(nonce, pk.nonce);
        }
        @Override public int hashCode() { return Objects.hash(serviceName, nonce); }
    }

    @Id @Column(name = "service_name", length = 64) private String serviceName;
    @Id @Column(name = "nonce", length = 128) private String nonce;
    @Column(name = "expires_at", nullable = false) private Instant expiresAt;
    @Column(name = "created_at", nullable = false, updatable = false) private Instant createdAt;

    @PrePersist void onCreate() { if (createdAt == null) createdAt = Instant.now(); }

    public String getServiceName() { return serviceName; }
    public void setServiceName(String serviceName) { this.serviceName = serviceName; }
    public String getNonce() { return nonce; }
    public void setNonce(String nonce) { this.nonce = nonce; }
    public Instant getExpiresAt() { return expiresAt; }
    public void setExpiresAt(Instant expiresAt) { this.expiresAt = expiresAt; }
}
