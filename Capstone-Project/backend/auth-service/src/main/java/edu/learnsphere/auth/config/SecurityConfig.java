package edu.learnsphere.auth.config;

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
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

import java.security.KeyPair;
import java.security.PrivateKey;
import java.security.PublicKey;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
@EnableConfigurationProperties(AuthProperties.class)
public class SecurityConfig {

    private static final Logger log = LoggerFactory.getLogger(SecurityConfig.class);

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder(10);
    }

    @Bean
    public JwtTokenService jwtTokenService(AuthProperties properties) {
        String priv = properties.getPrivateKey();
        String pub = properties.getPublicKey();
        if (priv != null && !priv.isBlank() && pub != null && !pub.isBlank()) {
            PrivateKey privateKey = RsaKeyUtils.loadPrivateKey(priv);
            PublicKey publicKey = RsaKeyUtils.loadPublicKey(pub);
            log.info("Loaded configured RSA key pair for RS256 JWT signing");
            return new JwtTokenService(privateKey, publicKey, properties.getIssuer(), properties.getAccessTokenTtl());
        }
        if (properties.isAllowEphemeralKeysInDev()) {
            KeyPair kp = RsaKeyUtils.generateEphemeralKeyPair();
            log.warn("DEV ONLY: Generated ephemeral in-memory RSA-2048 key pair for JWT signing. Configure JWT_PRIVATE_KEY and JWT_PUBLIC_KEY in production.");
            return new JwtTokenService(kp.getPrivate(), kp.getPublic(), properties.getIssuer(), properties.getAccessTokenTtl());
        }
        throw new IllegalStateException("JWT_PRIVATE_KEY and JWT_PUBLIC_KEY must be configured when ephemeral dev keys are disabled.");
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
                .requestMatchers(HttpMethod.POST,
                    "/api/v1/auth/register",
                    "/api/v1/auth/login",
                    "/api/v1/auth/refresh",
                    "/api/v1/auth/logout"
                ).permitAll()
                .requestMatchers(HttpMethod.GET,
                    "/api/v1/auth/public-key",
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
