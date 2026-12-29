package edu.learnsphere.course.service;

import edu.learnsphere.course.dto.*;
import edu.learnsphere.course.entity.*;
import edu.learnsphere.course.exception.CourseApiException;
import edu.learnsphere.course.kafka.OutboxService;
import edu.learnsphere.course.repository.CategoryRepository;
import edu.learnsphere.course.repository.CourseApprovalHistoryRepository;
import edu.learnsphere.course.repository.CourseRepository;
import edu.learnsphere.events.KafkaTopics;
import edu.learnsphere.events.course.CourseCreatedEvent;
import edu.learnsphere.events.course.CoursePublishedEvent;
import edu.learnsphere.events.course.CourseRejectedEvent;
import edu.learnsphere.events.course.CourseUpdatedEvent;
import edu.learnsphere.security.AuthPrincipal;
import edu.learnsphere.security.UserRole;
import org.slf4j.MDC;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@Service
public class CourseService {

    private final CourseRepository courseRepo;
    private final CategoryRepository categoryRepo;
    private final CourseApprovalHistoryRepository historyRepo;
    private final OutboxService outboxService;

    public CourseService(
        CourseRepository courseRepo,
        CategoryRepository categoryRepo,
        CourseApprovalHistoryRepository historyRepo,
        OutboxService outboxService
    ) {
        this.courseRepo = courseRepo;
        this.categoryRepo = categoryRepo;
        this.historyRepo = historyRepo;
        this.outboxService = outboxService;
    }

    @Transactional(readOnly = true)
    public Page<CourseDto> listPublished(
        String q, String categoryId, CourseLevel level, String priceType,
        BigDecimal minRating, String duration, Boolean featured, String instructorId, Pageable pageable
    ) {
        boolean freeOnly = "free".equalsIgnoreCase(priceType);
        boolean paidOnly = "paid".equalsIgnoreCase(priceType);
        Integer minDur = null, maxDur = null;
        if ("short".equalsIgnoreCase(duration)) maxDur = 14;
        else if ("medium".equalsIgnoreCase(duration)) { minDur = 15; maxDur = 22; }
        else if ("long".equalsIgnoreCase(duration)) minDur = 23;

        return courseRepo.searchCourses(
            CourseStatus.PUBLISHED, categoryId, level, featured, minRating, instructorId,
            freeOnly, paidOnly, minDur, maxDur, q, pageable
        ).map(this::toDto);
    }

    @Transactional(readOnly = true)
    public Page<CourseDto> listAllForAdmin(String q, String categoryId, CourseStatus status, Pageable pageable) {
        return courseRepo.searchCourses(
            status, categoryId, null, null, null, null, false, false, null, null, q, pageable
        ).map(this::toDto);
    }

    @Transactional(readOnly = true)
    public Page<CourseDto> listMine(AuthPrincipal instructor, Pageable pageable) {
        return courseRepo.findByInstructorId(instructor.userId(), pageable).map(this::toDto);
    }

    @Transactional(readOnly = true)
    public CourseDto getById(String id, AuthPrincipal principal) {
        Course course = findCourse(id);
        if (course.getStatus() == CourseStatus.PUBLISHED) {
            return toDto(course);
        }
        if (principal == null || (!principal.isAdmin() && !course.getInstructorId().equals(principal.userId()))) {
            throw new CourseApiException(HttpStatus.FORBIDDEN, "Forbidden", "This course is not publicly available.");
        }
        return toDto(course);
    }

    @Transactional
    public CourseDto createCourse(CourseUpsertRequest req, AuthPrincipal instructor) {
        if (!instructor.isInstructor() && !instructor.isAdmin()) {
            throw new CourseApiException(HttpStatus.FORBIDDEN, "Forbidden", "Only instructors or administrators can create courses.");
        }
        Category category = findCategory(req.categoryId());
        Course c = new Course();
        c.setId(UUID.randomUUID().toString());
        applyUpsert(c, req, category);
        c.setInstructorId(instructor.userId());
        c.setInstructorName(req.instructorName() != null && !req.instructorName().isBlank()
            ? req.instructorName().trim() : instructor.email());
        c.setStatus(CourseStatus.DRAFT);
        Course saved = courseRepo.save(c);
        outboxService.enqueue(
            KafkaTopics.COURSE_CREATED, saved.getId(), "Course", saved.getId(),
            CourseCreatedEvent.EVENT_TYPE, CourseCreatedEvent.VERSION, MDC.get("correlationId"),
            new CourseCreatedEvent(saved.getId(), saved.getTitle(), saved.getInstructorId(),
                saved.getInstructorName(), saved.getCategoryId(), saved.getStatus().name())
        );
        return toDto(saved);
    }

