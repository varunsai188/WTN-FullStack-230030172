package edu.learnsphere.notification.kafka;

import edu.learnsphere.events.KafkaTopics;
import edu.learnsphere.events.notification.NotificationCreatedEvent;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.kafka.test.context.EmbeddedKafka;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:notif_kafka_it;DB_CLOSE_DELAY=-1;MODE=MySQL",
    "spring.datasource.driver-class-name=org.h2.Driver",
    "spring.datasource.username=sa",
    "spring.datasource.password=",
    "spring.jpa.hibernate.ddl-auto=validate",
    "spring.flyway.enabled=true",
    "eureka.client.enabled=false",
    "spring.cloud.discovery.enabled=false",
    "learnsphere.security.allow-ephemeral-keys-in-dev=true",
    "learnsphere.kafka.outbox.enabled=false",
    "spring.kafka.bootstrap-servers=${spring.embedded.kafka.brokers}"
})
@EmbeddedKafka(partitions = 1, topics = { "lms.notification.created" })
@DirtiesContext
class KafkaReliabilityIntegrationTest {

    @Autowired OutboxService outboxService;
    @Autowired OutboxPublisher outboxPublisher;
    @Autowired OutboxEventRepository outboxRepo;
    @Autowired IdempotencyService idempotencyService;
    @Autowired TransactionTemplate txTemplate;

    @Test
    void publishesOutboxAndDeduplicatesProcessedEvents() {
        var payload = new NotificationCreatedEvent("n-1", "USER", "s-1", "INFO", "Welcome");
        OutboxEvent saved = txTemplate.execute(s ->
            outboxService.enqueue(KafkaTopics.NOTIFICATION_CREATED, "n-1", "Notification", "n-1",
                NotificationCreatedEvent.EVENT_TYPE, 1, "tr-notif", payload));
        assertEquals(1, outboxPublisher.publishPendingBatch());
        assertEquals(OutboxStatus.SENT, outboxRepo.findById(saved.getId()).orElseThrow().getStatus());

        String evtId = UUID.randomUUID().toString();
        boolean first = txTemplate.execute(s -> idempotencyService.markIfFirstTime(evtId, "notification-service", KafkaTopics.COURSE_PUBLISHED));
        boolean dup = txTemplate.execute(s -> idempotencyService.markIfFirstTime(evtId, "notification-service", KafkaTopics.COURSE_PUBLISHED));
        assertTrue(first);
        assertFalse(dup);
    }
}
