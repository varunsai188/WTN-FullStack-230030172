package edu.learnsphere.course.entity;

import jakarta.persistence.*;

import java.time.Instant;

@Entity
@Table(name = "categories")
public class Category {
    @Id @Column(length = 36, nullable = false) private String id;
    @Column(length = 100, nullable = false, unique = true) private String name;
    @Column(length = 120, nullable = false, unique = true) private String slug;
    @Column(length = 255) private String description;
    @Column(length = 50) private String icon;
    @Column(name = "accent_color", length = 16) private String accentColor;
    @Column(name = "created_at", nullable = false, updatable = false) private Instant createdAt;

    @PrePersist void prePersist() { if (createdAt == null) createdAt = Instant.now(); }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getSlug() { return slug; }
    public void setSlug(String slug) { this.slug = slug; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public String getIcon() { return icon; }
    public void setIcon(String icon) { this.icon = icon; }
    public String getAccentColor() { return accentColor; }
    public void setAccentColor(String accentColor) { this.accentColor = accentColor; }
    public Instant getCreatedAt() { return createdAt; }
}
