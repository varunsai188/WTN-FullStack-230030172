package edu.learnsphere.course.service;

import edu.learnsphere.course.dto.CategoryRequest;
import edu.learnsphere.course.dto.CourseUpsertRequest;
import edu.learnsphere.course.entity.*;
import edu.learnsphere.course.exception.CourseApiException;
import edu.learnsphere.course.kafka.OutboxService;
import edu.learnsphere.course.repository.CategoryRepository;
import edu.learnsphere.course.repository.CourseApprovalHistoryRepository;
import edu.learnsphere.course.repository.CourseRepository;
import edu.learnsphere.security.AuthPrincipal;
import edu.learnsphere.security.UserRole;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CourseServiceTest {

    @Mock private CourseRepository courseRepo;
    @Mock private CategoryRepository categoryRepo;
    @Mock private CourseApprovalHistoryRepository historyRepo;
    @Mock private OutboxService outboxService;

    private CourseService service;

    private final AuthPrincipal instructor1 = new AuthPrincipal("ins-1", "ins1@ls.edu", UserRole.INSTRUCTOR);
    private final AuthPrincipal instructor2 = new AuthPrincipal("ins-2", "ins2@ls.edu", UserRole.INSTRUCTOR);
    private final AuthPrincipal admin = new AuthPrincipal("adm-1", "adm@ls.edu", UserRole.ADMIN);
    private final AuthPrincipal student = new AuthPrincipal("stu-1", "stu@ls.edu", UserRole.STUDENT);

    @BeforeEach
    void setUp() {
        service = new CourseService(courseRepo, categoryRepo, historyRepo, outboxService);
    }

    private Course makeCourse(String id, String ownerId, CourseStatus status) {
        Course c = new Course();
        c.setId(id);
        c.setTitle("Test Course");
        c.setSubtitle("Sub");
        c.setDescription("Description");
        c.setCategoryId("cat-1");
        c.setCategoryName("Backend");
        c.setInstructorId(ownerId);
        c.setInstructorName("Instructor");
        c.setLevel(CourseLevel.Intermediate);
        c.setPrice(BigDecimal.ZERO);
        c.setDurationHours(16);
        c.setStatus(status);
        return c;
    }

    @Test
    void createCourseRejectsStudent() {
        var req = new CourseUpsertRequest("Title", "Sub", "Long desc text", "cat-1",
            CourseLevel.Beginner, BigDecimal.ZERO, 10, null, null, "English", "Name", List.of(), List.of(), List.of());
        CourseApiException ex = assertThrows(CourseApiException.class, () -> service.createCourse(req, student));
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatus());
    }

    @Test
    void submitOnlyAllowsDraftOrRejected() {
        Course published = makeCourse("c1", "ins-1", CourseStatus.PUBLISHED);
        when(courseRepo.findById("c1")).thenReturn(Optional.of(published));

        CourseApiException ex = assertThrows(CourseApiException.class, () -> service.submitForApproval("c1", instructor1));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
    }

    @Test
    void approveAndRejectRequirePendingStatusAndAdminRole() {
        Course draft = makeCourse("c1", "ins-1", CourseStatus.DRAFT);
        when(courseRepo.findById("c1")).thenReturn(Optional.of(draft));

        CourseApiException notAdmin = assertThrows(CourseApiException.class, () -> service.approveCourse("c1", instructor1));
        assertEquals(HttpStatus.FORBIDDEN, notAdmin.getStatus());

        CourseApiException wrongState = assertThrows(CourseApiException.class, () -> service.approveCourse("c1", admin));
        assertEquals(HttpStatus.BAD_REQUEST, wrongState.getStatus());

        Course pending = makeCourse("c2", "ins-1", CourseStatus.PENDING_APPROVAL);
        when(courseRepo.findById("c2")).thenReturn(Optional.of(pending));
        when(courseRepo.save(any(Course.class))).thenAnswer(i -> i.getArgument(0));

        var approved = service.approveCourse("c2", admin);
        assertEquals(CourseStatus.PUBLISHED, approved.status());
        verify(historyRepo).save(any(CourseApprovalHistory.class));
    }

    @Test
    void rejectRecordsReasonAndClearsOnResubmit() {
        Course pending = makeCourse("c1", "ins-1", CourseStatus.PENDING_APPROVAL);
        when(courseRepo.findById("c1")).thenReturn(Optional.of(pending));
        when(courseRepo.save(any(Course.class))).thenAnswer(i -> i.getArgument(0));

        var rejected = service.rejectCourse("c1", " Add prerequisites ", admin);
        assertEquals(CourseStatus.REJECTED, rejected.status());
        assertEquals("Add prerequisites", rejected.rejectionReason());

        var resubmitted = service.submitForApproval("c1", instructor1);
        assertEquals(CourseStatus.PENDING_APPROVAL, resubmitted.status());
        assertNull(resubmitted.rejectionReason());
    }

    @Test
    void deleteCourseBlocksNonOwnerAndBlocksInstructorDeletingPublished() {
        Course published = makeCourse("c1", "ins-1", CourseStatus.PUBLISHED);
        when(courseRepo.findById("c1")).thenReturn(Optional.of(published));

        assertEquals(HttpStatus.FORBIDDEN,
            assertThrows(CourseApiException.class, () -> service.deleteCourse("c1", instructor2)).getStatus());
        assertEquals(HttpStatus.BAD_REQUEST,
            assertThrows(CourseApiException.class, () -> service.deleteCourse("c1", instructor1)).getStatus());

        service.deleteCourse("c1", admin);
        verify(courseRepo).delete(published);
    }

    @Test
    void deleteCategoryBlocksWhenInUse() {
        when(courseRepo.countByCategoryId("cat-1")).thenReturn(3L);
        CourseApiException ex = assertThrows(CourseApiException.class, () -> service.deleteCategory("cat-1", admin));
        assertEquals(HttpStatus.CONFLICT, ex.getStatus());
    }

    @Test
    void createCategoryRejectsDuplicates() {
        when(categoryRepo.existsByNameIgnoreCase("Backend")).thenReturn(true);
        CourseApiException ex = assertThrows(CourseApiException.class,
            () -> service.createCategory(new CategoryRequest("Backend", "desc", "code", "#111111"), admin));
        assertEquals(HttpStatus.CONFLICT, ex.getStatus());
    }

    @Test
    void listPublishedMapsDurationAndPriceFilters() {
        var pageable = PageRequest.of(0, 10);
        when(courseRepo.searchCourses(eq(CourseStatus.PUBLISHED), isNull(), isNull(), isNull(), isNull(), isNull(),
            eq(true), eq(false), eq(15), eq(22), eq("java"), eq(pageable)))
            .thenReturn(new PageImpl<>(List.of(makeCourse("c1", "ins-1", CourseStatus.PUBLISHED))));

        var page = service.listPublished("java", null, null, "free", null, "medium", null, null, pageable);
        assertEquals(1, page.getTotalElements());
    }
}
