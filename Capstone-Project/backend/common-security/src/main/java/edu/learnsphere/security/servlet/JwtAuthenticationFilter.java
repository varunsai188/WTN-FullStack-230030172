package edu.learnsphere.security.servlet;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.learnsphere.security.AuthPrincipal;
import edu.learnsphere.security.JwtClaims;
import edu.learnsphere.security.JwtTokenService;
import edu.learnsphere.security.SecurityConstants;
import edu.learnsphere.security.exception.InvalidTokenException;
import edu.learnsphere.security.exception.TokenExpiredException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Instant;
import java.util.List;
import java.util.Map;

/**
 * Servlet JWT authentication filter verifying RS256 Bearer tokens and populating SecurityContext.
 */
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final JwtTokenService jwtTokenService;
    private final ObjectMapper objectMapper = new ObjectMapper();

    public JwtAuthenticationFilter(JwtTokenService jwtTokenService) {
        this.jwtTokenService = jwtTokenService;
    }

    @Override
    protected void doFilterInternal(
        HttpServletRequest request,
        HttpServletResponse response,
        FilterChain filterChain
    ) throws ServletException, IOException {
        String header = request.getHeader(SecurityConstants.AUTHORIZATION_HEADER);
        if (header == null || !header.startsWith(SecurityConstants.BEARER_PREFIX)) {
            filterChain.doFilter(request, response);
            return;
        }

        String token = header.substring(SecurityConstants.BEARER_PREFIX.length()).trim();
        try {
            JwtClaims claims = jwtTokenService.parseAndValidate(token);
            AuthPrincipal principal = claims.toPrincipal();
            var authority = new SimpleGrantedAuthority(principal.role().authority());
            var auth = new UsernamePasswordAuthenticationToken(principal, null, List.of(authority));
            SecurityContextHolder.getContext().setAuthentication(auth);
            filterChain.doFilter(request, response);
        } catch (TokenExpiredException ex) {
            writeUnauthorized(request, response, "Access token has expired.");
        } catch (InvalidTokenException ex) {
            writeUnauthorized(request, response, "Invalid access token.");
        }
    }

    private void writeUnauthorized(HttpServletRequest request, HttpServletResponse response, String detail)
        throws IOException {
        SecurityContextHolder.clearContext();
        response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        objectMapper.writeValue(response.getOutputStream(), Map.of(
            "title", "Unauthorized",
            "status", 401,
            "detail", detail,
            "instance", request.getRequestURI(),
            "timestamp", Instant.now().toString()
        ));
    }
}
