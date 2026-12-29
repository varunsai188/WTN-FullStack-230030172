package edu.learnsphere.course.entity;

import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "courses")
public class Course {
    @Id @Column(length = 36, nullable = false) private String id;
    @Column(length = 180, nullable = false) private String title;
    @Column(length = 280, nullable = false) private String subtitle;
    @Column(columnDefinition = "TEXT", nullable = false) private String description;
    @Column(name = "category_id", length = 36, nullable = false) private String categoryId;
    @Column(name = "category_name", length = 100, nullable = false) private String categoryName;
    @Column(name = "instructor_id", length = 36, nullable = false) private String instructorId;
    @Column(name = "instructor_name", length = 120, nullable = false) private String instructorName;
    @Enumerated(EnumType.STRING) @Column(length = 20, nullable = false) private CourseLevel level;
    @Column(precision = 10, scale = 2, nullable = false) private BigDecimal price = BigDecimal.ZERO;
    @Column(name = "duration_hours", nullable = false) private int durationHours;
    @Column(name = "thumbnail_url", length = 500) private String thumbnailUrl;
    @Column(name = "thumbnail_storage_key", length = 500) private String thumbnailStorageKey;
    @Column(precision = 3, scale = 2, nullable = false) private BigDecimal rating = BigDecimal.ZERO;
    @Column(name = "review_count", nullable = false) private int reviewCount = 0;
    @Column(name = "enrolled_count", nullable = false) private int enrolledCount = 0;
    @Column(name = "completion_rate", precision = 5, scale = 2, nullable = false) private BigDecimal completionRate = BigDecimal.ZERO;
    @Enumerated(EnumType.STRING) @Column(length = 25, nullable = false) private CourseStatus status = CourseStatus.DRAFT;
    @Column(nullable = false) private boolean featured = false;
    @Column(name = "rejection_reason", columnDefinition = "TEXT") private String rejectionReason;
    @Column(length = 40, nullable = false) private String language = "English";
    @Column(name = "created_at", nullable = false, updatable = false) private Instant createdAt;
    @Column(name = "updated_at", nullable = false) private Instant updatedAt;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "course_outcomes", joinColumns = @JoinColumn(name = "course_id"))
    @OrderColumn(name = "sort_order")
    @Column(name = "text", length = 255, nullable = false)
    private List<String> outcomes = new ArrayList<>();

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "course_skills", joinColumns = @JoinColumn(name = "course_id"))
    @Column(name = "skill", length = 60, nullable = false)
    private List<String> skills = new ArrayList<>();

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "course_requirements", joinColumns = @JoinColumn(name = "course_id"))
    @OrderColumn(name = "sort_order")
    @Column(name = "text", length = 255, nullable = false)
    private List<String> requirements = new ArrayList<>();

    @PrePersist void prePersist() { Instant now = Instant.now(); if (createdAt == null) createdAt = now; updatedAt = now; }
    @PreUpdate void preUpdate() { updatedAt = Instant.now(); }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getSubtitle() { return subtitle; }
    public void setSubtitle(String subtitle) { this.subtitle = subtitle; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public String getCategoryId() { return categoryId; }
    public void setCategoryId(String categoryId) { this.categoryId = categoryId; }
    public String getCategoryName() { return categoryName; }
    public void setCategoryName(String categoryName) { this.categoryName = categoryName; }
    public String getInstructorId() { return instructorId; }
    public void setInstructorId(String instructorId) { this.instructorId = instructorId; }
    public String getInstructorName() { return instructorName; }
    public void setInstructorName(String instructorName) { this.instructorName = instructorName; }
    public CourseLevel getLevel() { return level; }
    public void setLevel(CourseLevel level) { this.level = level; }
    public BigDecimal getPrice() { return price; }
    public void setPrice(BigDecimal price) { this.price = price; }
    public int getDurationHours() { return durationHours; }
    public void setDurationHours(int durationHours) { this.durationHours = durationHours; }
    public String getThumbnailUrl() { return thumbnailUrl; }
    public void setThumbnailUrl(String thumbnailUrl) { this.thumbnailUrl = thumbnailUrl; }
    public String getThumbnailStorageKey() { return thumbnailStorageKey; }
    public void setThumbnailStorageKey(String thumbnailStorageKey) { this.thumbnailStorageKey = thumbnailStorageKey; }
    public BigDecimal getRating() { return rating; }
    public void setRating(BigDecimal rating) { this.rating = rating; }
    public int getReviewCount() { return reviewCount; }
    public void setReviewCount(int reviewCount) { this.reviewCount = reviewCount; }
    public int getEnrolledCount() { return enrolledCount; }
    public void setEnrolledCount(int enrolledCount) { this.enrolledCount = enrolledCount; }
    public BigDecimal getCompletionRate() { return completionRate; }
    public void setCompletionRate(BigDecimal completionRate) { this.completionRate = completionRate; }
    public CourseStatus getStatus() { return status; }
    public void setStatus(CourseStatus status) { this.status = status; }
    public boolean isFeatured() { return featured; }
    public void setFeatured(boolean featured) { this.featured = featured; }
    public String getRejectionReason() { return rejectionReason; }
    public void setRejectionReason(String rejectionReason) { this.rejectionReason = rejectionReason; }
    public String getLanguage() { return language; }
    public void setLanguage(String language) { this.language = language; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public List<String> getOutcomes() { return outcomes; }
    public void setOutcomes(List<String> outcomes) { this.outcomes = outcomes != null ? new ArrayList<>(outcomes) : new ArrayList<>(); }
    public List<String> getSkills() { return skills; }
    public void setSkills(List<String> skills) { this.skills = skills != null ? new ArrayList<>(skills) : new ArrayList<>(); }
    public List<String> getRequirements() { return requirements; }
    public void setRequirements(List<String> requirements) { this.requirements = requirements != null ? new ArrayList<>(requirements) : new ArrayList<>(); }
}