    @Transactional
    public CourseDto updateCourse(String id, CourseUpsertRequest req, AuthPrincipal principal) {
        Course c = findCourse(id);
        requireOwnerOrAdmin(c, principal);
        Category category = findCategory(req.categoryId());
        applyUpsert(c, req, category);
        Course saved = courseRepo.save(c);
        outboxService.enqueue(
            KafkaTopics.COURSE_UPDATED, saved.getId(), "Course", saved.getId(),
            CourseUpdatedEvent.EVENT_TYPE, CourseUpdatedEvent.VERSION, MDC.get("correlationId"),
            new CourseUpdatedEvent(saved.getId(), saved.getTitle(), saved.getInstructorId(),
                saved.getCategoryId(), saved.getStatus().name())
        );
        return toDto(saved);
    }

    @Transactional
    public void deleteCourse(String id, AuthPrincipal principal) {
        Course c = findCourse(id);
        requireOwnerOrAdmin(c, principal);
        if (!principal.isAdmin() && c.getStatus() == CourseStatus.PUBLISHED) {
            throw new CourseApiException(HttpStatus.BAD_REQUEST, "Invalid Operation", "Published courses cannot be deleted by instructors; ask an admin to archive.");
        }
        courseRepo.delete(c);
    }

    @Transactional
    public CourseDto submitForApproval(String id, AuthPrincipal principal) {
        Course c = findCourse(id);
        requireOwnerOrAdmin(c, principal);
        if (c.getStatus() != CourseStatus.DRAFT && c.getStatus() != CourseStatus.REJECTED) {
            throw new CourseApiException(HttpStatus.BAD_REQUEST, "Invalid Transition", "Only DRAFT or REJECTED courses can be submitted for approval.");
        }
        c.setStatus(CourseStatus.PENDING_APPROVAL);
        c.setRejectionReason(null);
        recordHistory(c.getId(), principal.userId(), "SUBMITTED", null);
        return toDto(courseRepo.save(c));
    }

    @Transactional
    public CourseDto approveCourse(String id, AuthPrincipal admin) {
        requireAdmin(admin);
        Course c = findCourse(id);
        if (c.getStatus() != CourseStatus.PENDING_APPROVAL) {
            throw new CourseApiException(HttpStatus.BAD_REQUEST, "Invalid Transition", "Only PENDING_APPROVAL courses can be approved.");
        }
        c.setStatus(CourseStatus.PUBLISHED);
        c.setRejectionReason(null);
        recordHistory(c.getId(), admin.userId(), "APPROVED", null);
        Course saved = courseRepo.save(c);
        outboxService.enqueue(
            KafkaTopics.COURSE_PUBLISHED, saved.getId(), "Course", saved.getId(),
            CoursePublishedEvent.EVENT_TYPE, CoursePublishedEvent.VERSION, MDC.get("correlationId"),
            new CoursePublishedEvent(saved.getId(), saved.getTitle(), saved.getInstructorId(),
                saved.getInstructorName(), saved.getCategoryId(), admin.userId())
        );
        return toDto(saved);
    }

    @Transactional
    public CourseDto rejectCourse(String id, String reason, AuthPrincipal admin) {
        requireAdmin(admin);
        Course c = findCourse(id);
        if (c.getStatus() != CourseStatus.PENDING_APPROVAL) {
            throw new CourseApiException(HttpStatus.BAD_REQUEST, "Invalid Transition", "Only PENDING_APPROVAL courses can be rejected.");
        }
        String trimmedReason = reason.trim();
        c.setStatus(CourseStatus.REJECTED);
        c.setRejectionReason(trimmedReason);
        recordHistory(c.getId(), admin.userId(), "REJECTED", trimmedReason);
        Course saved = courseRepo.save(c);
        outboxService.enqueue(
            KafkaTopics.COURSE_REJECTED, saved.getId(), "Course", saved.getId(),
            CourseRejectedEvent.EVENT_TYPE, CourseRejectedEvent.VERSION, MDC.get("correlationId"),
            new CourseRejectedEvent(saved.getId(), saved.getTitle(), saved.getInstructorId(),
                admin.userId(), trimmedReason)
        );
        return toDto(saved);
    }

    @Transactional
    public CourseDto setFeatured(String id, boolean featured, AuthPrincipal admin) {
        requireAdmin(admin);
        Course c = findCourse(id);
        c.setFeatured(featured);
        return toDto(courseRepo.save(c));
    }

    @Transactional
    public CourseDto setStatus(String id, CourseStatus status, AuthPrincipal admin) {
        requireAdmin(admin);
        Course c = findCourse(id);
        c.setStatus(status);
        recordHistory(c.getId(), admin.userId(), status.name(), null);
        return toDto(courseRepo.save(c));
    }

    @Transactional(readOnly = true)
    public List<CategoryDto> listCategories() {
        return categoryRepo.findAll().stream()
            .map(cat -> new CategoryDto(cat.getId(), cat.getName(), cat.getSlug(), cat.getDescription(), cat.getIcon(), cat.getAccentColor(), courseRepo.countByCategoryId(cat.getId())))
            .toList();
    }

