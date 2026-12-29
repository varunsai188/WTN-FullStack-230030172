package edu.learnsphere.feedback.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "testimonials")
public class Testimonial {

    @Id @Column(length = 36)
    private String id;

    @Column(name = "author_name", nullable = false, length = 120)
    private String authorName;

    @Column(name = "author_role", nullable = false, length = 120)
    private String authorRole;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String quote;

    @Column(nullable = false)
    private int rating = 5;

    @Column(name = "avatar_initials", length = 4)
    private String avatarInitials;

    @Column(nullable = false)
    private boolean featured = true;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    void onCreate() { if (createdAt == null) createdAt = Instant.now(); }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getAuthorName() { return authorName; }
    public void setAuthorName(String authorName) { this.authorName = authorName; }
    public String getAuthorRole() { return authorRole; }
    public void setAuthorRole(String authorRole) { this.authorRole = authorRole; }
    public String getQuote() { return quote; }
    public void setQuote(String quote) { this.quote = quote; }
    public int getRating() { return rating; }
    public void setRating(int rating) { this.rating = rating; }
    public String getAvatarInitials() { return avatarInitials; }
    public void setAvatarInitials(String avatarInitials) { this.avatarInitials = avatarInitials; }
    public boolean isFeatured() { return featured; }
    public void setFeatured(boolean featured) { this.featured = featured; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
