package edu.learnsphere.assessment.kafka;

import edu.learnsphere.events.KafkaTopics;
import edu.learnsphere.events.assessment.QuizPassedEvent;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.kafka.test.context.EmbeddedKafka;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.transaction.IllegalTransactionStateException;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.time.Instant;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:assessment_kafka_it;DB_CLOSE_DELAY=-1;MODE=MySQL",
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
@EmbeddedKafka(partitions = 1, topics = { "lms.assessment.quiz-passed" })
@DirtiesContext
class OutboxReliabilityIntegrationTest {

    @Autowired OutboxService outboxService;
    @Autowired OutboxPublisher outboxPublisher;
    @Autowired OutboxEventRepository outboxRepo;
    @Autowired TransactionTemplate txTemplate;

    @Test
    void enforcesTransactionAtomicClaimAndPublishesOutbox() {
        var payload = new QuizPassedEvent("att-1", "q-1", "Quiz", "c-1", "s-1",
            new BigDecimal("90.00"), new BigDecimal("60.00"), true);
        assertThrows(IllegalTransactionStateException.class, () ->
            outboxService.enqueue(KafkaTopics.QUIZ_PASSED, "q-1", "QuizAttempt", "att-1",
                QuizPassedEvent.EVENT_TYPE, 1, "tr-1", payload));

        OutboxEvent saved = txTemplate.execute(s ->
            outboxService.enqueue(KafkaTopics.QUIZ_PASSED, "q-1", "QuizAttempt", "att-1",
                QuizPassedEvent.EVENT_TYPE, 1, "tr-1", payload));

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