    @Transactional
    public CategoryDto createCategory(CategoryRequest req, AuthPrincipal admin) {
        requireAdmin(admin);
        String slug = toSlug(req.name());
        if (categoryRepo.existsByNameIgnoreCase(req.name().trim()) || categoryRepo.existsBySlugIgnoreCase(slug)) {
            throw new CourseApiException(HttpStatus.CONFLICT, "Duplicate Category", "A category with this name already exists.");
        }
        Category cat = new Category();
        cat.setId(UUID.randomUUID().toString());
        cat.setName(req.name().trim());
        cat.setSlug(slug);
        cat.setDescription(req.description());
        cat.setIcon(req.icon() != null && !req.icon().isBlank() ? req.icon().trim() : "layers");
        cat.setAccentColor(req.accentColor() != null && !req.accentColor().isBlank() ? req.accentColor().trim() : "#3730a3");
        cat = categoryRepo.save(cat);
        return new CategoryDto(cat.getId(), cat.getName(), cat.getSlug(), cat.getDescription(), cat.getIcon(), cat.getAccentColor(), 0);
    }

    @Transactional
    public CategoryDto updateCategory(String id, CategoryRequest req, AuthPrincipal admin) {
        requireAdmin(admin);
        Category cat = findCategory(id);
        cat.setName(req.name().trim());
        cat.setSlug(toSlug(req.name()));
        cat.setDescription(req.description());
        if (req.icon() != null) cat.setIcon(req.icon().trim());
        if (req.accentColor() != null) cat.setAccentColor(req.accentColor().trim());
        cat = categoryRepo.save(cat);
        return new CategoryDto(cat.getId(), cat.getName(), cat.getSlug(), cat.getDescription(), cat.getIcon(), cat.getAccentColor(), courseRepo.countByCategoryId(cat.getId()));
    }

    @Transactional
    public void deleteCategory(String id, AuthPrincipal admin) {
        requireAdmin(admin);
        if (courseRepo.countByCategoryId(id) > 0) {
            throw new CourseApiException(HttpStatus.CONFLICT, "Category In Use", "Cannot delete a category that still has courses assigned.");
        }
        categoryRepo.delete(findCategory(id));
    }

    private void applyUpsert(Course c, CourseUpsertRequest req, Category cat) {
        c.setTitle(req.title().trim());
        c.setSubtitle(req.subtitle().trim());
        c.setDescription(req.description().trim());
        c.setCategoryId(cat.getId());
        c.setCategoryName(cat.getName());
        c.setLevel(req.level());
        c.setPrice(req.price());
        c.setDurationHours(req.durationHours());
        c.setThumbnailUrl(req.thumbnailUrl());
        c.setThumbnailStorageKey(req.thumbnailStorageKey());
        if (req.language() != null && !req.language().isBlank()) c.setLanguage(req.language().trim());
        if (req.outcomes() != null) c.setOutcomes(req.outcomes());
        if (req.skills() != null) c.setSkills(req.skills());
        if (req.requirements() != null) c.setRequirements(req.requirements());
    }

    private void recordHistory(String courseId, String actorId, String decision, String reason) {
        CourseApprovalHistory h = new CourseApprovalHistory();
        h.setId(UUID.randomUUID().toString());
        h.setCourseId(courseId);
        h.setActorId(actorId);
        h.setDecision(decision);
        h.setReason(reason);
        historyRepo.save(h);
    }

    private void requireOwnerOrAdmin(Course c, AuthPrincipal p) {
        if (p == null || (!p.isAdmin() && !c.getInstructorId().equals(p.userId()))) {
            throw new CourseApiException(HttpStatus.FORBIDDEN, "Forbidden", "You do not own this course.");
        }
    }

    private void requireAdmin(AuthPrincipal p) {
        if (p == null || p.role() != UserRole.ADMIN) {
            throw new CourseApiException(HttpStatus.FORBIDDEN, "Forbidden", "Administrator role is required.");
        }
    }

    private Course findCourse(String id) {
        return courseRepo.findById(id).orElseThrow(() -> new CourseApiException(HttpStatus.NOT_FOUND, "Course Not Found", "No course found with id: " + id));
    }

    private Category findCategory(String id) {
        return categoryRepo.findById(id).orElseThrow(() -> new CourseApiException(HttpStatus.NOT_FOUND, "Category Not Found", "No category found with id: " + id));
    }

    private String toSlug(String name) {
        return name.trim().toLowerCase().replaceAll("[^a-z0-9]+", "-").replaceAll("^-|-$", "");
    }

    private CourseDto toDto(Course c) {
        return new CourseDto(
            c.getId(), c.getTitle(), c.getSubtitle(), c.getDescription(),
            c.getCategoryId(), c.getCategoryName(), c.getInstructorId(), c.getInstructorName(),
            c.getLevel(), c.getPrice(), c.getDurationHours(), c.getThumbnailUrl(),
            c.getRating(), c.getReviewCount(), c.getEnrolledCount(), c.getCompletionRate(),
            c.getStatus(), c.isFeatured(), c.getRejectionReason(), c.getLanguage(),
            c.getOutcomes(), c.getSkills(), c.getRequirements(), c.getCreatedAt(), c.getUpdatedAt()
        );
    }
}
