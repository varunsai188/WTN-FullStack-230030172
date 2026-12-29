import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { APP_RUNTIME_CONFIG } from '../app-runtime.config';
import { AssessmentApiService } from './assessment-api.service';
import { CertificateApiService } from './certificate-api.service';
import { ContentApiService } from './content-api.service';
import { CourseApiService } from './course-api.service';
import { EnrollmentApiService } from './enrollment-api.service';
import { FeedbackApiService } from './feedback-api.service';
import { NotificationApiService } from './notification-api.service';
import { UserApiService } from './user-api.service';

const API_BASE = 'http://localhost:8080/api/v1';

describe('Stage 4 Domain API Services', () => {
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        { provide: APP_RUNTIME_CONFIG, useValue: { useMockApi: false, apiBaseUrl: API_BASE } },
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('CourseApiService hits exact public, instructor, admin, and category endpoints', () => {
    const svc = TestBed.inject(CourseApiService);

    svc.listPublicCourses({ q: 'spring', level: 'Intermediate', featured: true, page: 1, size: 12 }).subscribe();
    const listReq = httpMock.expectOne((r) => r.url === `${API_BASE}/courses`);
    expect(listReq.request.params.get('q')).toBe('spring');
    expect(listReq.request.params.get('level')).toBe('Intermediate');
    expect(listReq.request.params.get('featured')).toBe('true');
    expect(listReq.request.params.get('page')).toBe('1');
    listReq.flush({ content: [], totalElements: 0, totalPages: 0, size: 12, number: 1 });

    svc.listMyCourses(0, 50).subscribe();
    httpMock.expectOne((r) => r.url === `${API_BASE}/courses/mine`).flush({ content: [], totalElements: 0, totalPages: 0, size: 50, number: 0 });

    svc.listAdminCourses({ status: 'PENDING_APPROVAL' }).subscribe();
    const adminReq = httpMock.expectOne((r) => r.url === `${API_BASE}/admin/courses`);
    expect(adminReq.request.params.get('status')).toBe('PENDING_APPROVAL');
    adminReq.flush({ content: [], totalElements: 0, totalPages: 0, size: 50, number: 0 });

    svc.approveCourse('c-1').subscribe();
    httpMock.expectOne({ method: 'POST', url: `${API_BASE}/courses/c-1/approve` }).flush({});

    svc.rejectCourse('c-1', 'Add labs').subscribe();
    const rej = httpMock.expectOne({ method: 'POST', url: `${API_BASE}/courses/c-1/reject` });
    expect(rej.request.body).toEqual({ reason: 'Add labs' });
    rej.flush({});

    svc.setFeatured('c-1', true).subscribe();
    const feat = httpMock.expectOne({ method: 'PATCH', url: `${API_BASE}/courses/c-1/featured` });
    expect(feat.request.body).toEqual({ featured: true });
    feat.flush({});

    svc.createCategory({ name: 'Cloud', description: 'Cloud tracks' }).subscribe();
    httpMock.expectOne({ method: 'POST', url: `${API_BASE}/categories` }).flush({});
  });

  it('ContentApiService hits curriculum, section/lesson/resource CRUD, and note endpoints', () => {
    const svc = TestBed.inject(ContentApiService);

    svc.getCurriculum('c-1').subscribe();
    httpMock.expectOne(`${API_BASE}/content/courses/c-1/curriculum`).flush({});

    svc.createSection('c-1', { title: 'Intro', sortOrder: 1 }).subscribe();
    httpMock.expectOne({ method: 'POST', url: `${API_BASE}/content/courses/c-1/sections` }).flush({});

    svc.createLesson('s-1', { title: 'L1', lessonType: 'VIDEO', durationMinutes: 10, freePreview: true, sortOrder: 1 }).subscribe();
    httpMock.expectOne({ method: 'POST', url: `${API_BASE}/content/sections/s-1/lessons` }).flush({});

    svc.saveLessonNote('l-1', 'Key takeaway').subscribe();
    const noteReq = httpMock.expectOne({ method: 'PUT', url: `${API_BASE}/content/lessons/l-1/note` });
    expect(noteReq.request.body).toEqual({ content: 'Key takeaway' });
    noteReq.flush({});
  });

  it('EnrollmentApiService uses canonical /enrollments paths for progress, wishlist, analytics, and CSV export', () => {
    const svc = TestBed.inject(EnrollmentApiService);

    svc.enroll('c-1').subscribe();
    httpMock.expectOne({ method: 'POST', url: `${API_BASE}/enrollments` }).flush({});

    svc.toggleLessonCompletion('e-1', 'l-1', 15).subscribe();
    const tog = httpMock.expectOne({ method: 'POST', url: `${API_BASE}/enrollments/e-1/lessons/l-1/toggle` });
    expect(tog.request.body).toEqual({ minutesSpent: 15 });
    tog.flush({});

    svc.addToWishlist('c-2').subscribe();
    httpMock.expectOne({ method: 'POST', url: `${API_BASE}/enrollments/wishlist/c-2` }).flush({});

    svc.getStudentAnalytics().subscribe();
    httpMock.expectOne(`${API_BASE}/enrollments/analytics/student/me`).flush({});

    svc.exportEnrollmentsCsv().subscribe();
    const csvReq = httpMock.expectOne(`${API_BASE}/enrollments/export`);
    expect(csvReq.request.responseType).toBe('blob');
    csvReq.flush(new Blob(['a,b']));
  });

  it('AssessmentApiService hits student-safe quiz, instructor manage, attempts, grading, and eligibility endpoints', () => {
    const svc = TestBed.inject(AssessmentApiService);

    svc.getStudentQuizDetail('q-1').subscribe();
    httpMock.expectOne(`${API_BASE}/assessments/quizzes/q-1`).flush({});

    svc.getInstructorQuizManage('q-1').subscribe();
    httpMock.expectOne(`${API_BASE}/assessments/quizzes/q-1/manage`).flush({});

    svc.submitQuizAttempt('q-1', [0, 1]).subscribe();
    const att = httpMock.expectOne({ method: 'POST', url: `${API_BASE}/assessments/quizzes/q-1/attempts` });
    expect(att.request.body).toEqual({ answers: [0, 1] });
    att.flush({});

    svc.gradeSubmission('sub-1', { marks: 90, feedback: 'Solid', published: true }).subscribe();
    const gr = httpMock.expectOne({ method: 'PATCH', url: `${API_BASE}/assessments/submissions/sub-1/grade` });
    expect(gr.request.body.published).toBe(true);
    gr.flush({});

    svc.checkEligibility('c-1').subscribe();
    httpMock.expectOne(`${API_BASE}/assessments/eligibility/c-1`).flush({});
  });

  it('CertificateApiService, NotificationApiService, FeedbackApiService, and UserApiService match backend contracts', () => {
    const certSvc = TestBed.inject(CertificateApiService);
    certSvc.issueCertificate('c-1', 'Aarav').subscribe();
    httpMock.expectOne({ method: 'POST', url: `${API_BASE}/certificates/issue` }).flush({});
    certSvc.updateStatus('cert-1', 'REVOKED', 'Fraud').subscribe();
    const certPatch = httpMock.expectOne({ method: 'PATCH', url: `${API_BASE}/certificates/cert-1/status` });
    expect(certPatch.request.body).toEqual({ status: 'REVOKED', reason: 'Fraud' });
    certPatch.flush({});

    const notifSvc = TestBed.inject(NotificationApiService);
    notifSvc.getMyInbox().subscribe();
    httpMock.expectOne(`${API_BASE}/notifications/me`).flush({ unreadCount: 0, items: [] });
    notifSvc.markAllRead().subscribe();
    httpMock.expectOne({ method: 'PATCH', url: `${API_BASE}/notifications/read-all` }).flush(null);
    notifSvc.createAnnouncement({ title: 'T', body: 'Body text here', audience: 'ALL' }).subscribe();
    httpMock.expectOne({ method: 'POST', url: `${API_BASE}/announcements` }).flush({});

    const fbSvc = TestBed.inject(FeedbackApiService);
    fbSvc.getPublicTestimonials().subscribe();
    httpMock.expectOne(`${API_BASE}/public/testimonials`).flush([]);
    fbSvc.replyToFeedback('f-1', 'Thanks!').subscribe();
    httpMock.expectOne({ method: 'POST', url: `${API_BASE}/feedback/f-1/reply` }).flush({});
    fbSvc.moderateFeedback('f-1', 'HIDDEN').subscribe();
    httpMock.expectOne({ method: 'PATCH', url: `${API_BASE}/feedback/f-1/moderate` }).flush({});

    const userSvc = TestBed.inject(UserApiService);
    userSvc.listUsers({ role: 'INSTRUCTOR', status: 'ACTIVE' }).subscribe();
    const uReq = httpMock.expectOne((r) => r.url === `${API_BASE}/users`);
    expect(uReq.request.params.get('role')).toBe('INSTRUCTOR');
    expect(uReq.request.params.get('status')).toBe('ACTIVE');
    uReq.flush({ content: [], totalElements: 0, totalPages: 0, size: 50, number: 0 });
    userSvc.updateStatus('u-1', 'SUSPENDED').subscribe();
    httpMock.expectOne({ method: 'PATCH', url: `${API_BASE}/users/u-1/status` }).flush({});
  });
});
