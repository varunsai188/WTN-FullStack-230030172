package edu.learnsphere.course.config;

import edu.learnsphere.security.JwtTokenService;
import edu.learnsphere.security.RsaKeyUtils;
import edu.learnsphere.security.servlet.JwtAuthenticationFilter;
import edu.learnsphere.security.servlet.RestAccessDeniedHandler;
import edu.learnsphere.security.servlet.RestAuthenticationEntryPoint;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

import java.security.KeyPair;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    private static final Logger log = LoggerFactory.getLogger(SecurityConfig.class);

    @Bean
    public JwtTokenService jwtTokenService(
        @Value("${learnsphere.security.public-key:}") String publicKeyPem,
        @Value("${learnsphere.security.issuer:learnsphere-auth}") String issuer,
        @Value("${learnsphere.security.allow-ephemeral-keys-in-dev:false}") boolean allowEphemeral
    ) {
        if (publicKeyPem != null && !publicKeyPem.isBlank()) {
            return JwtTokenService.verifierOnly(RsaKeyUtils.loadPublicKey(publicKeyPem), issuer);
        }
        if (allowEphemeral) {
            KeyPair kp = RsaKeyUtils.generateEphemeralKeyPair();
            log.warn("DEV ONLY: Generated ephemeral verifier key in course-service. Set JWT_PUBLIC_KEY matching auth-service.");
            return JwtTokenService.verifierOnly(kp.getPublic(), issuer);
        }
        throw new IllegalStateException("JWT_PUBLIC_KEY must be configured for course-service.");
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http, JwtTokenService jwtTokenService) throws Exception {
        http
            .csrf(AbstractHttpConfigurer::disable)
            .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .exceptionHandling(eh -> eh
                .authenticationEntryPoint(new RestAuthenticationEntryPoint())
                .accessDeniedHandler(new RestAccessDeniedHandler())
            )
            .authorizeHttpRequests(auth -> auth
                .requestMatchers(HttpMethod.GET, "/api/v1/courses/mine").authenticated()
                .requestMatchers(HttpMethod.GET,
                    "/api/v1/courses",
                    "/api/v1/courses/{id}",
                    "/api/v1/categories",
                    "/actuator/health",
                    "/actuator/info",
                    "/v3/api-docs/**",
                    "/swagger-ui/**",
                    "/swagger-ui.html"
                ).permitAll()
                .anyRequest().authenticated()
            )
            .addFilterBefore(new JwtAuthenticationFilter(jwtTokenService), UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }
}
