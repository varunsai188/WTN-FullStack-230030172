package edu.learnsphere.user.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import edu.learnsphere.events.EventEnvelope;
import edu.learnsphere.events.EventObjectMapperFactory;
import edu.learnsphere.events.KafkaTopics;
import edu.learnsphere.events.user.UserRegisteredEvent;
import edu.learnsphere.security.AccountStatus;
import edu.learnsphere.security.UserRole;
import edu.learnsphere.user.entity.UserPreference;
import edu.learnsphere.user.entity.UserProfile;
import edu.learnsphere.user.repository.UserPreferenceRepository;
import edu.learnsphere.user.repository.UserProfileRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;

@Component
public class UserEventConsumer {

    private static final Logger log = LoggerFactory.getLogger(UserEventConsumer.class);
    private static final String[] PALETTE = {"#3730a3", "#2563eb", "#6d28d9", "#0d9488", "#1e1b4b"};

    private final UserProfileRepository profileRepository;
    private final UserPreferenceRepository preferenceRepository;
    private final ObjectMapper objectMapper = EventObjectMapperFactory.create();

    public UserEventConsumer(UserProfileRepository profileRepository, UserPreferenceRepository preferenceRepository) {
        this.profileRepository = profileRepository;
        this.preferenceRepository = preferenceRepository;
    }

    @KafkaListener(topics = KafkaTopics.USER_REGISTERED, groupId = "user-service")
    @Transactional
    public void onUserRegistered(String message) {
        try {
            EventEnvelope<UserRegisteredEvent> envelope = objectMapper.readValue(
                message, new TypeReference<>() {}
            );
            UserRegisteredEvent event = envelope.payload();
            if (profileRepository.existsById(event.userId())) {
                log.info("Idempotent skip: user profile already exists for userId={}", event.userId());
                return;
            }
            UserProfile profile = new UserProfile();
            profile.setId(event.userId());
            profile.setName(event.name());
            profile.setEmail(event.email().toLowerCase());
            profile.setRole(UserRole.valueOf(event.role()));
            profile.setStatus(AccountStatus.ACTIVE);
            profile.setHeadline(event.headline());
            profile.setBio("");
            profile.setAvatarInitials(UserService.computeInitials(event.name()));
            profile.setAvatarColor(PALETTE[Math.abs(event.userId().hashCode()) % PALETTE.length]);
            profile.setLocation("Global");
            profile.setVerified(profile.getRole() == UserRole.ADMIN);
            profile.setJoinedDate(LocalDate.now());
            profile.setLastActive(Instant.now());
            profileRepository.save(profile);

            UserPreference pref = new UserPreference();
            pref.setUserId(profile.getId());
            preferenceRepository.save(pref);
            log.info("Created user profile from {} event for userId={}", KafkaTopics.USER_REGISTERED, profile.getId());
        } catch (Exception ex) {
            log.error("Failed to process {} message: {}", KafkaTopics.USER_REGISTERED, ex.getMessage());
        }
    }
}
