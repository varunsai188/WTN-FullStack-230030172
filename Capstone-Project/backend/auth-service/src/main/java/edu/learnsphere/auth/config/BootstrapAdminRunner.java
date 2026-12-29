package edu.learnsphere.auth.config;

import edu.learnsphere.auth.entity.AuthCredential;
import edu.learnsphere.auth.repository.AuthCredentialRepository;
import edu.learnsphere.auth.service.AuthEventPublisher;
import edu.learnsphere.events.user.UserRegisteredEvent;
import edu.learnsphere.security.AccountStatus;
import edu.learnsphere.security.UserRole;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.UUID;

/**
 * Optional env-driven admin bootstrap.
 * Only runs when both AUTH_BOOTSTRAP_ADMIN_EMAIL and AUTH_BOOTSTRAP_ADMIN_PASSWORD are provided.
 * Zero hardcoded credentials exist in source code.
 */
@Component
public class BootstrapAdminRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(BootstrapAdminRunner.class);
    private final AuthProperties properties;
    private final AuthCredentialRepository repository;
    private final PasswordEncoder passwordEncoder;
    private final AuthEventPublisher eventPublisher;

    public BootstrapAdminRunner(
        AuthProperties properties,
        AuthCredentialRepository repository,
        PasswordEncoder passwordEncoder,
        AuthEventPublisher eventPublisher
    ) {
        this.properties = properties;
        this.repository = repository;
        this.passwordEncoder = passwordEncoder;
        this.eventPublisher = eventPublisher;
    }

    @Override
    public void run(ApplicationArguments args) {
        String email = properties.getBootstrapAdminEmail();
        String password = properties.getBootstrapAdminPassword();
        if (email == null || email.isBlank() || password == null || password.isBlank()) {
            return;
        }
        String normalized = email.trim().toLowerCase();
        if (repository.existsByEmailIgnoreCase(normalized)) {
            return;
        }
        AuthCredential admin = new AuthCredential();
        admin.setId(UUID.randomUUID().toString());
        admin.setEmail(normalized);
        admin.setPasswordHash(passwordEncoder.encode(password));
        admin.setRole(UserRole.ADMIN);
        admin.setStatus(AccountStatus.ACTIVE);
        admin = repository.save(admin);

        eventPublisher.publishUserRegistered(new UserRegisteredEvent(
            admin.getId(), "Platform Administrator", admin.getEmail(), UserRole.ADMIN.name(), "Administrator"
        ));
        log.info("Bootstrapped initial ADMIN account from environment configuration: {}", normalized);
    }
}
