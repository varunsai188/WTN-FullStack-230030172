package edu.learnsphere.auth.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import edu.learnsphere.auth.repository.AuthCredentialRepository;
import edu.learnsphere.events.EventEnvelope;
import edu.learnsphere.events.EventObjectMapperFactory;
import edu.learnsphere.events.KafkaTopics;
import edu.learnsphere.events.user.UserRoleChangedEvent;
import edu.learnsphere.events.user.UserStatusChangedEvent;
import edu.learnsphere.security.AccountStatus;
import edu.learnsphere.security.UserRole;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Mirrors administrator status and role changes from user-service into auth_credentials
 * and revokes active refresh tokens when an account is suspended or changes role.
 */
@Component
public class AuthEventConsumer {

    private static final Logger log = LoggerFactory.getLogger(AuthEventConsumer.class);
    private final AuthCredentialRepository credentialRepository;
    private final RefreshTokenService refreshTokenService;
    private final ObjectMapper objectMapper = EventObjectMapperFactory.create();

    public AuthEventConsumer(AuthCredentialRepository credentialRepository, RefreshTokenService refreshTokenService) {
        this.credentialRepository = credentialRepository;
        this.refreshTokenService = refreshTokenService;
    }

    @KafkaListener(topics = KafkaTopics.USER_STATUS_CHANGED, groupId = "auth-service")
    @Transactional
    public void onUserStatusChanged(String message) {
        try {
            EventEnvelope<UserStatusChangedEvent> envelope = objectMapper.readValue(
                message, new TypeReference<>() {}
            );
            UserStatusChangedEvent event = envelope.payload();
            AccountStatus status = AccountStatus.valueOf(event.status());
            credentialRepository.findById(event.userId()).ifPresent(cred -> {
                cred.setStatus(status);
                credentialRepository.save(cred);
                if (status != AccountStatus.ACTIVE) {
                    refreshTokenService.revokeAllForUser(cred.getId());
                }
                log.info("Synced account status={} for userId={}", status, cred.getId());
            });
        } catch (Exception ex) {
            log.error("Failed to process {} message: {}", KafkaTopics.USER_STATUS_CHANGED, ex.getMessage());
        }
    }

    @KafkaListener(topics = KafkaTopics.USER_ROLE_CHANGED, groupId = "auth-service")
    @Transactional
    public void onUserRoleChanged(String message) {
        try {
            EventEnvelope<UserRoleChangedEvent> envelope = objectMapper.readValue(
                message, new TypeReference<>() {}
            );
            UserRoleChangedEvent event = envelope.payload();
            UserRole role = UserRole.valueOf(event.role());
            credentialRepository.findById(event.userId()).ifPresent(cred -> {
                cred.setRole(role);
                credentialRepository.save(cred);
                refreshTokenService.revokeAllForUser(cred.getId());
                log.info("Synced account role={} for userId={}", role, cred.getId());
            });
        } catch (Exception ex) {
            log.error("Failed to process {} message: {}", KafkaTopics.USER_ROLE_CHANGED, ex.getMessage());
        }
    }
}
