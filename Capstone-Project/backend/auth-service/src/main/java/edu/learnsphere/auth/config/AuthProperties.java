package edu.learnsphere.auth.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;

@ConfigurationProperties(prefix = "learnsphere.auth")
public class AuthProperties {

    private String issuer = "learnsphere-auth";
    private Duration accessTokenTtl = Duration.ofMinutes(15);
    private Duration refreshTokenTtl = Duration.ofDays(7);
    private String privateKey = "";
    private String publicKey = "";
    private boolean allowEphemeralKeysInDev = false;
    private boolean cookieSecure = false;
    private String cookieSameSite = "Lax";
    private int maxFailedAttempts = 5;
    private Duration lockoutDuration = Duration.ofMinutes(15);
    private String bootstrapAdminEmail = "";
    private String bootstrapAdminPassword = "";

    public String getIssuer() { return issuer; }
    public void setIssuer(String issuer) { this.issuer = issuer; }
    public Duration getAccessTokenTtl() { return accessTokenTtl; }
    public void setAccessTokenTtl(Duration accessTokenTtl) { this.accessTokenTtl = accessTokenTtl; }
    public Duration getRefreshTokenTtl() { return refreshTokenTtl; }
    public void setRefreshTokenTtl(Duration refreshTokenTtl) { this.refreshTokenTtl = refreshTokenTtl; }
    public String getPrivateKey() { return privateKey; }
    public void setPrivateKey(String privateKey) { this.privateKey = privateKey; }
    public String getPublicKey() { return publicKey; }
    public void setPublicKey(String publicKey) { this.publicKey = publicKey; }
    public boolean isAllowEphemeralKeysInDev() { return allowEphemeralKeysInDev; }
    public void setAllowEphemeralKeysInDev(boolean allowEphemeralKeysInDev) { this.allowEphemeralKeysInDev = allowEphemeralKeysInDev; }
    public boolean isCookieSecure() { return cookieSecure; }
    public void setCookieSecure(boolean cookieSecure) { this.cookieSecure = cookieSecure; }
    public String getCookieSameSite() { return cookieSameSite; }
    public void setCookieSameSite(String cookieSameSite) { this.cookieSameSite = cookieSameSite; }
    public int getMaxFailedAttempts() { return maxFailedAttempts; }
    public void setMaxFailedAttempts(int maxFailedAttempts) { this.maxFailedAttempts = maxFailedAttempts; }
    public Duration getLockoutDuration() { return lockoutDuration; }
    public void setLockoutDuration(Duration lockoutDuration) { this.lockoutDuration = lockoutDuration; }
    public String getBootstrapAdminEmail() { return bootstrapAdminEmail; }
    public void setBootstrapAdminEmail(String bootstrapAdminEmail) { this.bootstrapAdminEmail = bootstrapAdminEmail; }
    public String getBootstrapAdminPassword() { return bootstrapAdminPassword; }
    public void setBootstrapAdminPassword(String bootstrapAdminPassword) { this.bootstrapAdminPassword = bootstrapAdminPassword; }
}
