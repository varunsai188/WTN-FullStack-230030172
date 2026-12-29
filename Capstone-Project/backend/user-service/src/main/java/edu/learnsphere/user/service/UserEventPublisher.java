package edu.learnsphere.user.service;

import edu.learnsphere.events.EventEnvelope;
import edu.learnsphere.events.KafkaTopics;
import edu.learnsphere.events.user.UserStatusChangedEvent;
import edu.learnsphere.events.user.UserUpdatedEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Component;

@Component
public class UserEventPublisher {

    private static final Logger log = LoggerFactory.getLogger(UserEventPublisher.class);
    private final ObjectProvider<KafkaTemplate<String, Object>> kafkaTemplateProvider;

    public UserEventPublisher(ObjectProvider<KafkaTemplate<String, Object>> kafkaTemplateProvider) {
        this.kafkaTemplateProvider = kafkaTemplateProvider;
    }

    public void publishUserUpdated(UserUpdatedEvent payload) {
        send(KafkaTopics.USER_UPDATED, payload.userId(), UserUpdatedEvent.EVENT_TYPE, UserUpdatedEvent.VERSION, payload);
    }

    public void publishUserStatusChanged(UserStatusChangedEvent payload) {
        send(KafkaTopics.USER_STATUS_CHANGED, payload.userId(), UserStatusChangedEvent.EVENT_TYPE, UserStatusChangedEvent.VERSION, payload);
    }

    private <T> void send(String topic, String key, String eventType, int version, T payload) {
        KafkaTemplate<String, Object> kafkaTemplate = kafkaTemplateProvider.getIfAvailable();
        if (kafkaTemplate == null) {
            log.warn("KafkaTemplate unavailable; skipping {} event for key={}", topic, key);
            return;
        }
        EventEnvelope<T> envelope = EventEnvelope.of(eventType, version, "user-service", null, payload);
        kafkaTemplate.send(topic, key, envelope)
            .whenComplete((res, ex) -> {
                if (ex != null) {
                    log.error("Failed to publish {} event for key={}: {}", topic, key, ex.getMessage());
                } else {
                    log.info("Published {} eventId={} for key={}", topic, envelope.eventId(), key);
                }
            });
    }
}
