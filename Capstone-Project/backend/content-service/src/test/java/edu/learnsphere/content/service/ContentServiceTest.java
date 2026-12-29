package edu.learnsphere.content.service;

import edu.learnsphere.content.client.CourseServiceClient;
import edu.learnsphere.content.client.CourseServiceClient.CourseSummary;
import edu.learnsphere.content.client.EnrollmentServiceClient;
import edu.learnsphere.content.dto.ContentDtos.SectionRequest;
import edu.learnsphere.content.entity.CourseSection;
import edu.learnsphere.content.entity.Lesson;
import edu.learnsphere.content.entity.LessonResource;
import edu.learnsphere.content.entity.LessonType;
import edu.learnsphere.content.exception.ContentApiException;
import edu.learnsphere.content.repository.CourseSectionRepository;
import edu.learnsphere.content.repository.LessonNoteRepository;
import edu.learnsphere.content.repository.LessonRepository;
import edu.learnsphere.content.repository.LessonResourceRepository;
import edu.learnsphere.security.AuthPrincipal;
import edu.learnsphere.security.UserRole;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ContentServiceTest {

    @Mock private CourseSectionRepository sectionRepo;
    @Mock private LessonRepository lessonRepo;
    @Mock private LessonResourceRepository resourceRepo;
    @Mock private LessonNoteRepository noteRepo;
    @Mock private CourseServiceClient courseClient;
    @Mock private EnrollmentServiceClient enrollmentClient;

    private ContentService service;

    @BeforeEach
    void setUp() {
        service = new ContentService(sectionRepo, lessonRepo, resourceRepo, noteRepo, courseClient, enrollmentClient);
    }

    @Test
    void publicCurriculumRedactsNonPreviewLessonsAndResources() {
        CourseSection s = new CourseSection();
        s.setId("s1"); s.setCourseId("c1"); s.setTitle("Intro"); s.setSortOrder(0);

        Lesson preview = new Lesson();
        preview.setId("l1"); preview.setSectionId("s1"); preview.setCourseId("c1");
        preview.setTitle("Welcome"); preview.setLessonType(LessonType.VIDEO); preview.setDurationMinutes(5);
        preview.setVideoUrl("https://cdn/welcome.mp4"); preview.setFreePreview(true); preview.setSortOrder(0);

        Lesson locked = new Lesson();
        locked.setId("l2"); locked.setSectionId("s1"); locked.setCourseId("c1");
        locked.setTitle("Deep Dive"); locked.setLessonType(LessonType.ARTICLE); locked.setDurationMinutes(20);
        locked.setArticleContent("Secret body"); locked.setFreePreview(false); locked.setSortOrder(1);

        LessonResource res = new LessonResource();
        res.setId("r1"); res.setLessonId("l2"); res.setName("Slides.pdf"); res.setResourceType("PDF"); res.setUrl("https://cdn/slides.pdf");

        when(sectionRepo.findByCourseIdOrderBySortOrderAsc("c1")).thenReturn(List.of(s));
        when(lessonRepo.findByCourseIdOrderBySortOrderAsc("c1")).thenReturn(List.of(preview, locked));
        when(resourceRepo.findByLessonIdIn(List.of("l1", "l2"))).thenReturn(List.of(res));

        var dto = service.getCurriculum("c1", null, null);
        assertFalse(dto.hasFullAccess());
        assertEquals(25, dto.totalDurationMinutes());
        var lessons = dto.sections().getFirst().lessons();
        assertFalse(lessons.get(0).locked());
        assertEquals("https://cdn/welcome.mp4", lessons.get(0).videoUrl());
        assertTrue(lessons.get(1).locked());
        assertNull(lessons.get(1).articleContent());
        assertTrue(lessons.get(1).resources().isEmpty());
    }

    @Test
    void createSectionRejectsNonOwnerInstructor() {
        AuthPrincipal ins2 = new AuthPrincipal("ins-2", "ins2@ls.edu", UserRole.INSTRUCTOR);
        when(courseClient.getCourse("c1", "Bearer x"))
            .thenReturn(Optional.of(new CourseSummary("c1", "ins-1", "DRAFT")));

        ContentApiException ex = assertThrows(ContentApiException.class,
            () -> service.createSection("c1", new SectionRequest("Module 1", 0), ins2, "Bearer x"));
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatus());
    }

    @Test
    void enrolledStudentGetsUnlockedCurriculum() {
        AuthPrincipal stu = new AuthPrincipal("stu-1", "s@ls.edu", UserRole.STUDENT);
        CourseSection s = new CourseSection();
        s.setId("s1"); s.setCourseId("c1"); s.setTitle("Intro"); s.setSortOrder(0);
        Lesson locked = new Lesson();
        locked.setId("l2"); locked.setSectionId("s1"); locked.setCourseId("c1");
        locked.setTitle("Deep Dive"); locked.setLessonType(LessonType.ARTICLE); locked.setDurationMinutes(20);
        locked.setArticleContent("Full body"); locked.setFreePreview(false); locked.setSortOrder(1);

        when(enrollmentClient.isStudentEnrolled("c1", "Bearer t")).thenReturn(true);
        when(sectionRepo.findByCourseIdOrderBySortOrderAsc("c1")).thenReturn(List.of(s));
        when(lessonRepo.findByCourseIdOrderBySortOrderAsc("c1")).thenReturn(List.of(locked));
        when(resourceRepo.findByLessonIdIn(List.of("l2"))).thenReturn(List.of());

        var dto = service.getCurriculum("c1", stu, "Bearer t");
        assertTrue(dto.hasFullAccess());
        assertEquals("Full body", dto.sections().getFirst().lessons().getFirst().articleContent());
    }
}
