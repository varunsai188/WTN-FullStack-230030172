package edu.learnsphere.auth.service;

import edu.learnsphere.events.EventEnvelope;
import edu.learnsphere.events.KafkaTopics;
import edu.learnsphere.events.user.UserRegisteredEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Component;

@Component
public class AuthEventPublisher {

    private static final Logger log = LoggerFactory.getLogger(AuthEventPublisher.class);
    private final ObjectProvider<KafkaTemplate<String, Object>> kafkaTemplateProvider;

    public AuthEventPublisher(ObjectProvider<KafkaTemplate<String, Object>> kafkaTemplateProvider) {
        this.kafkaTemplateProvider = kafkaTemplateProvider;
    }

    public void publishUserRegistered(UserRegisteredEvent payload) {
        KafkaTemplate<String, Object> kafkaTemplate = kafkaTemplateProvider.getIfAvailable();
        if (kafkaTemplate == null) {
            log.warn("KafkaTemplate not available; skipping {} event for userId={}", KafkaTopics.USER_REGISTERED, payload.userId());
            return;
        }
        EventEnvelope<UserRegisteredEvent> envelope = EventEnvelope.of(
            UserRegisteredEvent.EVENT_TYPE,
            UserRegisteredEvent.VERSION,
            "auth-service",
            null,
            payload
        );
        kafkaTemplate.send(KafkaTopics.USER_REGISTERED, payload.userId(), envelope)
            .whenComplete((result, ex) -> {
                if (ex != null) {
                    log.error("Failed to publish {} event for userId={}: {}", KafkaTopics.USER_REGISTERED, payload.userId(), ex.getMessage());
                } else {
                    log.info("Published {} eventId={} for userId={}", KafkaTopics.USER_REGISTERED, envelope.eventId(), payload.userId());
                }
            });
    }
}
