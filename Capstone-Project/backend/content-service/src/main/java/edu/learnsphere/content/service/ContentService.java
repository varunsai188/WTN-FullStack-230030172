package edu.learnsphere.content.service;

import edu.learnsphere.content.client.CourseServiceClient;
import edu.learnsphere.content.client.CourseServiceClient.CourseSummary;
import edu.learnsphere.content.client.EnrollmentServiceClient;
import edu.learnsphere.content.dto.ContentDtos.*;
import edu.learnsphere.content.entity.CourseSection;
import edu.learnsphere.content.entity.Lesson;
import edu.learnsphere.content.entity.LessonNote;
import edu.learnsphere.content.entity.LessonResource;
import edu.learnsphere.content.exception.ContentApiException;
import edu.learnsphere.content.repository.CourseSectionRepository;
import edu.learnsphere.content.repository.LessonNoteRepository;
import edu.learnsphere.content.repository.LessonRepository;
import edu.learnsphere.content.repository.LessonResourceRepository;
import edu.learnsphere.security.AuthPrincipal;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

@Service
public class ContentService {

    private final CourseSectionRepository sectionRepo;
    private final LessonRepository lessonRepo;
    private final LessonResourceRepository resourceRepo;
    private final LessonNoteRepository noteRepo;
    private final CourseServiceClient courseClient;
    private final EnrollmentServiceClient enrollmentClient;

    public ContentService(
        CourseSectionRepository sectionRepo,
        LessonRepository lessonRepo,
        LessonResourceRepository resourceRepo,
        LessonNoteRepository noteRepo,
        CourseServiceClient courseClient,
        EnrollmentServiceClient enrollmentClient
    ) {
        this.sectionRepo = sectionRepo;
        this.lessonRepo = lessonRepo;
        this.resourceRepo = resourceRepo;
        this.noteRepo = noteRepo;
        this.courseClient = courseClient;
        this.enrollmentClient = enrollmentClient;
    }

    @Transactional(readOnly = true)
    public CurriculumDto getCurriculum(String courseId, AuthPrincipal principal, String bearerToken) {
        boolean hasFullAccess = resolveFullAccess(courseId, principal, bearerToken);

        List<CourseSection> sections = sectionRepo.findByCourseIdOrderBySortOrderAsc(courseId);
        List<Lesson> lessons = lessonRepo.findByCourseIdOrderBySortOrderAsc(courseId);
        List<String> lessonIds = lessons.stream().map(Lesson::getId).toList();
        Map<String, List<ResourceDto>> resourcesByLesson = lessonIds.isEmpty()
            ? Map.of()
            : resourceRepo.findByLessonIdIn(lessonIds).stream()
                .collect(Collectors.groupingBy(
                    LessonResource::getLessonId,
                    Collectors.mapping(this::toResourceDto, Collectors.toList())
                ));
        Map<String, List<Lesson>> lessonsBySection = lessons.stream()
            .collect(Collectors.groupingBy(Lesson::getSectionId));

        List<SectionDto> sectionDtos = sections.stream().map(sec -> {
            List<LessonDto> lessonDtos = lessonsBySection.getOrDefault(sec.getId(), List.of()).stream()
                .sorted(Comparator.comparingInt(Lesson::getSortOrder))
                .map(l -> {
                    boolean unlocked = hasFullAccess || l.isFreePreview();
                    return new LessonDto(
                        l.getId(), l.getSectionId(), l.getCourseId(), l.getTitle(), l.getLessonType(),
                        l.getDurationMinutes(),
                        unlocked ? l.getVideoUrl() : null,
                        unlocked ? l.getArticleContent() : null,
                        l.isFreePreview(),
                        !unlocked,
                        l.getSortOrder(),
                        unlocked ? resourcesByLesson.getOrDefault(l.getId(), List.of()) : List.of()
                    );
                }).toList();
            return new SectionDto(sec.getId(), sec.getCourseId(), sec.getTitle(), sec.getSortOrder(), lessonDtos);
        }).toList();

        int totalMinutes = lessons.stream().mapToInt(Lesson::getDurationMinutes).sum();
        return new CurriculumDto(courseId, sections.size(), lessons.size(), totalMinutes, hasFullAccess, sectionDtos);
    }

