import { computed, Injectable, signal } from '@angular/core';
import { INITIAL_LEARNSPHERE_STATE } from '../data/mock-data';
import {
  ActivityLog,
  Announcement,
  Assignment,
  AssignmentSubmission,
  Category,
  Certificate,
  Course,
  CourseFeedback,
  CourseSection,
  CourseStatus,
  Enrolment,
  LearnSphereState,
  Lesson,
  NotificationItem,
  PlatformSettings,
  Quiz,
  QuizAttempt,
  User,
  UserRole,
  UserStatus,
} from '../models/lms.models';

const STORAGE_KEY = 'learnsphere_lms_state_v1';

/**
 * Unified reactive client-side store for LearnSphere LMS demo mode.
 * Every mutation persists to localStorage and keeps Student, Instructor, and Admin views
 * strictly synchronized. Structured to be replaced method-by-method with Spring Boot REST calls
 * through `ApiClientService` once backend services are connected.
 */
@Injectable({ providedIn: 'root' })
export class LearnSphereStoreService {
  private readonly state = signal<LearnSphereState>(this.loadInitialState());

  // Public readonly slice signals
  readonly users = computed(() => this.state().users);
  readonly categories = computed(() => this.state().categories);
  readonly courses = computed(() => this.state().courses);
  readonly publishedCourses = computed(() =>
    this.state().courses.filter((c) => c.status === 'PUBLISHED')
  );
  readonly instructors = computed(() =>
    this.state().users.filter((u) => u.role === 'INSTRUCTOR')
  );
  readonly students = computed(() =>
    this.state().users.filter((u) => u.role === 'STUDENT')
  );
  readonly enrolments = computed(() => this.state().enrolments);
  readonly wishlist = computed(() => this.state().wishlist);
  readonly assignments = computed(() => this.state().assignments);
  readonly submissions = computed(() => this.state().submissions);
  readonly quizzes = computed(() => this.state().quizzes);
  readonly quizAttempts = computed(() => this.state().quizAttempts);
  readonly certificates = computed(() => this.state().certificates);
  readonly feedback = computed(() => this.state().feedback);
  readonly notifications = computed(() => this.state().notifications);
  readonly announcements = computed(() => this.state().announcements);
  readonly activityLogs = computed(() => this.state().activityLogs);
  readonly settings = computed(() => this.state().settings);

  // ---------- Queries ----------
  getCourseById(id: string): Course | undefined {
    return this.state().courses.find((c) => c.id === id);
  }

  getUserById(id: string): User | undefined {
    return this.state().users.find((u) => u.id === id);
  }

  getCategoryById(id: string): Category | undefined {
    return this.state().categories.find((c) => c.id === id);
  }

  getEnrolment(studentId: string, courseId: string): Enrolment | undefined {
    return this.state().enrolments.find(
      (e) => e.studentId === studentId && e.courseId === courseId
    );
  }

  getStudentEnrolments(studentId: string): Enrolment[] {
    return this.state().enrolments.filter((e) => e.studentId === studentId);
  }

  isInWishlist(studentId: string, courseId: string): boolean {
    return (this.state().wishlist[studentId] ?? []).includes(courseId);
  }

  getWishlistIds(studentId: string): string[] {
    return this.state().wishlist[studentId] ?? [];
  }

  getTotalLessons(course: Course): number {
    return course.sections.reduce((acc, s) => acc + s.lessons.length, 0);
  }

