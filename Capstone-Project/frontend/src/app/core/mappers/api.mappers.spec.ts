import { HttpErrorResponse } from '@angular/common/http';
import { buildApiEndpoints } from '../config/api.config';
import {
  extractPageContent,
  mapAnnouncementDto,
  mapAssignmentDto,
  mapCertificateDto,
  mapCourseDto,
  mapCurriculumDto,
  mapEnrollmentDto,
  mapFeedbackDto,
  mapInstructorQuizDetailDto,
  mapNotificationInboxDto,
  mapStudentQuizDetailDto,
  mapSubmissionDto,
  parseProblemDetail,
} from './api.mappers';

describe('API Endpoints & DTO Mappers', () => {
  it('uses canonical /enrollments and implemented Stage 2/3 backend paths', () => {
    const endpoints = buildApiEndpoints('http://localhost:8080/api/v1');

    expect(endpoints.enrollments.base).toBe('http://localhost:8080/api/v1/enrollments');
    expect(endpoints.enrollments.me).toBe('http://localhost:8080/api/v1/enrollments/me');
    expect(endpoints.enrollments.toggleLesson('e1', 'l1')).toBe(
      'http://localhost:8080/api/v1/enrollments/e1/lessons/l1/toggle'
    );
    expect(endpoints.enrollments.wishlistMe).toBe('http://localhost:8080/api/v1/enrollments/wishlist/me');
    expect(endpoints.certificates.issue).toBe('http://localhost:8080/api/v1/certificates/issue');
    expect(endpoints.certificates.me).toBe('http://localhost:8080/api/v1/certificates/me');
    expect(endpoints.certificates.verify('LS-123')).toBe(
      'http://localhost:8080/api/v1/certificates/verify/LS-123'
    );
    expect(endpoints.certificates.updateStatus('c1')).toBe(
      'http://localhost:8080/api/v1/certificates/c1/status'
    );
    expect(endpoints.assessments.quizManage('q1')).toBe(
      'http://localhost:8080/api/v1/assessments/quizzes/q1/manage'
    );
    expect(endpoints.assessments.quizAttempts('q1')).toBe(
      'http://localhost:8080/api/v1/assessments/quizzes/q1/attempts'
    );
    expect(endpoints.content.curriculum('crs-1')).toBe(
      'http://localhost:8080/api/v1/content/courses/crs-1/curriculum'
    );
    expect(endpoints.content.lessonNote('les-1')).toBe(
      'http://localhost:8080/api/v1/content/lessons/les-1/note'
    );
    expect(endpoints.notifications.readAll).toBe(
      'http://localhost:8080/api/v1/notifications/read-all'
    );
    expect(endpoints.feedback.publicTestimonials).toBe(
      'http://localhost:8080/api/v1/public/testimonials'
    );
    expect(endpoints.auth.logout).toBe('http://localhost:8080/api/v1/auth/logout');
    expect(JSON.stringify(endpoints)).not.toContain('/enrolments');
    expect(JSON.stringify(endpoints)).not.toContain('/internal/');
  });

  it('unwraps Spring Page<T> responses and parses RFC 7807 ProblemDetail errors', () => {
    expect(
      extractPageContent({
        content: [{ id: '1' }, { id: '2' }],
        totalElements: 2,
        totalPages: 1,
        size: 10,
        number: 0,
      })
    ).toEqual([{ id: '1' }, { id: '2' }]);
    expect(extractPageContent(null)).toEqual([]);

    const httpError = new HttpErrorResponse({
      status: 403,
      statusText: 'Forbidden',
      error: {
        title: 'Forbidden',
        status: 403,
        detail: 'Only instructors may modify this course.',
        instance: '/api/v1/courses/c-1',
      },
    });
    expect(parseProblemDetail(httpError)).toEqual({
      title: 'Forbidden',
      status: 403,
      detail: 'Only instructors may modify this course.',
      instance: '/api/v1/courses/c-1',
      errors: undefined,
    });
  });

  it('maps course, curriculum, enrollment, assignment, and submission DTOs accurately', () => {
    const sections = mapCurriculumDto({
      courseId: 'crs-1',
      sectionCount: 1,
      totalLessons: 1,
      totalDurationMinutes: 25,
      hasFullAccess: true,
      sections: [
        {
          id: 'sec-1',
          courseId: 'crs-1',
          title: 'Foundations',
          sortOrder: 1,
          lessons: [
            {
              id: 'les-1',
              sectionId: 'sec-1',
              courseId: 'crs-1',
              title: 'Intro',
              lessonType: 'ARTICLE',
              durationMinutes: 25,
              videoUrl: null,
              articleContent: 'Detailed lesson guide.',
              freePreview: true,
              locked: false,
              sortOrder: 1,
              resources: [
                {
                  id: 'res-1',
                  lessonId: 'les-1',
                  name: 'Slides Deck',
                  resourceType: 'SLIDES',
                  url: 'https://example.com/slides.pdf',
                  storageKey: null,
                  sizeBytes: 2048,
                  createdAt: '2026-01-01T00:00:00Z',
                },
              ],
            },
          ],
        },
      ],
    });

    expect(sections[0].lessons[0].type).toBe('READING');
    expect(sections[0].lessons[0].resources[0]).toEqual({
      id: 'res-1',
      title: 'Slides Deck',
      type: 'SLIDES',
      url: 'https://example.com/slides.pdf',
      size: '2.0 KB',
    });

    const course = mapCourseDto(
      {
        id: 'crs-1',
        title: 'Spring Microservices',
        subtitle: 'Enterprise Java',
        description: 'Deep dive into Spring Cloud.',
        categoryId: 'cat-1',
        categoryName: 'Backend',
        instructorId: 'ins-1',
        instructorName: 'Dr. Elena Vance',
        level: 'Intermediate',
        price: 0,
        durationHours: 14,
        thumbnailUrl: '/images/course-cloud.jpg',
        rating: 4.8,
        reviewCount: 42,
        enrolledCount: 250,
        completionRate: 78.5,
        status: 'PUBLISHED',
        featured: true,
        rejectionReason: null,
        language: 'English',
        outcomes: ['Build API gateways'],
        skills: ['Java', 'Spring'],
        requirements: ['JDK 21'],
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-02T00:00:00Z',
      },
      sections
    );
    expect(course.thumbnail).toBe('/images/course-cloud.jpg');
    expect(course.sections.length).toBe(1);

    const enrolment = mapEnrollmentDto({
      id: 'enr-1',
      studentId: 'stu-1',
      courseId: 'crs-1',
      courseTitle: 'Spring Microservices',
      instructorId: 'ins-1',
      status: 'ACTIVE',
      progressPercent: 50,
      hoursSpent: 6.5,
      lastLessonId: 'les-1',
      completedLessonIds: ['les-1'],
      enrolledAt: '2026-01-03T00:00:00Z',
      completedAt: null,
      updatedAt: '2026-01-04T00:00:00Z',
    });
    expect(enrolment.lastAccessedAt).toBe('2026-01-04T00:00:00Z');
    expect(enrolment.completedLessonIds).toEqual(['les-1']);

    const assignment = mapAssignmentDto({
      id: 'asn-1',
      courseId: 'crs-1',
      instructorId: 'ins-1',
      title: 'Gateway Design',
      description: 'Submit architecture diagram.',
      dueDate: '2026-02-01T00:00:00Z',
      maxMarks: 100,
      passingScore: 60,
      mandatory: true,
      createdAt: '2026-01-05T00:00:00Z',
    });
    expect(assignment.maxPoints).toBe(100);
    expect(assignment.rubric).toContain('Mandatory');

    const submission = mapSubmissionDto(
      {
        id: 'sub-1',
        assignmentId: 'asn-1',
        courseId: 'crs-1',
        studentId: 'stu-1',
        studentName: 'Aarav Mehta',
        contentUrl: 'https://example.com/work.pdf',
        contentText: 'Completed diagram',
        marks: 92,
        feedback: 'Great work',
        status: 'GRADED',
        published: true,
        submittedAt: '2026-01-20T00:00:00Z',
        gradedAt: '2026-01-21T00:00:00Z',
      },
      100
    );
    expect(submission.score).toBe(92);
    expect(submission.fileName).toBe('https://example.com/work.pdf');
  });

  it('never exposes answer keys in student quiz mapper while preserving them for instructor view', () => {
    const rawStudentQuestion = {
      id: 'q1',
      prompt: 'What is RS256?',
      options: ['Symmetric', 'Asymmetric RSA + SHA-256'],
      sortOrder: 0,
      correctIndex: 1,
      explanation: 'SHOULD NOT LEAK',
    };

    const studentQuiz = mapStudentQuizDetailDto({
      id: 'quiz-1',
      courseId: 'crs-1',
      title: 'Security Basics',
      description: 'Core JWT concepts',
      durationMinutes: 15,
      maxAttempts: 3,
      passingScore: 70,
      mandatory: true,
      attemptsUsed: 1,
      attemptsRemaining: 2,
      questions: [rawStudentQuestion],
    });

    expect('correctIndex' in studentQuiz.questions[0]).toBe(false);
    expect('explanation' in studentQuiz.questions[0]).toBe(false);
    expect(studentQuiz.maxAttempts).toBe(3);

    const instructorQuiz = mapInstructorQuizDetailDto({
      id: 'quiz-1',
      courseId: 'crs-1',
      title: 'Security Basics',
      description: 'Core JWT concepts',
      durationMinutes: 15,
      maxAttempts: 3,
      passingScore: 70,
      mandatory: true,
      questions: [
        {
          id: 'q1',
          prompt: 'What is RS256?',
          options: ['Symmetric', 'Asymmetric RSA + SHA-256'],
          correctIndex: 1,
          explanation: 'Uses RSA keypair with SHA-256.',
          sortOrder: 0,
        },
      ],
    });

    expect(instructorQuiz.questions[0].correctIndex).toBe(1);
    expect(instructorQuiz.questions[0].explanation).toBe('Uses RSA keypair with SHA-256.');
  });

  it('maps certificate, notification inbox, announcement, and feedback DTOs', () => {
    const cert = mapCertificateDto({
      id: 'cert-1',
      certificateCode: 'LS-2026-0001',
      studentId: 'stu-1',
      studentName: 'Aarav Mehta',
      courseId: 'crs-1',
      courseTitle: 'Spring Microservices',
      instructorName: 'Dr. Elena Vance',
      finalGrade: 94.5,
      status: 'VALID',
      issuedAt: '2026-02-10T00:00:00Z',
      updatedAt: null,
    });
    expect(cert.finalGrade).toBe('94.5%');

    const inbox = mapNotificationInboxDto({
      unreadCount: 1,
      items: [
        {
          id: 'n-1',
          targetType: 'ROLE',
          targetValue: 'STUDENT',
          notificationType: 'ASSESSMENT',
          title: 'Grade published',
          message: 'Your assignment grade is live.',
          linkUrl: '/student/results',
          read: false,
          createdAt: '2026-02-11T00:00:00Z',
        },
      ],
    });
    expect(inbox.unreadCount).toBe(1);
    expect(inbox.items[0].userId).toBe('ROLE_STUDENT');
    expect(inbox.items[0].type).toBe('GRADE');

    const ann = mapAnnouncementDto({
      id: 'a-1',
      title: 'Maintenance Window',
      body: 'Scheduled upgrade Sunday.',
      audience: 'STUDENT',
      createdBy: 'adm-1',
      createdAt: '2026-02-12T00:00:00Z',
    });
    expect(ann.message).toBe('Scheduled upgrade Sunday.');
    expect(ann.audience).toBe('STUDENT');

    const fb = mapFeedbackDto({
      id: 'f-1',
      courseId: 'crs-1',
      instructorId: 'ins-1',
      studentId: 'stu-1',
      studentName: 'Aarav Mehta',
      rating: 5,
      comment: 'Excellent pacing.',
      status: 'VISIBLE',
      instructorReply: 'Thank you!',
      repliedAt: '2026-02-13T00:00:00Z',
      createdAt: '2026-02-12T00:00:00Z',
      updatedAt: null,
    });
    expect(fb.instructorReply).toBe('Thank you!');
    expect(fb.status).toBe('VISIBLE');
  });
});
