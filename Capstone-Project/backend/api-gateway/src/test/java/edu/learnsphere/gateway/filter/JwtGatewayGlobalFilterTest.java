package edu.learnsphere.gateway.filter;

import edu.learnsphere.security.JwtTokenService;
import edu.learnsphere.security.RsaKeyUtils;
import edu.learnsphere.security.SecurityConstants;
import edu.learnsphere.security.UserRole;
import org.junit.jupiter.api.Test;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.http.HttpStatus;
import org.springframework.mock.http.server.reactive.MockServerHttpRequest;
import org.springframework.mock.web.server.MockServerWebExchange;
import reactor.core.publisher.Mono;

import java.security.KeyPair;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.*;

class JwtGatewayGlobalFilterTest {

    private final KeyPair keys = RsaKeyUtils.generateEphemeralKeyPair();
    private final JwtTokenService tokenService = new JwtTokenService(keys.getPrivate(), keys.getPublic(), "learnsphere-auth", Duration.ofMinutes(15));
    private final JwtGatewayGlobalFilter filter = new JwtGatewayGlobalFilter(tokenService);

    @Test
    void shouldAllowPublicLoginEndpointWithoutToken() {
        MockServerWebExchange exchange = MockServerWebExchange.from(MockServerHttpRequest.post("/api/v1/auth/login"));
        GatewayFilterChain chain = ex -> Mono.empty();

        filter.filter(exchange, chain).block();
        assertNull(exchange.getResponse().getStatusCode());
    }

    @Test
    void shouldRejectProtectedRouteWithoutToken() {
        MockServerWebExchange exchange = MockServerWebExchange.from(MockServerHttpRequest.get("/api/v1/users/me"));
        GatewayFilterChain chain = ex -> Mono.empty();

        filter.filter(exchange, chain).block();
        assertEquals(HttpStatus.UNAUTHORIZED, exchange.getResponse().getStatusCode());
    }

    @Test
    void shouldStripSpoofedHeadersAndForwardVerifiedJwtClaims() {
        String jwt = tokenService.generateAccessToken("stu-42", "student@learnsphere.edu", UserRole.STUDENT);
        MockServerWebExchange exchange = MockServerWebExchange.from(
            MockServerHttpRequest.get("/api/v1/users/me")
                .header(SecurityConstants.AUTHORIZATION_HEADER, "Bearer " + jwt)
                .header(SecurityConstants.HEADER_USER_ROLE, "ADMIN")
                .header(SecurityConstants.HEADER_USER_ID, "spoofed")
        );

        AtomicReference<MockServerWebExchange> forwarded = new AtomicReference<>();
        GatewayFilterChain chain = ex -> {
            assertEquals("stu-42", ex.getRequest().getHeaders().getFirst(SecurityConstants.HEADER_USER_ID));
            assertEquals("STUDENT", ex.getRequest().getHeaders().getFirst(SecurityConstants.HEADER_USER_ROLE));
            assertEquals("student@learnsphere.edu", ex.getRequest().getHeaders().getFirst(SecurityConstants.HEADER_USER_EMAIL));
            return Mono.empty();
        };

        filter.filter(exchange, chain).block();
        assertNull(exchange.getResponse().getStatusCode());
    }

    @Test
    void shouldAllowPublicGetCatalogAndVerificationEndpointsWithoutToken() {
        List<String> publicGets = List.of(
            "/api/v1/courses",
            "/api/v1/courses/course-123",
            "/api/v1/categories",
            "/api/v1/content/courses/course-123/curriculum",
            "/api/v1/content/courses/course-123/stats",
            "/api/v1/certificates/verify/LS-2026-ABC123",
            "/api/v1/feedback/course/course-123",
            "/api/v1/public/testimonials"
        );
        GatewayFilterChain chain = ex -> Mono.empty();
        for (String path : publicGets) {
            MockServerWebExchange exchange = MockServerWebExchange.from(MockServerHttpRequest.get(path));
            filter.filter(exchange, chain).block();
            assertNull(exchange.getResponse().getStatusCode(), "Expected public GET allowed for " + path);
        }
    }

    @Test
    void shouldProtectCoursesMineAndAllWriteOperations() {
        GatewayFilterChain chain = ex -> Mono.empty();

        MockServerWebExchange mine = MockServerWebExchange.from(MockServerHttpRequest.get("/api/v1/courses/mine"));
        filter.filter(mine, chain).block();
        assertEquals(HttpStatus.UNAUTHORIZED, mine.getResponse().getStatusCode());

        MockServerWebExchange createCourse = MockServerWebExchange.from(MockServerHttpRequest.post("/api/v1/courses"));
        filter.filter(createCourse, chain).block();
        assertEquals(HttpStatus.UNAUTHORIZED, createCourse.getResponse().getStatusCode());

        MockServerWebExchange deleteCourse = MockServerWebExchange.from(MockServerHttpRequest.delete("/api/v1/courses/course-123"));
        filter.filter(deleteCourse, chain).block();
        assertEquals(HttpStatus.UNAUTHORIZED, deleteCourse.getResponse().getStatusCode());

        MockServerWebExchange adminCourses = MockServerWebExchange.from(MockServerHttpRequest.get("/api/v1/admin/courses"));
        filter.filter(adminCourses, chain).block();
        assertEquals(HttpStatus.UNAUTHORIZED, adminCourses.getResponse().getStatusCode());

        MockServerWebExchange createCategory = MockServerWebExchange.from(MockServerHttpRequest.post("/api/v1/categories"));
        filter.filter(createCategory, chain).block();
        assertEquals(HttpStatus.UNAUTHORIZED, createCategory.getResponse().getStatusCode());
    }
}
