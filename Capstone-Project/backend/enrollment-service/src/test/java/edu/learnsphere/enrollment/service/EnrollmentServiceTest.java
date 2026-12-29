package edu.learnsphere.enrollment.service;

import edu.learnsphere.enrollment.client.ContentServiceClient;
import edu.learnsphere.enrollment.client.CourseServiceClient;
import edu.learnsphere.enrollment.client.CourseServiceClient.CourseSummary;
import edu.learnsphere.enrollment.entity.Enrollment;
import edu.learnsphere.enrollment.entity.EnrollmentStatus;
import edu.learnsphere.enrollment.exception.EnrollmentApiException;
import edu.learnsphere.enrollment.kafka.OutboxService;
import edu.learnsphere.enrollment.repository.CompletedLessonRepository;
import edu.learnsphere.enrollment.repository.EnrollmentRepository;
import edu.learnsphere.enrollment.repository.StudySessionRepository;
import edu.learnsphere.enrollment.repository.WishlistItemRepository;
import edu.learnsphere.security.AuthPrincipal;
import edu.learnsphere.security.UserRole;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class EnrollmentServiceTest {

    @Mock private EnrollmentRepository enrollmentRepo;
    @Mock private CompletedLessonRepository completedLessonRepo;
    @Mock private StudySessionRepository studySessionRepo;
    @Mock private WishlistItemRepository wishlistRepo;
    @Mock private CourseServiceClient courseClient;
    @Mock private ContentServiceClient contentClient;
    @Mock private OutboxService outboxService;

    private EnrollmentService service;

    private final AuthPrincipal student = new AuthPrincipal("stu-1", "s@ls.edu", UserRole.STUDENT);
    private final AuthPrincipal instructor = new AuthPrincipal("ins-1", "i@ls.edu", UserRole.INSTRUCTOR);

    @BeforeEach
    void setUp() {
        service = new EnrollmentService(enrollmentRepo, completedLessonRepo, studySessionRepo, wishlistRepo, courseClient, contentClient, outboxService);
    }

    @Test
    void enrollRejectsNonStudentsAndDraftCourses() {
        assertEquals(HttpStatus.FORBIDDEN,
            assertThrows(EnrollmentApiException.class, () -> service.enroll("c1", instructor, "Bearer x")).getStatus());

        when(enrollmentRepo.existsByStudentIdAndCourseId("stu-1", "c1")).thenReturn(false);
        when(courseClient.getCourse("c1", "Bearer x"))
            .thenReturn(Optional.of(new CourseSummary("c1", "Draft Course", "ins-1", "DRAFT")));
        assertEquals(HttpStatus.BAD_REQUEST,
            assertThrows(EnrollmentApiException.class, () -> service.enroll("c1", student, "Bearer x")).getStatus());
    }

    @Test
    void toggleLessonMarksEnrollmentCompletedAtHundredPercent() {
        Enrollment e = new Enrollment();
        e.setId("enr-1"); e.setStudentId("stu-1"); e.setCourseId("c1");
        e.setCourseTitle("Java"); e.setInstructorId("ins-1"); e.setStatus(EnrollmentStatus.ACTIVE);
        e.setProgressPercent(BigDecimal.ZERO); e.setHoursSpent(BigDecimal.ZERO);

        when(enrollmentRepo.findById("enr-1")).thenReturn(Optional.of(e));
        when(completedLessonRepo.findByEnrollmentIdAndLessonId("enr-1", "l2")).thenReturn(Optional.empty());
        when(completedLessonRepo.countByEnrollmentId("enr-1")).thenReturn(2L);
        when(contentClient.getTotalLessons("c1")).thenReturn(2);
        when(enrollmentRepo.save(any(Enrollment.class))).thenAnswer(i -> i.getArgument(0));
        when(completedLessonRepo.findByEnrollmentId("enr-1")).thenReturn(List.of());

        var res = service.toggleLesson("enr-1", "l2", 30, student);
        assertEquals(EnrollmentStatus.COMPLETED, res.status());
        assertEquals(0, new BigDecimal("100.00").compareTo(res.progressPercent()));
        assertEquals(0, new BigDecimal("0.50").compareTo(res.hoursSpent()));
        assertNotNull(res.completedAt());
    }
}