    @Transactional(readOnly = true)
    public CourseContentStatsDto getStats(String courseId) {
        List<CourseSection> sections = sectionRepo.findByCourseIdOrderBySortOrderAsc(courseId);
        List<Lesson> lessons = lessonRepo.findByCourseIdOrderBySortOrderAsc(courseId);
        int totalMinutes = lessons.stream().mapToInt(Lesson::getDurationMinutes).sum();
        return new CourseContentStatsDto(courseId, sections.size(), lessons.size(), totalMinutes);
    }

    @Transactional
    public SectionDto createSection(String courseId, SectionRequest req, AuthPrincipal principal, String bearerToken) {
        requireCourseOwnerOrAdmin(courseId, principal, bearerToken);
        CourseSection sec = new CourseSection();
        sec.setId(UUID.randomUUID().toString());
        sec.setCourseId(courseId);
        sec.setTitle(req.title().trim());
        sec.setSortOrder(req.sortOrder());
        sec = sectionRepo.save(sec);
        return new SectionDto(sec.getId(), sec.getCourseId(), sec.getTitle(), sec.getSortOrder(), List.of());
    }

    @Transactional
    public SectionDto updateSection(String sectionId, SectionRequest req, AuthPrincipal principal, String bearerToken) {
        CourseSection sec = findSection(sectionId);
        requireCourseOwnerOrAdmin(sec.getCourseId(), principal, bearerToken);
        sec.setTitle(req.title().trim());
        sec.setSortOrder(req.sortOrder());
        sec = sectionRepo.save(sec);
        return new SectionDto(sec.getId(), sec.getCourseId(), sec.getTitle(), sec.getSortOrder(), List.of());
    }

    @Transactional
    public void deleteSection(String sectionId, AuthPrincipal principal, String bearerToken) {
        CourseSection sec = findSection(sectionId);
        requireCourseOwnerOrAdmin(sec.getCourseId(), principal, bearerToken);
        sectionRepo.delete(sec);
    }

    @Transactional
    public LessonDto createLesson(String sectionId, LessonRequest req, AuthPrincipal principal, String bearerToken) {
        CourseSection sec = findSection(sectionId);
        requireCourseOwnerOrAdmin(sec.getCourseId(), principal, bearerToken);
        Lesson l = new Lesson();
        l.setId(UUID.randomUUID().toString());
        l.setSectionId(sec.getId());
        l.setCourseId(sec.getCourseId());
        applyLesson(l, req);
        l = lessonRepo.save(l);
        return toFullLessonDto(l, List.of());
    }

    @Transactional
    public LessonDto updateLesson(String lessonId, LessonRequest req, AuthPrincipal principal, String bearerToken) {
        Lesson l = findLesson(lessonId);
        requireCourseOwnerOrAdmin(l.getCourseId(), principal, bearerToken);
        applyLesson(l, req);
        l = lessonRepo.save(l);
        List<ResourceDto> res = resourceRepo.findByLessonId(l.getId()).stream().map(this::toResourceDto).toList();
        return toFullLessonDto(l, res);
    }

    @Transactional
    public void deleteLesson(String lessonId, AuthPrincipal principal, String bearerToken) {
        Lesson l = findLesson(lessonId);
        requireCourseOwnerOrAdmin(l.getCourseId(), principal, bearerToken);
        lessonRepo.delete(l);
    }

    @Transactional
    public ResourceDto addResource(String lessonId, ResourceRequest req, AuthPrincipal principal, String bearerToken) {
        Lesson l = findLesson(lessonId);
        requireCourseOwnerOrAdmin(l.getCourseId(), principal, bearerToken);
        LessonResource r = new LessonResource();
        r.setId(UUID.randomUUID().toString());
        r.setLessonId(lessonId);
        r.setName(req.name().trim());
        r.setResourceType(req.resourceType().trim());
        r.setUrl(req.url().trim());
        r.setStorageKey(req.storageKey());
        r.setSizeBytes(req.sizeBytes());
        return toResourceDto(resourceRepo.save(r));
    }

