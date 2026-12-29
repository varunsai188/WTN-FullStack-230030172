package edu.learnsphere.content.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "lesson_resources")
public class LessonResource {

    @Id
    @Column(length = 36)
    private String id;

    @Column(name = "lesson_id", nullable = false, length = 36)
    private String lessonId;

    @Column(nullable = false, length = 180)
    private String name;

    @Column(name = "resource_type", nullable = false, length = 40)
    private String resourceType;

    @Column(nullable = false, length = 500)
    private String url;

    @Column(name = "storage_key", length = 500)
    private String storageKey;

    @Column(name = "size_bytes")
    private Long sizeBytes;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    void onCreate() {
        if (createdAt == null) createdAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getLessonId() { return lessonId; }
    public void setLessonId(String lessonId) { this.lessonId = lessonId; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getResourceType() { return resourceType; }
    public void setResourceType(String resourceType) { this.resourceType = resourceType; }
    public String getUrl() { return url; }
    public void setUrl(String url) { this.url = url; }
    public String getStorageKey() { return storageKey; }
    public void setStorageKey(String storageKey) { this.storageKey = storageKey; }
    public Long getSizeBytes() { return sizeBytes; }
    public void setSizeBytes(Long sizeBytes) { this.sizeBytes = sizeBytes; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
