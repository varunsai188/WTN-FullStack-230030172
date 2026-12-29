package edu.learnsphere.course.kafka;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;

public interface OutboxEventRepository extends JpaRepository<OutboxEvent, String> {

    @Query("""
        SELECT e.id FROM OutboxEvent e
        WHERE (e.status = edu.learnsphere.course.kafka.OutboxStatus.PENDING AND e.nextAttemptAt <= :now)
           OR (e.status = edu.learnsphere.course.kafka.OutboxStatus.PROCESSING AND e.lockedAt < :staleBefore)
        ORDER BY e.createdAt ASC
        """)
    List<String> findClaimableIds(@Param("now") Instant now, @Param("staleBefore") Instant staleBefore, Pageable pageable);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
        UPDATE OutboxEvent e
           SET e.status = edu.learnsphere.course.kafka.OutboxStatus.PROCESSING,
               e.lockedBy = :owner,
               e.lockedAt = :now
         WHERE e.id = :id
           AND ((e.status = edu.learnsphere.course.kafka.OutboxStatus.PENDING AND e.nextAttemptAt <= :now)
             OR (e.status = edu.learnsphere.course.kafka.OutboxStatus.PROCESSING AND e.lockedAt < :staleBefore))
        """)
    int claimForProcessing(
        @Param("id") String id,
        @Param("owner") String owner,
        @Param("now") Instant now,
        @Param("staleBefore") Instant staleBefore
    );

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
        UPDATE OutboxEvent e
           SET e.status = edu.learnsphere.course.kafka.OutboxStatus.SENT,
               e.publishedAt = :now,
               e.lockedBy = NULL,
               e.lockedAt = NULL,
               e.lastError = NULL
         WHERE e.id = :id AND e.lockedBy = :owner
        """)
    int markSent(@Param("id") String id, @Param("owner") String owner, @Param("now") Instant now);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
        UPDATE OutboxEvent e
           SET e.status = :nextStatus,
               e.retryCount = :retryCount,
               e.nextAttemptAt = :nextAttemptAt,
               e.lockedBy = NULL,
               e.lockedAt = NULL,
               e.lastError = :error
         WHERE e.id = :id AND e.lockedBy = :owner
        """)
    int markFailure(
        @Param("id") String id,
        @Param("owner") String owner,
        @Param("nextStatus") OutboxStatus nextStatus,
        @Param("retryCount") int retryCount,
        @Param("nextAttemptAt") Instant nextAttemptAt,
        @Param("error") String error
    );
}
