package edu.learnsphere.security;

public final class SecurityConstants {

    public static final String AUTHORIZATION_HEADER = "Authorization";
    public static final String BEARER_PREFIX = "Bearer ";
    public static final String REFRESH_TOKEN_COOKIE = "ls_refresh_token";
    public static final String REFRESH_COOKIE_PATH = "/api/v1/auth";

    public static final String HEADER_USER_ID = "X-User-Id";
    public static final String HEADER_USER_ROLE = "X-User-Role";
    public static final String HEADER_USER_EMAIL = "X-User-Email";

    public static final String CLAIM_EMAIL = "email";
    public static final String CLAIM_ROLE = "role";

    public static final String DEFAULT_ISSUER = "learnsphere-auth";

    private SecurityConstants() {
    }
}
