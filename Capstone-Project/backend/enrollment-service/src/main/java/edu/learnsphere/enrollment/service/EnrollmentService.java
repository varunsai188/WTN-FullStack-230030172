package edu.learnsphere.enrollment.service;

import edu.learnsphere.enrollment.client.ContentServiceClient;
import edu.learnsphere.enrollment.client.CourseServiceClient;
import edu.learnsphere.enrollment.client.CourseServiceClient.CourseSummary;
import edu.learnsphere.enrollment.dto.EnrollmentDtos.*;
import edu.learnsphere.enrollment.entity.CompletedLesson;
import edu.learnsphere.enrollment.entity.Enrollment;
import edu.learnsphere.enrollment.entity.EnrollmentStatus;
import edu.learnsphere.enrollment.entity.StudySession;
import edu.learnsphere.enrollment.entity.WishlistItem;
import edu.learnsphere.enrollment.exception.EnrollmentApiException;
import edu.learnsphere.enrollment.kafka.OutboxService;
import edu.learnsphere.enrollment.repository.CompletedLessonRepository;
import edu.learnsphere.enrollment.repository.EnrollmentRepository;
import edu.learnsphere.enrollment.repository.StudySessionRepository;
import edu.learnsphere.enrollment.repository.WishlistItemRepository;
import edu.learnsphere.events.KafkaTopics;
import edu.learnsphere.events.enrollment.CourseCompletedEvent;
import edu.learnsphere.events.enrollment.EnrollmentCreatedEvent;
import edu.learnsphere.events.enrollment.LessonCompletedEvent;
import edu.learnsphere.security.AuthPrincipal;
import edu.learnsphere.security.UserRole;
import org.slf4j.MDC;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
public class EnrollmentService {

    private final EnrollmentRepository enrollmentRepo;
    private final CompletedLessonRepository completedLessonRepo;
    private final StudySessionRepository studySessionRepo;
    private final WishlistItemRepository wishlistRepo;
    private final CourseServiceClient courseClient;
    private final ContentServiceClient contentClient;
    private final OutboxService outboxService;

    public EnrollmentService(
        EnrollmentRepository enrollmentRepo,
        CompletedLessonRepository completedLessonRepo,
        StudySessionRepository studySessionRepo,
        WishlistItemRepository wishlistRepo,
        CourseServiceClient courseClient,
        ContentServiceClient contentClient,
        OutboxService outboxService
    ) {
        this.enrollmentRepo = enrollmentRepo;
        this.completedLessonRepo = completedLessonRepo;
        this.studySessionRepo = studySessionRepo;
        this.wishlistRepo = wishlistRepo;
        this.courseClient = courseClient;
        this.contentClient = contentClient;
        this.outboxService = outboxService;
    }

    @Transactional
    public EnrollmentDto enroll(String courseId, AuthPrincipal principal, String bearerToken) {
        if (principal.role() != UserRole.STUDENT) {
            throw new EnrollmentApiException(HttpStatus.FORBIDDEN, "Forbidden", "Only students can enroll in courses.");
        }
        if (enrollmentRepo.existsByStudentIdAndCourseId(principal.userId(), courseId)) {
            throw new EnrollmentApiException(HttpStatus.CONFLICT, "Already Enrolled", "You are already enrolled in this course.");
        }
        CourseSummary course = courseClient.getCourse(courseId, bearerToken)
            .orElseThrow(() -> new EnrollmentApiException(HttpStatus.NOT_FOUND, "Course Not Found", "Course not found: " + courseId));
        if (!"PUBLISHED".equalsIgnoreCase(course.status())) {
            throw new EnrollmentApiException(HttpStatus.BAD_REQUEST, "Course Not Available", "Only published courses are open for enrollment.");
        }

        Enrollment e = new Enrollment();
        e.setId(UUID.randomUUID().toString());
        e.setStudentId(principal.userId());
        e.setCourseId(course.id());
        e.setCourseTitle(course.title());
        e.setInstructorId(course.instructorId());
        e.setStatus(EnrollmentStatus.ACTIVE);
        e.setProgressPercent(BigDecimal.ZERO);
        e.setHoursSpent(BigDecimal.ZERO);
        e = enrollmentRepo.save(e);

        wishlistRepo.findByStudentIdAndCourseId(principal.userId(), courseId).ifPresent(wishlistRepo::delete);

        outboxService.enqueue(
            KafkaTopics.ENROLLMENT_CREATED, e.getCourseId(), "Enrollment", e.getId(),
            EnrollmentCreatedEvent.EVENT_TYPE, EnrollmentCreatedEvent.VERSION, MDC.get("correlationId"),
            new EnrollmentCreatedEvent(e.getId(), e.getStudentId(), e.getCourseId(), e.getCourseTitle(), e.getInstructorId())
        );
        return toDto(e);
    }

