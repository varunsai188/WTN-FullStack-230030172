package edu.learnsphere.assessment.config;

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
import org.springframework.transaction.support.TransactionTemplate;

import java.security.KeyPair;
import java.util.Arrays;
import java.util.Set;
import java.util.stream.Collectors;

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
            log.warn("DEV ONLY: Generated ephemeral verifier key in assessment-service. Set JWT_PUBLIC_KEY matching auth-service.");
            return JwtTokenService.verifierOnly(kp.getPublic(), issuer);
        }
        throw new IllegalStateException("JWT_PUBLIC_KEY must be configured for assessment-service.");
    }

    @Bean
    public SecurityFilterChain securityFilterChain(
        HttpSecurity http,
        JwtTokenService jwtTokenService,
        InternalServiceSecurityProperties internalProps,
        InternalServiceNonceRepository nonceRepository,
        TransactionTemplate txTemplate
    ) throws Exception {
        Set<String> allowedServices = Arrays.stream(internalProps.getInternalAllowedServices().split(","))
            .map(String::trim).filter(s -> !s.isBlank()).collect(Collectors.toSet());
        http
            .csrf(AbstractHttpConfigurer::disable)
            .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .exceptionHandling(eh -> eh
                .authenticationEntryPoint(new RestAuthenticationEntryPoint())
                .accessDeniedHandler(new RestAccessDeniedHandler())
            )
            .authorizeHttpRequests(auth -> auth
                .requestMatchers("/internal/v1/**").hasAuthority(InternalServiceAuthFilter.INTERNAL_AUTHORITY)
                .requestMatchers(HttpMethod.GET,
                    "/actuator/health",
                    "/actuator/info",
                    "/v3/api-docs/**",
                    "/swagger-ui/**",
                    "/swagger-ui.html"
                ).permitAll()
                .anyRequest().authenticated()
            )
            .addFilterBefore(
                new InternalServiceAuthFilter(
                    internalProps.getInternalServiceKeys(),
                    allowedServices,
                    internalProps.getInternalMaxSkewSeconds(),
                    nonceRepository,
                    txTemplate
                ),
                UsernamePasswordAuthenticationFilter.class
            )
            .addFilterBefore(new JwtAuthenticationFilter(jwtTokenService), UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }
}
