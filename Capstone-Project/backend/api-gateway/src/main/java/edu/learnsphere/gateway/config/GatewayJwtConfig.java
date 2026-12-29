package edu.learnsphere.gateway.config;

import edu.learnsphere.security.JwtTokenService;
import edu.learnsphere.security.RsaKeyUtils;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.security.KeyPair;
import java.security.PublicKey;

@Configuration
public class GatewayJwtConfig {

    private static final Logger log = LoggerFactory.getLogger(GatewayJwtConfig.class);

    @Bean
    public JwtTokenService jwtTokenService(
        @Value("${learnsphere.security.public-key:}") String publicKeyPem,
        @Value("${learnsphere.security.issuer:learnsphere-auth}") String issuer,
        @Value("${learnsphere.security.allow-ephemeral-keys-in-dev:false}") boolean allowEphemeral
    ) {
        if (publicKeyPem != null && !publicKeyPem.isBlank()) {
            PublicKey publicKey = RsaKeyUtils.loadPublicKey(publicKeyPem);
            log.info("API Gateway loaded configured RSA public key for JWT validation");
            return JwtTokenService.verifierOnly(publicKey, issuer);
        }
        if (allowEphemeral) {
            KeyPair kp = RsaKeyUtils.generateEphemeralKeyPair();
            log.warn("DEV ONLY: API Gateway generated ephemeral verifier key. Set JWT_PUBLIC_KEY matching auth-service for live protected routing.");
            return JwtTokenService.verifierOnly(kp.getPublic(), issuer);
        }
        throw new IllegalStateException("JWT_PUBLIC_KEY must be configured for api-gateway.");
    }
}