    @Transactional(readOnly = true)
    public List<EnrollmentDto> listMine(AuthPrincipal student) {
        return enrollmentRepo.findByStudentIdOrderByEnrolledAtDesc(student.userId()).stream().map(this::toDto).toList();
    }

    @Transactional(readOnly = true)
    public EnrollmentCheckDto checkEnrollment(String courseId, AuthPrincipal principal) {
        return enrollmentRepo.findByStudentIdAndCourseId(principal.userId(), courseId)
            .map(e -> new EnrollmentCheckDto(true, e.getId()))
            .orElse(new EnrollmentCheckDto(false, null));
    }

    @Transactional(readOnly = true)
    public EnrollmentStatusDto getStatusForCourse(String courseId, AuthPrincipal principal) {
        return getStatusForStudent(principal.userId(), courseId);
    }

    @Transactional(readOnly = true)
    public EnrollmentStatusDto getStatusForStudent(String studentId, String courseId) {
        return enrollmentRepo.findByStudentIdAndCourseId(studentId, courseId)
            .map(e -> new EnrollmentStatusDto(
                true, e.getId(), e.getStatus(), e.getProgressPercent(), e.getCourseTitle(), e.getInstructorId(),
                completedLessonIds(e.getId())
            ))
            .orElse(new EnrollmentStatusDto(false, null, null, BigDecimal.ZERO, null, null, List.of()));
    }

    @Transactional(readOnly = true)
    public List<EnrollmentDto> listByCourse(String courseId, AuthPrincipal principal, String bearerToken) {
        if (!principal.isAdmin()) {
            CourseSummary course = courseClient.getCourse(courseId, bearerToken)
                .orElseThrow(() -> new EnrollmentApiException(HttpStatus.NOT_FOUND, "Course Not Found", "Course not found: " + courseId));
            if (!principal.userId().equals(course.instructorId())) {
                throw new EnrollmentApiException(HttpStatus.FORBIDDEN, "Forbidden", "You do not own this course.");
            }
        }
        return enrollmentRepo.findByCourseIdOrderByEnrolledAtDesc(courseId).stream().map(this::toDto).toList();
    }

    @Transactional(readOnly = true)
    public Page<EnrollmentDto> listAllAdmin(Pageable pageable) {
        return enrollmentRepo.findAll(pageable).map(this::toDto);
    }