  getNotificationsForUser(user: User): NotificationItem[] {
    return this.state()
      .notifications.filter(
        (n) =>
          n.userId === user.id ||
          n.userId === 'ALL' ||
          n.userId === `ROLE_${user.role}`
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  getCourseCountByCategory(categoryId: string): number {
    return this.state().courses.filter((c) => c.categoryId === categoryId).length;
  }

  // ---------- Student Actions ----------
  enrolInCourse(student: User, courseId: string): { success: boolean; message: string } {
    const course = this.getCourseById(courseId);
    if (!course) return { success: false, message: 'Course not found.' };

    const existing = this.getEnrolment(student.id, courseId);
    if (existing) return { success: false, message: 'You are already enrolled in this course.' };

    const newEnrolment: Enrolment = {
      id: `enr-${Date.now()}`,
      studentId: student.id,
      courseId,
      enrolledAt: new Date().toISOString().slice(0, 10),
      lastAccessedAt: new Date().toISOString(),
      completedLessonIds: [],
      progressPercent: 0,
      status: 'ACTIVE',
      hoursSpent: 0,
    };

    this.mutate((draft) => {
      draft.enrolments.unshift(newEnrolment);
      const targetCourse = draft.courses.find((c) => c.id === courseId);
      if (targetCourse) targetCourse.enrolledCount += 1;

      if (draft.wishlist[student.id]) {
        draft.wishlist[student.id] = draft.wishlist[student.id].filter((id) => id !== courseId);
      }

      this.pushNotification(draft, {
        userId: student.id,
        title: 'Enrolment confirmed',
        message: `You are now enrolled in "${course.title}". Start your first lesson anytime.`,
        type: 'SUCCESS',
        actionUrl: `/student/learn/${courseId}`,
      });
      this.pushNotification(draft, {
        userId: course.instructorId,
        title: 'New student enrolled',
        message: `${student.name} enrolled in "${course.title}".`,
        type: 'INFO',
        actionUrl: '/instructor/students',
      });
      this.pushActivity(draft, {
        actor: student.name,
        role: student.role,
        action: 'Enrolled in course',
        target: course.title,
        category: 'ENROLMENT',
      });
    });

    return { success: true, message: `Successfully enrolled in "${course.title}"!` };
  }

  toggleWishlist(studentId: string, courseId: string): boolean {
    let added = false;
    this.mutate((draft) => {
      const list = draft.wishlist[studentId] ?? [];
      if (list.includes(courseId)) {
        draft.wishlist[studentId] = list.filter((id) => id !== courseId);
        added = false;
      } else {
        draft.wishlist[studentId] = [...list, courseId];
        added = true;
      }
    });
    return added;
  }

  toggleLessonCompletion(student: User, courseId: string, lessonId: string): { completed: boolean; certIssued: boolean } {
    let completed = false;
    let certIssued = false;

    this.mutate((draft) => {
      const enr = draft.enrolments.find(
        (e) => e.studentId === student.id && e.courseId === courseId
      );
      const course = draft.courses.find((c) => c.id === courseId);
      if (!enr || !course) return;

      const totalLessons = course.sections.reduce((acc, s) => acc + s.lessons.length, 0);
      if (enr.completedLessonIds.includes(lessonId)) {
        enr.completedLessonIds = enr.completedLessonIds.filter((id) => id !== lessonId);
        completed = false;
      } else {
        enr.completedLessonIds = [...enr.completedLessonIds, lessonId];
        enr.hoursSpent = Number((enr.hoursSpent + 0.5).toFixed(1));
        completed = true;
      }

      enr.lastAccessedAt = new Date().toISOString();
      enr.progressPercent = totalLessons > 0
        ? Math.min(100, Math.round((enr.completedLessonIds.length / totalLessons) * 100))
        : 0;
      enr.status = enr.progressPercent >= 100 ? 'COMPLETED' : 'ACTIVE';

      // Auto-issue certificate when hitting 100%
      if (enr.progressPercent >= 100) {
        const hasCert = draft.certificates.some(
          (c) => c.studentId === student.id && c.courseId === courseId && c.status === 'VALID'
        );
        if (!hasCert) {
          const code = `${draft.settings.certificatePrefix}-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
          draft.certificates.unshift({
            id: `cert-${Date.now()}`,
            certificateCode: code,
            studentId: student.id,
            studentName: student.name,
            courseId: course.id,
            courseTitle: course.title,
            instructorName: course.instructorName,
            issuedAt: new Date().toISOString().slice(0, 10),
            finalGrade: '94% (Distinction)',
            status: 'VALID',
          });
          this.pushNotification(draft, {
            userId: student.id,
            title: 'Certificate earned!',
            message: `Congratulations! You completed "${course.title}". Certificate ${code} is now available.`,
            type: 'CERTIFICATE',
            actionUrl: '/student/certificates',
          });
          this.pushActivity(draft, {
            actor: student.name,
            role: student.role,
            action: 'Earned certificate',
            target: course.title,
            category: 'COURSE',
          });
          certIssued = true;
        }
      }
    });

    return { completed, certIssued };
  }

  submitAssignment(
    student: User,
    assignment: Assignment,
    fileName: string,
    notes: string
  ): void {
    const course = this.getCourseById(assignment.courseId);
    this.mutate((draft) => {
      const existing = draft.submissions.find(
        (s) => s.assignmentId === assignment.id && s.studentId === student.id
      );
      if (existing) {
        existing.fileName = fileName;
        existing.notes = notes;
        existing.submittedAt = new Date().toISOString();
        existing.status = 'SUBMITTED';
      } else {
        draft.submissions.unshift({
          id: `sub-${Date.now()}`,
          assignmentId: assignment.id,
          courseId: assignment.courseId,
          studentId: student.id,
          studentName: student.name,
          submittedAt: new Date().toISOString(),
          fileName,
          notes,
          status: 'SUBMITTED',
          maxPoints: assignment.maxPoints,
          published: false,
        });
      }

      if (course) {
        this.pushNotification(draft, {
          userId: course.instructorId,
          title: 'New assignment submission',
          message: `${student.name} submitted "${assignment.title}".`,
          type: 'INFO',
          actionUrl: '/instructor/submissions',
        });
      }
      this.pushActivity(draft, {
        actor: student.name,
        role: student.role,
        action: 'Submitted assignment',
        target: assignment.title,
        category: 'ASSESSMENT',
      });
    });
  }

  recordQuizAttempt(
    student: User,
    quiz: Quiz,
    answers: number[],
    timeTakenMinutes: number
  ): QuizAttempt {
    const correct = quiz.questions.reduce(
      (sum, q, idx) => sum + (answers[idx] === q.correctIndex ? 1 : 0),
      0
    );
    const scorePercent = quiz.questions.length > 0
      ? Math.round((correct / quiz.questions.length) * 100)
      : 0;
    const passed = scorePercent >= quiz.passingScore;

    const attempt: QuizAttempt = {
      id: `qa-att-${Date.now()}`,
      quizId: quiz.id,
      courseId: quiz.courseId,
      studentId: student.id,
      studentName: student.name,
      answers,
      scorePercent,
      passed,
      completedAt: new Date().toISOString(),
      timeTakenMinutes: Math.max(1, timeTakenMinutes),
    };

    this.mutate((draft) => {
      draft.quizAttempts.unshift(attempt);
      this.pushNotification(draft, {
        userId: student.id,
        title: `Quiz ${passed ? 'passed' : 'completed'}: ${scorePercent}%`,
        message: `You scored ${scorePercent}% on "${quiz.title}".`,
        type: passed ? 'SUCCESS' : 'WARNING',
        actionUrl: '/student/results',
      });
      this.pushActivity(draft, {
        actor: student.name,
        role: student.role,
        action: `Scored ${scorePercent}% on quiz`,
        target: quiz.title,
        category: 'ASSESSMENT',
      });
    });

    return attempt;
  }

  submitCourseFeedback(
    student: User,
    courseId: string,
    rating: number,
    comment: string
  ): void {
    this.mutate((draft) => {
      draft.feedback.unshift({
        id: `fb-${Date.now()}`,
        courseId,
        studentId: student.id,
        studentName: student.name,
        rating,
        comment,
        createdAt: new Date().toISOString().slice(0, 10),
        status: 'VISIBLE',
      });
      const course = draft.courses.find((c) => c.id === courseId);
      if (course) {
        const courseReviews = draft.feedback.filter(
          (f) => f.courseId === courseId && f.status === 'VISIBLE'
        );
        course.reviewCount = Math.max(course.reviewCount + 1, courseReviews.length);
        const avg = courseReviews.reduce((acc, f) => acc + f.rating, 0) / courseReviews.length;
        course.rating = Number(avg.toFixed(1));
        this.pushNotification(draft, {
          userId: course.instructorId,
          title: `New ${rating}-star review`,
          message: `${student.name} reviewed "${course.title}".`,
          type: 'INFO',
          actionUrl: '/instructor/feedback',
        });
      }
    });
  }

  markNotificationRead(id: string): void {
    this.mutate((draft) => {
      const n = draft.notifications.find((item) => item.id === id);
      if (n) n.read = true;
    });
  }

  markAllNotificationsRead(user: User): void {
    this.mutate((draft) => {
      for (const n of draft.notifications) {
        if (n.userId === user.id || n.userId === 'ALL' || n.userId === `ROLE_${user.role}`) {
          n.read = true;
        }
      }
    });
  }

  updateUserProfile(userId: string, patch: Partial<User>): void {
    this.mutate((draft) => {
      const u = draft.users.find((item) => item.id === userId);
      if (!u) return;
      Object.assign(u, patch);
      if (patch.name) {
        u.avatarInitials = patch.name
          .split(' ')
          .filter(Boolean)
          .slice(0, 2)
          .map((s) => s[0].toUpperCase())
          .join('');
      }
    });
  }

  // ---------- Instructor Actions ----------
  createCourse(
    instructor: User,
    data: Omit<Course, 'id' | 'instructorId' | 'instructorName' | 'rating' | 'reviewCount' | 'enrolledCount' | 'completionRate' | 'createdAt' | 'updatedAt' | 'featured' | 'sections'> & { status?: CourseStatus }
  ): Course {
    const autoApprove = this.state().settings.autoApproveCourses;
    const requestedStatus: CourseStatus =
      data.status === 'PENDING_APPROVAL' && autoApprove
        ? 'PUBLISHED'
        : (data.status ?? 'DRAFT');

    const newCourse: Course = {
      ...data,
      id: `crs-${Date.now()}`,
      instructorId: instructor.id,
      instructorName: instructor.name,
      rating: 0,
      reviewCount: 0,
      enrolledCount: 0,
      completionRate: 0,
      status: requestedStatus,
      featured: false,
      createdAt: new Date().toISOString().slice(0, 10),
      updatedAt: new Date().toISOString().slice(0, 10),
      sections: [],
    };

    this.mutate((draft) => {
      draft.courses.unshift(newCourse);
      if (requestedStatus === 'PENDING_APPROVAL') {
        this.pushNotification(draft, {
          userId: 'ROLE_ADMIN',
          title: 'New course awaiting approval',
          message: `"${newCourse.title}" was submitted by ${instructor.name}.`,
          type: 'WARNING',
          actionUrl: '/admin/approvals',
        });
      }
      this.pushActivity(draft, {
        actor: instructor.name,
        role: instructor.role,
        action: requestedStatus === 'PENDING_APPROVAL' ? 'Submitted course for approval' : 'Created draft course',
        target: newCourse.title,
        category: 'COURSE',
      });
    });

    return newCourse;
  }

  updateCourse(courseId: string, patch: Partial<Course>): void {
    this.mutate((draft) => {
      const c = draft.courses.find((item) => item.id === courseId);
      if (!c) return;
      Object.assign(c, patch, { updatedAt: new Date().toISOString().slice(0, 10) });
      if (patch.categoryId) {
        const cat = draft.categories.find((ct) => ct.id === patch.categoryId);
        if (cat) c.categoryName = cat.name;
      }
    });
  }

  deleteCourse(courseId: string): void {
    this.mutate((draft) => {
      draft.courses = draft.courses.filter((c) => c.id !== courseId);
    });
  }

  submitCourseForApproval(instructor: User, courseId: string): void {
    const course = this.getCourseById(courseId);
    if (!course) return;
    this.mutate((draft) => {
      const c = draft.courses.find((item) => item.id === courseId);
      if (!c) return;
      c.status = draft.settings.autoApproveCourses ? 'PUBLISHED' : 'PENDING_APPROVAL';
      c.rejectionReason = undefined;
      c.updatedAt = new Date().toISOString().slice(0, 10);
      this.pushNotification(draft, {
        userId: 'ROLE_ADMIN',
        title: 'Course submitted for review',
        message: `"${c.title}" by ${instructor.name} needs approval.`,
        type: 'WARNING',
        actionUrl: '/admin/approvals',
      });
      this.pushActivity(draft, {
        actor: instructor.name,
        role: instructor.role,
        action: 'Submitted course for approval',
        target: c.title,
        category: 'COURSE',
      });
    });
  }

  addSection(courseId: string, title: string, description: string): void {
    this.mutate((draft) => {
      const c = draft.courses.find((item) => item.id === courseId);
      if (!c) return;
      const newSec: CourseSection = {
        id: `sec-${Date.now()}`,
        title,
        description,
        order: c.sections.length + 1,
        lessons: [],
      };
      c.sections.push(newSec);
      c.updatedAt = new Date().toISOString().slice(0, 10);
    });
  }

  deleteSection(courseId: string, sectionId: string): void {
    this.mutate((draft) => {
      const c = draft.courses.find((item) => item.id === courseId);
      if (!c) return;
      c.sections = c.sections
        .filter((s) => s.id !== sectionId)
        .map((s, idx) => ({ ...s, order: idx + 1 }));
    });
  }

  addLesson(courseId: string, sectionId: string, lesson: Omit<Lesson, 'id'>): void {
    this.mutate((draft) => {
      const c = draft.courses.find((item) => item.id === courseId);
      const s = c?.sections.find((sec) => sec.id === sectionId);
      if (!c || !s) return;
      s.lessons.push({ ...lesson, id: `les-${Date.now()}` });
      c.updatedAt = new Date().toISOString().slice(0, 10);
    });
  }

  deleteLesson(courseId: string, sectionId: string, lessonId: string): void {
    this.mutate((draft) => {
      const c = draft.courses.find((item) => item.id === courseId);
      const s = c?.sections.find((sec) => sec.id === sectionId);
      if (!c || !s) return;
      s.lessons = s.lessons.filter((l) => l.id !== lessonId);
    });
  }

  createAssignment(assignment: Omit<Assignment, 'id' | 'createdAt'>): void {
    this.mutate((draft) => {
      draft.assignments.unshift({
        ...assignment,
        id: `asg-${Date.now()}`,
        createdAt: new Date().toISOString().slice(0, 10),
      });
    });
  }

  deleteAssignment(id: string): void {
    this.mutate((draft) => {
      draft.assignments = draft.assignments.filter((a) => a.id !== id);
    });
  }

  createQuiz(quiz: Omit<Quiz, 'id' | 'createdAt'>): void {
    this.mutate((draft) => {
      draft.quizzes.unshift({
        ...quiz,
        id: `qz-${Date.now()}`,
        createdAt: new Date().toISOString().slice(0, 10),
      });
    });
  }

  deleteQuiz(id: string): void {
    this.mutate((draft) => {
      draft.quizzes = draft.quizzes.filter((q) => q.id !== id);
    });
  }

  gradeSubmission(
    instructor: User,
    submissionId: string,
    score: number,
    feedback: string,
    publish: boolean
  ): void {
    this.mutate((draft) => {
      const sub = draft.submissions.find((s) => s.id === submissionId);
      if (!sub) return;
      sub.score = score;
      sub.feedback = feedback;
      sub.status = 'GRADED';
      sub.published = publish;
      sub.gradedAt = new Date().toISOString();

      if (publish) {
        const assignment = draft.assignments.find((a) => a.id === sub.assignmentId);
        this.pushNotification(draft, {
          userId: sub.studentId,
          title: `Assignment graded: ${score} / ${sub.maxPoints}`,
          message: `${instructor.name} published your grade for "${assignment?.title ?? 'your assignment'}".`,
          type: 'GRADE',
          actionUrl: '/student/results',
        });
      }
      this.pushActivity(draft, {
        actor: instructor.name,
        role: instructor.role,
        action: publish ? 'Published grade' : 'Saved draft grade',
        target: `${sub.studentName} (${score}/${sub.maxPoints})`,
        category: 'ASSESSMENT',
      });
    });
  }

  toggleSubmissionPublish(submissionId: string): void {
    this.mutate((draft) => {
      const sub = draft.submissions.find((s) => s.id === submissionId);
      if (!sub) return;
      sub.published = !sub.published;
      if (sub.published && sub.score !== undefined) {
        this.pushNotification(draft, {
          userId: sub.studentId,
          title: `Grade published: ${sub.score} / ${sub.maxPoints}`,
          message: `Your assignment grade is now visible under Marks & Results.`,
          type: 'GRADE',
          actionUrl: '/student/results',
        });
      }
    });
  }

  replyToFeedback(feedbackId: string, reply: string): void {
    this.mutate((draft) => {
      const fb = draft.feedback.find((f) => f.id === feedbackId);
      if (fb) fb.instructorReply = reply;
    });
  }

  // ---------- Admin Actions ----------
  addUser(admin: User, user: Omit<User, 'id' | 'avatarInitials' | 'joinedDate' | 'lastActive'>): void {
    const initials = user.name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((s) => s[0].toUpperCase())
      .join('');
    this.mutate((draft) => {
      draft.users.unshift({
        ...user,
        id: `usr-${Date.now()}`,
        avatarInitials: initials || 'LS',
        joinedDate: new Date().toISOString().slice(0, 10),
        lastActive: new Date().toISOString(),
      });
      this.pushActivity(draft, {
        actor: admin.name,
        role: admin.role,
        action: `Added ${user.role.toLowerCase()} account`,
        target: user.name,
        category: 'USER',
      });
    });
  }

  updateUserRole(admin: User, userId: string, role: UserRole): void {
    this.mutate((draft) => {
      const u = draft.users.find((item) => item.id === userId);
      if (!u) return;
      u.role = role;
      this.pushActivity(draft, {
        actor: admin.name,
        role: admin.role,
        action: `Changed role to ${role}`,
        target: u.name,
        category: 'USER',
      });
    });
  }

  updateUserStatus(admin: User, userId: string, status: UserStatus): void {
    this.mutate((draft) => {
      const u = draft.users.find((item) => item.id === userId);
      if (!u) return;
      u.status = status;
      this.pushActivity(draft, {
        actor: admin.name,
        role: admin.role,
        action: `Set status to ${status}`,
        target: u.name,
        category: 'USER',
      });
    });
  }

  toggleInstructorVerified(userId: string): void {
    this.mutate((draft) => {
      const u = draft.users.find((item) => item.id === userId);
      if (u) u.verified = !u.verified;
    });
  }

  approveCourse(admin: User, courseId: string): void {
    this.mutate((draft) => {
      const c = draft.courses.find((item) => item.id === courseId);
      if (!c) return;
      c.status = 'PUBLISHED';
      c.rejectionReason = undefined;
      c.updatedAt = new Date().toISOString().slice(0, 10);
      this.pushNotification(draft, {
        userId: c.instructorId,
        title: 'Course approved!',
        message: `"${c.title}" is now published in the LearnSphere catalogue.`,
        type: 'SUCCESS',
        actionUrl: `/courses/${c.id}`,
      });
      this.pushActivity(draft, {
        actor: admin.name,
        role: admin.role,
        action: 'Approved course',
        target: c.title,
        category: 'COURSE',
      });
    });
  }

  rejectCourse(admin: User, courseId: string, reason: string): void {
    this.mutate((draft) => {
      const c = draft.courses.find((item) => item.id === courseId);
      if (!c) return;
      c.status = 'REJECTED';
      c.rejectionReason = reason;
      c.updatedAt = new Date().toISOString().slice(0, 10);
      this.pushNotification(draft, {
        userId: c.instructorId,
        title: 'Course needs revisions',
        message: `"${c.title}" was returned by admin review: ${reason}`,
        type: 'WARNING',
        actionUrl: `/instructor/courses/${c.id}/edit`,
      });
      this.pushActivity(draft, {
        actor: admin.name,
        role: admin.role,
        action: 'Rejected course',
        target: c.title,
        category: 'COURSE',
      });
    });
  }

  toggleCourseFeatured(courseId: string): void {
    this.mutate((draft) => {
      const c = draft.courses.find((item) => item.id === courseId);
      if (c) c.featured = !c.featured;
    });
  }

  setCourseStatus(courseId: string, status: CourseStatus): void {
    this.mutate((draft) => {
      const c = draft.courses.find((item) => item.id === courseId);
      if (c) c.status = status;
    });
  }

  addCategory(cat: Omit<Category, 'id' | 'slug'>): void {
    const slug = cat.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    this.mutate((draft) => {
      draft.categories.push({ ...cat, id: `cat-${Date.now()}`, slug });
    });
  }

  updateCategory(id: string, patch: Partial<Category>): void {
    this.mutate((draft) => {
      const cat = draft.categories.find((c) => c.id === id);
      if (cat) Object.assign(cat, patch);
    });
  }

  deleteCategory(id: string): void {
    this.mutate((draft) => {
      draft.categories = draft.categories.filter((c) => c.id !== id);
    });
  }

  toggleCertificateStatus(certId: string): void {
    this.mutate((draft) => {
      const cert = draft.certificates.find((c) => c.id === certId);
      if (cert) cert.status = cert.status === 'VALID' ? 'REVOKED' : 'VALID';
    });
  }

  moderateFeedback(feedbackId: string, status: CourseFeedback['status']): void {
    this.mutate((draft) => {
      const fb = draft.feedback.find((f) => f.id === feedbackId);
      if (fb) fb.status = status;
    });
  }

  deleteFeedback(feedbackId: string): void {
    this.mutate((draft) => {
      draft.feedback = draft.feedback.filter((f) => f.id !== feedbackId);
    });
  }

  publishAnnouncement(
    admin: User,
    data: Omit<Announcement, 'id' | 'publishedBy' | 'publishedAt'>
  ): void {
    const announcement: Announcement = {
      ...data,
      id: `ann-${Date.now()}`,
      publishedBy: admin.name,
      publishedAt: new Date().toISOString().slice(0, 10),
    };
    this.mutate((draft) => {
      draft.announcements.unshift(announcement);
      const targetUserId = data.audience === 'ALL' ? 'ALL' : `ROLE_${data.audience}`;
      this.pushNotification(draft, {
        userId: targetUserId,
        title: data.title,
        message: data.message,
        type: 'ANNOUNCEMENT',
      });
      this.pushActivity(draft, {
        actor: admin.name,
        role: admin.role,
        action: 'Published announcement',
        target: data.title,
        category: 'SYSTEM',
      });
    });
  }

  deleteAnnouncement(id: string): void {
    this.mutate((draft) => {
      draft.announcements = draft.announcements.filter((a) => a.id !== id);
    });
  }

  updateSettings(patch: Partial<PlatformSettings>): void {
    this.mutate((draft) => {
      draft.settings = { ...draft.settings, ...patch };
    });
  }

  resetDemoData(): void {
    const fresh = structuredClone(INITIAL_LEARNSPHERE_STATE);
    this.state.set(fresh);
    this.persist(fresh);
  }

  // ---------- Internals ----------
  private mutate(updater: (draft: LearnSphereState) => void): void {
    const next = structuredClone(this.state());
    updater(next);
    this.state.set(next);
    this.persist(next);
  }

  private pushNotification(
    draft: LearnSphereState,
    data: Omit<NotificationItem, 'id' | 'read' | 'createdAt'>
  ): void {
    draft.notifications.unshift({
      ...data,
      id: `not-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      read: false,
      createdAt: new Date().toISOString(),
    });
  }

  private pushActivity(
    draft: LearnSphereState,
    data: Omit<ActivityLog, 'id' | 'timestamp'>
  ): void {
    draft.activityLogs.unshift({
      ...data,
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
    });
    if (draft.activityLogs.length > 40) {
      draft.activityLogs = draft.activityLogs.slice(0, 40);
    }
  }

  private loadInitialState(): LearnSphereState {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as LearnSphereState;
        if (parsed?.courses?.length && parsed?.users?.length) {
          return parsed;
        }
      }
    } catch {
      // ignore corrupted storage and fall back to seed state
    }
    return structuredClone(INITIAL_LEARNSPHERE_STATE);
  }

  private persist(state: LearnSphereState): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors gracefully
    }
  }
}
