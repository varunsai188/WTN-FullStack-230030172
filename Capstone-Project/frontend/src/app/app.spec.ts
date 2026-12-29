import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { AuthService } from './core/services/auth.service';
import { LearnSphereStoreService } from './core/services/learnsphere-store.service';

describe('LearnSphere LMS Core', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('should create the root app shell', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should seed realistic courses, categories, users, and certificates', () => {
    const store = TestBed.inject(LearnSphereStoreService);
    expect(store.categories().length).toBeGreaterThanOrEqual(6);
    expect(store.publishedCourses().length).toBeGreaterThanOrEqual(8);
    expect(store.instructors().length).toBeGreaterThanOrEqual(4);
    expect(store.students().length).toBeGreaterThanOrEqual(5);
    expect(store.certificates().length).toBeGreaterThanOrEqual(2);
  });

  it('should enrol a student and auto-issue a certificate upon completing all lessons', () => {
    const store = TestBed.inject(LearnSphereStoreService);
    const student = store.students()[0];
    const targetCourse = store.publishedCourses().find((c) => c.id === 'crs-sql-tuning')!;
    expect(targetCourse).toBeTruthy();

    const enrolRes = store.enrolInCourse(student, targetCourse.id);
    expect(enrolRes.success).toBe(true);

    const allLessons = targetCourse.sections.flatMap((s) => s.lessons);
    let certIssued = false;
    for (const lesson of allLessons) {
      const res = store.toggleLessonCompletion(student, targetCourse.id, lesson.id);
      if (res.certIssued) certIssued = true;
    }

    expect(certIssued).toBe(true);
    const updatedEnrolment = store.getEnrolment(student.id, targetCourse.id);
    expect(updatedEnrolment?.progressPercent).toBe(100);
    expect(updatedEnrolment?.status).toBe('COMPLETED');
  });

  it('should support instructor course submission and admin approval flow', () => {
    const store = TestBed.inject(LearnSphereStoreService);
    const instructor = store.instructors()[0];
    const admin = store.users().find((u) => u.role === 'ADMIN')!;

    const created = store.createCourse(instructor, {
      title: 'Distributed Caching with Redis',
      subtitle: 'Low-latency reads and cache invalidation.',
      description: 'Learn cache-aside, write-through, and TTL tuning in Spring Boot.',
      categoryId: 'cat-fullstack',
      categoryName: 'Software Engineering',
      level: 'Intermediate',
      price: 49,
      durationHours: 8,
      thumbnail: '/images/course-cloud.jpg',
      language: 'English',
      outcomes: ['Design resilient cache patterns'],
      skills: ['Redis', 'Spring Boot'],
      requirements: ['Java'],
      status: 'PENDING_APPROVAL',
    });

    expect(created.status).toBe('PENDING_APPROVAL');
    store.approveCourse(admin, created.id);
    expect(store.getCourseById(created.id)?.status).toBe('PUBLISHED');
  });

  it('should authenticate demo accounts via AuthService', () => {
    const auth = TestBed.inject(AuthService);
    const loginRes = auth.login('aarav.mehta@learnsphere.edu', 'DemoPassword123');
    expect(loginRes.success).toBe(true);
    expect(auth.currentRole()).toBe('STUDENT');
    expect(auth.getDashboardHome()).toBe('/student/overview');

    auth.logout(false);
    expect(auth.isAuthenticated()).toBe(false);
  });

  it('should persist student notification preferences and daily goal changes', () => {
    const store = TestBed.inject(LearnSphereStoreService);
    const student = store.students()[0];
    store.updateUserProfile(student.id, {
      preferences: {
        emailNotifications: true,
        assignmentReminders: false,
        announcementAlerts: true,
        weeklyDigest: false,
        dailyGoalMinutes: 75,
      },
    });
    const updated = store.getUserById(student.id);
    expect(updated?.preferences?.assignmentReminders).toBe(false);
    expect(updated?.preferences?.weeklyDigest).toBe(false);
    expect(updated?.preferences?.dailyGoalMinutes).toBe(75);
  });

  it('should isolate instructor submissions and feedback to owned courses', () => {
    const store = TestBed.inject(LearnSphereStoreService);
    const elena = store.instructors().find((i) => i.id === 'ins-1')!;
    const elenaCourseIds = new Set(
      store.courses().filter((c) => c.instructorId === elena.id).map((c) => c.id)
    );
    const elenaSubs = store.submissions().filter((s) => elenaCourseIds.has(s.courseId));
    expect(elenaSubs.every((s) => s.courseId === 'crs-spring-micro')).toBe(true);

    const marcusSubs = store.submissions().filter((s) => s.courseId === 'crs-angular-pro');
    expect(marcusSubs.length).toBeGreaterThan(0);
    expect(elenaSubs.some((s) => s.courseId === 'crs-angular-pro')).toBe(false);
  });

  it('should allow admin to publish announcements targeting role feeds', () => {
    const store = TestBed.inject(LearnSphereStoreService);
    const admin = store.users().find((u) => u.role === 'ADMIN')!;
    const student = store.students()[0];
    const instructor = store.instructors()[0];

    store.publishAnnouncement(admin, {
      title: 'Student Exam Window',
      message: 'Final capstone reviews open next Monday.',
      audience: 'STUDENT',
      priority: 'IMPORTANT',
    });

    expect(store.getNotificationsForUser(student).some((n) => n.title === 'Student Exam Window')).toBe(true);
    expect(store.getNotificationsForUser(instructor).some((n) => n.title === 'Student Exam Window')).toBe(false);
  });
});