    @Transactional
    public EnrollmentDto toggleLesson(String enrollmentId, String lessonId, Integer minutesSpent, AuthPrincipal student) {
        Enrollment e = enrollmentRepo.findById(enrollmentId)
            .orElseThrow(() -> new EnrollmentApiException(HttpStatus.NOT_FOUND, "Enrollment Not Found", "No enrollment found: " + enrollmentId));
        if (!e.getStudentId().equals(student.userId())) {
            throw new EnrollmentApiException(HttpStatus.FORBIDDEN, "Forbidden", "You can only update your own enrollment progress.");
        }

        Optional<CompletedLesson> existing = completedLessonRepo.findByEnrollmentIdAndLessonId(enrollmentId, lessonId);
        boolean newlyCompletedLesson = existing.isEmpty();
        if (existing.isPresent()) {
            completedLessonRepo.delete(existing.get());
        } else {
            CompletedLesson cl = new CompletedLesson();
            cl.setId(UUID.randomUUID().toString());
            cl.setEnrollmentId(enrollmentId);
            cl.setLessonId(lessonId);
            completedLessonRepo.save(cl);
            e.setLastLessonId(lessonId);
            if (minutesSpent != null && minutesSpent > 0) {
                StudySession session = new StudySession();
                session.setId(UUID.randomUUID().toString());
                session.setStudentId(student.userId());
                session.setCourseId(e.getCourseId());
                session.setMinutes(minutesSpent);
                session.setStudyDate(LocalDate.now());
                studySessionRepo.save(session);
                BigDecimal addedHours = BigDecimal.valueOf(minutesSpent).divide(BigDecimal.valueOf(60), 2, RoundingMode.HALF_UP);
                e.setHoursSpent(e.getHoursSpent().add(addedHours));
            }
        }

        long completedCount = completedLessonRepo.countByEnrollmentId(enrollmentId);
        int totalLessons = contentClient.getTotalLessons(e.getCourseId());
        boolean emitCourseCompleted = false;
        if (totalLessons > 0) {
            BigDecimal pct = BigDecimal.valueOf(completedCount)
                .multiply(BigDecimal.valueOf(100))
                .divide(BigDecimal.valueOf(totalLessons), 2, RoundingMode.HALF_UP)
                .min(BigDecimal.valueOf(100));
            e.setProgressPercent(pct);
            if (pct.compareTo(BigDecimal.valueOf(100)) >= 0) {
                e.setStatus(EnrollmentStatus.COMPLETED);
                if (e.getCompletedAt() == null) e.setCompletedAt(Instant.now());
                if (!e.isCompletionEventEmitted()) {
                    e.setCompletionEventEmitted(true);
                    emitCourseCompleted = true;
                }
            } else {
                e.setStatus(EnrollmentStatus.ACTIVE);
                e.setCompletedAt(null);
            }
        }
        Enrollment saved = enrollmentRepo.save(e);

        if (newlyCompletedLesson) {
            outboxService.enqueue(
                KafkaTopics.LESSON_COMPLETED, saved.getCourseId(), "Enrollment", saved.getId(),
                LessonCompletedEvent.EVENT_TYPE, LessonCompletedEvent.VERSION, MDC.get("correlationId"),
                new LessonCompletedEvent(saved.getId(), saved.getStudentId(), saved.getCourseId(), lessonId, saved.getProgressPercent())
            );
        }
        if (emitCourseCompleted) {
            outboxService.enqueue(
                KafkaTopics.COURSE_COMPLETED, saved.getCourseId(), "Enrollment", saved.getId(),
                CourseCompletedEvent.EVENT_TYPE, CourseCompletedEvent.VERSION, MDC.get("correlationId"),
                new CourseCompletedEvent(saved.getId(), saved.getStudentId(), saved.getCourseId(),
                    saved.getCourseTitle(), saved.getInstructorId(), saved.getProgressPercent())
            );
        }
        return toDto(saved);
    }

    @Transactional(readOnly = true)
    public List<WishlistItemDto> getWishlist(AuthPrincipal student) {
        return wishlistRepo.findByStudentIdOrderByCreatedAtDesc(student.userId()).stream()
            .map(w -> new WishlistItemDto(w.getId(), w.getCourseId(), w.getCreatedAt())).toList();
    }

    @Transactional
    public WishlistItemDto addToWishlist(String courseId, AuthPrincipal student) {
        if (student.role() != UserRole.STUDENT) {
            throw new EnrollmentApiException(HttpStatus.FORBIDDEN, "Forbidden", "Only students can save courses to a wishlist.");
        }
        WishlistItem item = wishlistRepo.findByStudentIdAndCourseId(student.userId(), courseId)
            .orElseGet(() -> {
                WishlistItem w = new WishlistItem();
                w.setId(UUID.randomUUID().toString());
                w.setStudentId(student.userId());
                w.setCourseId(courseId);
                return wishlistRepo.save(w);
            });
        return new WishlistItemDto(item.getId(), item.getCourseId(), item.getCreatedAt());
    }