    @Transactional
    public void deleteResource(String resourceId, AuthPrincipal principal, String bearerToken) {
        LessonResource r = resourceRepo.findById(resourceId)
            .orElseThrow(() -> new ContentApiException(HttpStatus.NOT_FOUND, "Resource Not Found", "No resource found with id: " + resourceId));
        Lesson l = findLesson(r.getLessonId());
        requireCourseOwnerOrAdmin(l.getCourseId(), principal, bearerToken);
        resourceRepo.delete(r);
    }

    @Transactional(readOnly = true)
    public NoteDto getNote(String lessonId, AuthPrincipal principal) {
        findLesson(lessonId);
        return noteRepo.findByUserIdAndLessonId(principal.userId(), lessonId)
            .map(n -> new NoteDto(n.getId(), n.getLessonId(), n.getContent(), n.getUpdatedAt()))
            .orElse(new NoteDto(null, lessonId, "", null));
    }

    @Transactional
    public NoteDto upsertNote(String lessonId, NoteRequest req, AuthPrincipal principal) {
        findLesson(lessonId);
        LessonNote note = noteRepo.findByUserIdAndLessonId(principal.userId(), lessonId)
            .orElseGet(() -> {
                LessonNote n = new LessonNote();
                n.setId(UUID.randomUUID().toString());
                n.setUserId(principal.userId());
                n.setLessonId(lessonId);
                return n;
            });
        note.setContent(req.content());
        note = noteRepo.save(note);
        return new NoteDto(note.getId(), note.getLessonId(), note.getContent(), note.getUpdatedAt());
    }

    private boolean resolveFullAccess(String courseId, AuthPrincipal principal, String bearerToken) {
        if (principal == null) return false;
        if (principal.isAdmin()) return true;
        if (principal.isInstructor()) {
            Optional<CourseSummary> course = courseClient.getCourse(courseId, bearerToken);
            if (course.isPresent() && principal.userId().equals(course.get().instructorId())) {
                return true;
            }
        }
        return enrollmentClient.isStudentEnrolled(courseId, bearerToken);
    }

    private void requireCourseOwnerOrAdmin(String courseId, AuthPrincipal principal, String bearerToken) {
        if (principal == null) {
            throw new ContentApiException(HttpStatus.UNAUTHORIZED, "Unauthorized", "Authentication is required.");
        }
        if (principal.isAdmin()) return;
        if (!principal.isInstructor()) {
            throw new ContentApiException(HttpStatus.FORBIDDEN, "Forbidden", "Only course instructors or admins can manage content.");
        }
        CourseSummary course = courseClient.getCourse(courseId, bearerToken)
            .orElseThrow(() -> new ContentApiException(HttpStatus.NOT_FOUND, "Course Not Found", "Course not found: " + courseId));
        if (!principal.userId().equals(course.instructorId())) {
            throw new ContentApiException(HttpStatus.FORBIDDEN, "Forbidden", "You do not own this course.");
        }
    }

    private void applyLesson(Lesson l, LessonRequest req) {
        l.setTitle(req.title().trim());
        l.setLessonType(req.lessonType());
        l.setDurationMinutes(req.durationMinutes());
        l.setVideoUrl(req.videoUrl());
        l.setArticleContent(req.articleContent());
        l.setFreePreview(req.freePreview());
        l.setSortOrder(req.sortOrder());
    }

    private CourseSection findSection(String id) {
        return sectionRepo.findById(id)
            .orElseThrow(() -> new ContentApiException(HttpStatus.NOT_FOUND, "Section Not Found", "No section found with id: " + id));
    }

    private Lesson findLesson(String id) {
        return lessonRepo.findById(id)
            .orElseThrow(() -> new ContentApiException(HttpStatus.NOT_FOUND, "Lesson Not Found", "No lesson found with id: " + id));
    }

    private ResourceDto toResourceDto(LessonResource r) {
        return new ResourceDto(r.getId(), r.getLessonId(), r.getName(), r.getResourceType(), r.getUrl(), r.getStorageKey(), r.getSizeBytes(), r.getCreatedAt());
    }

    private LessonDto toFullLessonDto(Lesson l, List<ResourceDto> resources) {
        return new LessonDto(l.getId(), l.getSectionId(), l.getCourseId(), l.getTitle(), l.getLessonType(),
            l.getDurationMinutes(), l.getVideoUrl(), l.getArticleContent(), l.isFreePreview(), false, l.getSortOrder(), resources);
    }
}
