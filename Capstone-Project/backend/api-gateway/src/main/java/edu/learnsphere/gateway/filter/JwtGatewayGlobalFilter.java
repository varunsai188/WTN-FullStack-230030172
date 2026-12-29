package edu.learnsphere.gateway.filter;

import edu.learnsphere.security.JwtClaims;
import edu.learnsphere.security.JwtTokenService;
import edu.learnsphere.security.SecurityConstants;
import edu.learnsphere.security.exception.InvalidTokenException;
import edu.learnsphere.security.exception.TokenExpiredException;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.core.io.buffer.DataBuffer;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import java.util.regex.Pattern;

/**
 * Edge JWT verification filter for Spring Cloud Gateway.
 * - Permits public authentication, health, OpenAPI, and method-aware public GET catalog/verification routes.
 * - Strips spoofed X-User-* headers from incoming client requests.
 * - Validates RS256 Bearer JWT and forwards verified X-User-Id, X-User-Role, X-User-Email headers.
 */
@Component
public class JwtGatewayGlobalFilter implements GlobalFilter, Ordered {

    private static final List<String> PUBLIC_PREFIXES = List.of(
        "/api/v1/auth/register",
        "/api/v1/auth/login",
        "/api/v1/auth/refresh",
        "/api/v1/auth/logout",
        "/api/v1/auth/public-key",
        "/actuator/",
        "/v3/api-docs",
        "/swagger-ui"
    );

    private static final List<Pattern> PUBLIC_GET_PATTERNS = List.of(
        Pattern.compile("^/api/v1/courses$"),
        Pattern.compile("^/api/v1/courses/(?!mine$)[^/]+$"),
        Pattern.compile("^/api/v1/categories$"),
        Pattern.compile("^/api/v1/content/courses/[^/]+/(curriculum|stats)$"),
        Pattern.compile("^/api/v1/certificates/verify/[^/]+$"),
        Pattern.compile("^/api/v1/feedback/course/[^/]+$"),
        Pattern.compile("^/api/v1/public/testimonials$")
    );

    private final JwtTokenService jwtTokenService;

    public JwtGatewayGlobalFilter(JwtTokenService jwtTokenService) {
        this.jwtTokenService = jwtTokenService;
    }

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        ServerHttpRequest original = exchange.getRequest();
        // Always strip client-supplied identity headers to prevent header spoofing.
        ServerHttpRequest sanitized = original.mutate()
            .headers(h -> {
                h.remove(SecurityConstants.HEADER_USER_ID);
                h.remove(SecurityConstants.HEADER_USER_ROLE);
                h.remove(SecurityConstants.HEADER_USER_EMAIL);
            })
            .build();

        String path = original.getURI().getPath();
        HttpMethod method = original.getMethod();
        if (method == HttpMethod.OPTIONS || isPublicPath(path) || (method == HttpMethod.GET && isPublicGetPath(path))) {
            return chain.filter(exchange.mutate().request(sanitized).build());
        }

        String authHeader = original.getHeaders().getFirst(SecurityConstants.AUTHORIZATION_HEADER);
        if (authHeader == null || !authHeader.startsWith(SecurityConstants.BEARER_PREFIX)) {
            return writeUnauthorized(exchange, path, "Missing Bearer access token.");
        }

        String token = authHeader.substring(SecurityConstants.BEARER_PREFIX.length()).trim();
        try {
            JwtClaims claims = jwtTokenService.parseAndValidate(token);
            ServerHttpRequest enriched = sanitized.mutate()
                .header(SecurityConstants.HEADER_USER_ID, claims.userId())
                .header(SecurityConstants.HEADER_USER_ROLE, claims.role().name())
                .header(SecurityConstants.HEADER_USER_EMAIL, claims.email())
                .build();
            return chain.filter(exchange.mutate().request(enriched).build());
        } catch (TokenExpiredException ex) {
            return writeUnauthorized(exchange, path, "Access token has expired.");
        } catch (InvalidTokenException ex) {
            return writeUnauthorized(exchange, path, "Invalid access token.");
        }
    }

    @Override
    public int getOrder() {
        return -100;
    }

    private boolean isPublicPath(String path) {
        return PUBLIC_PREFIXES.stream().anyMatch(path::startsWith);
    }

    private boolean isPublicGetPath(String path) {
        return PUBLIC_GET_PATTERNS.stream().anyMatch(p -> p.matcher(path).matches());
    }

    private Mono<Void> writeUnauthorized(ServerWebExchange exchange, String path, String detail) {
        exchange.getResponse().setStatusCode(HttpStatus.UNAUTHORIZED);
        exchange.getResponse().getHeaders().setContentType(MediaType.APPLICATION_PROBLEM_JSON);
        String body = """
            {"title":"Unauthorized","status":401,"detail":"%s","instance":"%s","timestamp":"%s"}"""
            .formatted(detail, path, Instant.now().toString());
        DataBuffer buffer = exchange.getResponse().bufferFactory().wrap(body.getBytes(StandardCharsets.UTF_8));
        return exchange.getResponse().writeWith(Mono.just(buffer));
    }
}