    @Transactional
    public void removeFromWishlist(String courseId, AuthPrincipal student) {
        wishlistRepo.findByStudentIdAndCourseId(student.userId(), courseId).ifPresent(wishlistRepo::delete);
    }

    @Transactional(readOnly = true)
    public StudentAnalyticsDto studentAnalytics(AuthPrincipal student) {
        List<Enrollment> list = enrollmentRepo.findByStudentIdOrderByEnrolledAtDesc(student.userId());
        long completed = list.stream().filter(e -> e.getStatus() == EnrollmentStatus.COMPLETED).count();
        BigDecimal totalHours = list.stream().map(Enrollment::getHoursSpent).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal avgProgress = avgProgress(list);
        long minutes7d = studySessionRepo.findByStudentIdAndStudyDateGreaterThanEqual(student.userId(), LocalDate.now().minusDays(7))
            .stream().mapToLong(StudySession::getMinutes).sum();
        return new StudentAnalyticsDto(list.size(), completed, list.size() - completed, totalHours, avgProgress, minutes7d);
    }

    @Transactional(readOnly = true)
    public InstructorAnalyticsDto instructorAnalytics(AuthPrincipal instructor) {
        List<Enrollment> list = enrollmentRepo.findByInstructorId(instructor.userId());
        long completed = list.stream().filter(e -> e.getStatus() == EnrollmentStatus.COMPLETED).count();
        long uniqueStudents = list.stream().map(Enrollment::getStudentId).distinct().count();
        return new InstructorAnalyticsDto(list.size(), completed, uniqueStudents, avgProgress(list));
    }

    @Transactional(readOnly = true)
    public AdminAnalyticsDto adminAnalytics() {
        List<Enrollment> list = enrollmentRepo.findAll();
        long completed = list.stream().filter(e -> e.getStatus() == EnrollmentStatus.COMPLETED).count();
        long uniqueStudents = list.stream().map(Enrollment::getStudentId).distinct().count();
        return new AdminAnalyticsDto(list.size(), list.size() - completed, completed, uniqueStudents, avgProgress(list));
    }

    @Transactional(readOnly = true)
    public String exportCsv() {
        StringBuilder sb = new StringBuilder("id,student_id,course_id,course_title,instructor_id,status,progress_percent,hours_spent,enrolled_at,completed_at\n");
        for (Enrollment e : enrollmentRepo.findAll()) {
            sb.append(csv(e.getId())).append(',')
              .append(csv(e.getStudentId())).append(',')
              .append(csv(e.getCourseId())).append(',')
              .append(csv(e.getCourseTitle())).append(',')
              .append(csv(e.getInstructorId())).append(',')
              .append(e.getStatus()).append(',')
              .append(e.getProgressPercent()).append(',')
              .append(e.getHoursSpent()).append(',')
              .append(e.getEnrolledAt()).append(',')
              .append(e.getCompletedAt() != null ? e.getCompletedAt() : "")
              .append('\n');
        }
        return sb.toString();
    }

    private BigDecimal avgProgress(List<Enrollment> list) {
        if (list.isEmpty()) return BigDecimal.ZERO;
        BigDecimal sum = list.stream().map(Enrollment::getProgressPercent).reduce(BigDecimal.ZERO, BigDecimal::add);
        return sum.divide(BigDecimal.valueOf(list.size()), 2, RoundingMode.HALF_UP);
    }

    private String csv(String v) {
        if (v == null) return "";
        String escaped = v.replace("\"", "\"\"");
        return "\"" + escaped + "\"";
    }

    private List<String> completedLessonIds(String enrollmentId) {
        return completedLessonRepo.findByEnrollmentId(enrollmentId).stream().map(CompletedLesson::getLessonId).toList();
    }

    private EnrollmentDto toDto(Enrollment e) {
        return new EnrollmentDto(
            e.getId(), e.getStudentId(), e.getCourseId(), e.getCourseTitle(), e.getInstructorId(),
            e.getStatus(), e.getProgressPercent(), e.getHoursSpent(), e.getLastLessonId(),
            completedLessonIds(e.getId()), e.getEnrolledAt(), e.getCompletedAt(), e.getUpdatedAt()
        );
    }
}
