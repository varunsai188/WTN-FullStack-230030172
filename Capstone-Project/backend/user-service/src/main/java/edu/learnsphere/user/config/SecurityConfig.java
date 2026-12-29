package edu.learnsphere.user.config;

import edu.learnsphere.security.JwtTokenService;
import edu.learnsphere.security.RsaKeyUtils;
import edu.learnsphere.security.servlet.JwtAuthenticationFilter;
import edu.learnsphere.security.servlet.RestAccessDeniedHandler;
import edu.learnsphere.security.servlet.RestAuthenticationEntryPoint;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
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
import java.security.PublicKey;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
@EnableConfigurationProperties(UserSecurityProperties.class)
public class SecurityConfig {

    private static final Logger log = LoggerFactory.getLogger(SecurityConfig.class);

    @Bean
    public JwtTokenService jwtTokenService(UserSecurityProperties props) {
        if (props.getPublicKey() != null && !props.getPublicKey().isBlank()) {
            PublicKey publicKey = RsaKeyUtils.loadPublicKey(props.getPublicKey());
            log.info("Loaded configured RSA public key for JWT verification in user-service");
            return JwtTokenService.verifierOnly(publicKey, props.getIssuer());
        }
        if (props.isAllowEphemeralKeysInDev()) {
            KeyPair kp = RsaKeyUtils.generateEphemeralKeyPair();
            log.warn("DEV ONLY: No JWT_PUBLIC_KEY set; generated ephemeral verifier key. Set JWT_PUBLIC_KEY matching auth-service for live cross-service verification.");
            return JwtTokenService.verifierOnly(kp.getPublic(), props.getIssuer());
        }
        throw new IllegalStateException("JWT_PUBLIC_KEY must be configured for user-service.");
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
                .requestMatchers(HttpMethod.GET,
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
