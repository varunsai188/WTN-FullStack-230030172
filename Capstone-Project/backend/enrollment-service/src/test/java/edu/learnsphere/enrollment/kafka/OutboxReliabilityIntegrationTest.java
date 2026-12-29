package edu.learnsphere.enrollment.kafka;

import edu.learnsphere.events.KafkaTopics;
import edu.learnsphere.events.enrollment.EnrollmentCreatedEvent;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.kafka.test.context.EmbeddedKafka;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.transaction.IllegalTransactionStateException;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:enrollment_kafka_it;DB_CLOSE_DELAY=-1;MODE=MySQL",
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
@EmbeddedKafka(partitions = 1, topics = { "lms.enrollment.created" })
@DirtiesContext
class OutboxReliabilityIntegrationTest {

    @Autowired OutboxService outboxService;
    @Autowired OutboxPublisher outboxPublisher;
    @Autowired OutboxEventRepository outboxRepo;
    @Autowired TransactionTemplate txTemplate;

    @Test
    void enforcesTransactionAtomicClaimAndPublishesOutbox() {
        var payload = new EnrollmentCreatedEvent("e-1", "s-1", "c-1", "Java", "i-1");
        assertThrows(IllegalTransactionStateException.class, () ->
            outboxService.enqueue(KafkaTopics.ENROLLMENT_CREATED, "e-1", "Enrollment", "e-1",
                EnrollmentCreatedEvent.EVENT_TYPE, 1, "tr-1", payload));

        OutboxEvent saved = txTemplate.execute(s ->
            outboxService.enqueue(KafkaTopics.ENROLLMENT_CREATED, "e-1", "Enrollment", "e-1",
                EnrollmentCreatedEvent.EVENT_TYPE, 1, "tr-1", payload));

        Instant now = Instant.now();
        int winner = txTemplate.execute(s -> outboxRepo.claimForProcessing(saved.getId(), "w1", now, now.minusSeconds(60)));
        int loser = txTemplate.execute(s -> outboxRepo.claimForProcessing(saved.getId(), "w2", now, now.minusSeconds(60)));
        assertEquals(1, winner);
        assertEquals(0, loser);
        txTemplate.executeWithoutResult(s -> outboxRepo.markFailure(saved.getId(), "w1", OutboxStatus.PENDING, 0, now.minusSeconds(1), null));

        assertEquals(1, outboxPublisher.publishPendingBatch());
        assertEquals(OutboxStatus.SENT, outboxRepo.findById(saved.getId()).orElseThrow().getStatus());
    }
}
