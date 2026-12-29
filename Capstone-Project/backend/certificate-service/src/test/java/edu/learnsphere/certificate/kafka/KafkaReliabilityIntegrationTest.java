package edu.learnsphere.certificate.kafka;

import edu.learnsphere.events.KafkaTopics;
import edu.learnsphere.events.certificate.CertificateIssuedEvent;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.kafka.test.context.EmbeddedKafka;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:certificate_kafka_it;DB_CLOSE_DELAY=-1;MODE=MySQL",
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
@EmbeddedKafka(partitions = 1, topics = { "lms.certificate.issued" })
@DirtiesContext
class KafkaReliabilityIntegrationTest {

    @Autowired OutboxService outboxService;
    @Autowired OutboxPublisher outboxPublisher;
    @Autowired OutboxEventRepository outboxRepo;
    @Autowired IdempotencyService idempotencyService;
    @Autowired TransactionTemplate txTemplate;

    @Test
    void publishesOutboxAndDeduplicatesProcessedEvents() {
        var payload = new CertificateIssuedEvent("cert-1", "LS-2026-XYZ", "s-1", "Aarav", "c-1", "Java", new BigDecimal("95.00"));
        OutboxEvent saved = txTemplate.execute(s ->
            outboxService.enqueue(KafkaTopics.CERTIFICATE_ISSUED, "cert-1", "Certificate", "cert-1",
                CertificateIssuedEvent.EVENT_TYPE, 1, "tr-cert", payload));
        assertEquals(1, outboxPublisher.publishPendingBatch());
        assertEquals(OutboxStatus.SENT, outboxRepo.findById(saved.getId()).orElseThrow().getStatus());

        String evtId = UUID.randomUUID().toString();
        boolean first = txTemplate.execute(s -> idempotencyService.markIfFirstTime(evtId, "certificate-service", KafkaTopics.COURSE_COMPLETED));
        boolean dup = txTemplate.execute(s -> idempotencyService.markIfFirstTime(evtId, "certificate-service", KafkaTopics.COURSE_COMPLETED));
        assertTrue(first);
        assertFalse(dup);
    }
}
