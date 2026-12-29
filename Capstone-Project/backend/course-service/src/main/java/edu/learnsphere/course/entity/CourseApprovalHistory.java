package edu.learnsphere.course.entity;

import jakarta.persistence.*;

import java.time.Instant;

@Entity
@Table(name = "course_approval_history")
public class CourseApprovalHistory {
    @Id @Column(length = 36, nullable = false) private String id;
    @Column(name = "course_id", length = 36, nullable = false) private String courseId;
    @Column(name = "actor_id", length = 36, nullable = false) private String actorId;
    @Column(length = 25, nullable = false) private String decision;
    @Column(columnDefinition = "TEXT") private String reason;
    @Column(name = "created_at", nullable = false, updatable = false) private Instant createdAt;

    @PrePersist void prePersist() { if (createdAt == null) createdAt = Instant.now(); }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getCourseId() { return courseId; }
    public void setCourseId(String courseId) { this.courseId = courseId; }
    public String getActorId() { return actorId; }
    public void setActorId(String actorId) { this.actorId = actorId; }
    public String getDecision() { return decision; }
    public void setDecision(String decision) { this.decision = decision; }
    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }
    public Instant getCreatedAt() { return createdAt; }
}
