package edu.learnsphere.course.kafka;

import com.fasterxml.jackson.core.JsonProcessingException;
import edu.learnsphere.events.EventValidationException;
import edu.learnsphere.events.KafkaTopics;
import org.apache.kafka.common.TopicPartition;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.listener.CommonErrorHandler;
import org.springframework.kafka.listener.DeadLetterPublishingRecoverer;
import org.springframework.kafka.listener.DefaultErrorHandler;
import org.springframework.kafka.support.ExponentialBackOffWithMaxRetries;
import org.springframework.kafka.support.serializer.DeserializationException;
import org.springframework.scheduling.annotation.EnableScheduling;

@Configuration
public class KafkaReliabilityConfig {

    private static final Logger log = LoggerFactory.getLogger(KafkaReliabilityConfig.class);

    @Configuration
    @EnableScheduling
    @ConditionalOnProperty(name = "learnsphere.kafka.outbox.enabled", havingValue = "true", matchIfMissing = true)
    static class OutboxSchedulingConfig {
    }

    @Bean
    public CommonErrorHandler kafkaErrorHandler(
        KafkaTemplate<String, String> kafkaTemplate,
        @Value("${learnsphere.kafka.retry.max-retries:3}") int maxRetries,
        @Value("${learnsphere.kafka.retry.initial-interval-ms:200}") long initialIntervalMs,
        @Value("${learnsphere.kafka.retry.multiplier:2.0}") double multiplier,
        @Value("${learnsphere.kafka.retry.max-interval-ms:2000}") long maxIntervalMs
    ) {
        DeadLetterPublishingRecoverer recoverer = new DeadLetterPublishingRecoverer(
            kafkaTemplate,
            (record, ex) -> {
                String dltTopic = KafkaTopics.dlt(record.topic());
                log.error("Routing failed record topic={} key={} offset={} to dlt={} cause={}",
                    record.topic(), record.key(), record.offset(), dltTopic,
                    ex != null ? ex.getClass().getSimpleName() + ": " + ex.getMessage() : "unknown");
                return new TopicPartition(dltTopic, -1);
            }
        );

        ExponentialBackOffWithMaxRetries backOff = new ExponentialBackOffWithMaxRetries(maxRetries);
        backOff.setInitialInterval(initialIntervalMs);
        backOff.setMultiplier(multiplier);
        backOff.setMaxInterval(maxIntervalMs);

        DefaultErrorHandler handler = new DefaultErrorHandler(recoverer, backOff);
        handler.addNotRetryableExceptions(
            EventValidationException.class,
            JsonProcessingException.class,
            IllegalArgumentException.class,
            DeserializationException.class
        );
        return handler;
    }
}
