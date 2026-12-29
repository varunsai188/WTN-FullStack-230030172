package edu.learnsphere.auth.controller;

import edu.learnsphere.auth.config.AuthProperties;
import edu.learnsphere.auth.dto.AuthResponse;
import edu.learnsphere.auth.dto.AuthUserSummary;
import edu.learnsphere.auth.dto.LoginRequest;
import edu.learnsphere.auth.dto.RegisterRequest;
import edu.learnsphere.auth.service.AuthService;
import edu.learnsphere.security.AuthPrincipal;
import edu.learnsphere.security.JwtTokenService;
import edu.learnsphere.security.RsaKeyUtils;
import edu.learnsphere.security.SecurityConstants;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.Duration;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/auth")
@Tag(name = "Authentication", description = "Registration, login, RS256 JWT access tokens, refresh token rotation, and logout")
public class AuthController {

    private final AuthService authService;
    private final AuthProperties properties;
    private final JwtTokenService jwtTokenService;

    public AuthController(AuthService authService, AuthProperties properties, JwtTokenService jwtTokenService) {
        this.authService = authService;
        this.properties = properties;
        this.jwtTokenService = jwtTokenService;
    }

    @PostMapping("/register")
    @Operation(summary = "Register a new STUDENT account", description = "Public registration always assigns the STUDENT role server-side.")
    public ResponseEntity<AuthResponse> register(
        @Valid @RequestBody RegisterRequest request,
        HttpServletRequest httpRequest
    ) {
        var result = authService.register(request, httpRequest.getHeader(HttpHeaders.USER_AGENT));
        return ResponseEntity.status(HttpStatus.CREATED)
            .header(HttpHeaders.SET_COOKIE, buildRefreshCookie(result.refreshTokenRaw(), properties.getRefreshTokenTtl()).toString())
            .body(result.response());
    }

    @PostMapping("/login")
    @Operation(summary = "Authenticate and receive access JWT + HttpOnly refresh cookie")
    public ResponseEntity<AuthResponse> login(
        @Valid @RequestBody LoginRequest request,
        HttpServletRequest httpRequest
    ) {
        var result = authService.login(request, httpRequest.getHeader(HttpHeaders.USER_AGENT));
        return ResponseEntity.ok()
            .header(HttpHeaders.SET_COOKIE, buildRefreshCookie(result.refreshTokenRaw(), properties.getRefreshTokenTtl()).toString())
            .body(result.response());
    }

    @PostMapping("/refresh")
    @Operation(summary = "Rotate HttpOnly refresh token and issue a new access JWT")
    public ResponseEntity<AuthResponse> refresh(HttpServletRequest httpRequest) {
        String rawRefresh = extractRefreshCookie(httpRequest);
        var result = authService.refresh(rawRefresh, httpRequest.getHeader(HttpHeaders.USER_AGENT));
        return ResponseEntity.ok()
            .header(HttpHeaders.SET_COOKIE, buildRefreshCookie(result.refreshTokenRaw(), properties.getRefreshTokenTtl()).toString())
            .body(result.response());
    }

    @PostMapping("/logout")
    @Operation(summary = "Revoke refresh token and clear authentication cookie")
    public ResponseEntity<Void> logout(HttpServletRequest httpRequest) {
        String rawRefresh = extractRefreshCookie(httpRequest);
        authService.logout(rawRefresh);
        return ResponseEntity.noContent()
            .header(HttpHeaders.SET_COOKIE, buildRefreshCookie("", Duration.ZERO).toString())
            .build();
    }

    @GetMapping("/me")
    @Operation(summary = "Return the currently authenticated account summary")
    public ResponseEntity<AuthUserSummary> me(@AuthenticationPrincipal AuthPrincipal principal) {
        return ResponseEntity.ok(authService.getCurrentUser(principal));
    }

    @GetMapping("/public-key")
    @Operation(summary = "Expose RSA public key PEM for gateway and downstream RS256 verification")
    public ResponseEntity<Map<String, String>> publicKey() {
        return ResponseEntity.ok(Map.of(
            "issuer", jwtTokenService.issuer(),
            "algorithm", "RS256",
            "publicKeyPem", RsaKeyUtils.toPublicKeyPem(jwtTokenService.publicKey())
        ));
    }

    private ResponseCookie buildRefreshCookie(String value, Duration maxAge) {
        return ResponseCookie.from(SecurityConstants.REFRESH_TOKEN_COOKIE, value)
            .httpOnly(true)
            .secure(properties.isCookieSecure())
            .sameSite(properties.getCookieSameSite())
            .path(SecurityConstants.REFRESH_COOKIE_PATH)
            .maxAge(maxAge)
            .build();
    }

    private String extractRefreshCookie(HttpServletRequest request) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) return null;
        for (Cookie cookie : cookies) {
            if (SecurityConstants.REFRESH_TOKEN_COOKIE.equals(cookie.getName())) {
                return cookie.getValue();
            }
        }
        return null;
    }
}
