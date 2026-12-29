package edu.learnsphere.user.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "learnsphere.security")
public class UserSecurityProperties {

    private String issuer = "learnsphere-auth";
    private String publicKey = "";
    private String authPublicKeyUrl = "http://localhost:8081/api/v1/auth/public-key";
    private boolean allowEphemeralKeysInDev = false;

    public String getIssuer() { return issuer; }
    public void setIssuer(String issuer) { this.issuer = issuer; }
    public String getPublicKey() { return publicKey; }
    public void setPublicKey(String publicKey) { this.publicKey = publicKey; }
    public String getAuthPublicKeyUrl() { return authPublicKeyUrl; }
    public void setAuthPublicKeyUrl(String authPublicKeyUrl) { this.authPublicKeyUrl = authPublicKeyUrl; }
    public boolean isAllowEphemeralKeysInDev() { return allowEphemeralKeysInDev; }
    public void setAllowEphemeralKeysInDev(boolean allowEphemeralKeysInDev) { this.allowEphemeralKeysInDev = allowEphemeralKeysInDev; }
}
