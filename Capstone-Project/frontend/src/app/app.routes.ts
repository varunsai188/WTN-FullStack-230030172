import { Routes } from '@angular/router';
import { roleGuard } from './core/guards/role.guard';
import { DashboardLayoutComponent } from './shared/layouts/dashboard-layout.component';
import { PublicLayoutComponent } from './shared/layouts/public-layout.component';

export const routes: Routes = [
  // Public Website
  {
    path: '',
    component: PublicLayoutComponent,
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./features/public/home.component').then((m) => m.HomePageComponent),
        title: 'LearnSphere LMS — Learn. Grow. Achieve.',
      },
      {
        path: 'about',
        loadComponent: () =>
          import('./features/public/about.component').then((m) => m.AboutPageComponent),
        title: 'About — LearnSphere LMS',
      },
      {
        path: 'courses',
        loadComponent: () =>
          import('./features/public/course-catalogue.component').then(
            (m) => m.CourseCataloguePageComponent
          ),
        title: 'Course Catalogue — LearnSphere LMS',
      },
      {
        path: 'courses/:id',
        loadComponent: () =>
          import('./features/public/course-details.component').then(
            (m) => m.CourseDetailsPageComponent
          ),
        title: 'Course Details — LearnSphere LMS',
      },
      {
        path: 'instructors',
        loadComponent: () =>
          import('./features/public/instructors.component').then(
            (m) => m.InstructorsPageComponent
          ),
        title: 'Instructors — LearnSphere LMS',
      },
      {
        path: 'instructors/:id',
        loadComponent: () =>
          import('./features/public/instructor-profile-public.component').then(
            (m) => m.InstructorPublicProfileComponent
          ),
        title: 'Instructor Profile — LearnSphere LMS',
      },
      {
        path: 'login',
        loadComponent: () =>
          import('./features/public/login.component').then((m) => m.LoginPageComponent),
        title: 'Sign In — LearnSphere LMS',
      },
      {
        path: 'register',
        loadComponent: () =>
          import('./features/public/register.component').then((m) => m.RegisterPageComponent),
        title: 'Create Account — LearnSphere LMS',
      },
      {
        path: 'forgot-password',
        loadComponent: () =>
          import('./features/public/forgot-password.component').then(
            (m) => m.ForgotPasswordPageComponent
          ),
        title: 'Forgot Password — LearnSphere LMS',
      },
    ],
  },

  // Student Workspace
  {
    path: 'student',
    component: DashboardLayoutComponent,
    canActivate: [roleGuard('STUDENT')],
    data: { role: 'STUDENT' },
    children: [
      { path: '', redirectTo: 'overview', pathMatch: 'full' },
      {
        path: 'overview',
        loadComponent: () =>
          import('./features/student/student-overview.component').then(
            (m) => m.StudentOverviewComponent
          ),
        title: 'Student Dashboard — LearnSphere LMS',
      },
      {
        path: 'courses',
        loadComponent: () =>
          import('./features/student/student-courses.component').then(
            (m) => m.StudentCoursesComponent
          ),
        title: 'My Courses — LearnSphere LMS',
      },
      {
        path: 'learn/:courseId',
        loadComponent: () =>
          import('./features/student/course-player.component').then(
            (m) => m.CoursePlayerComponent
          ),
        title: 'Learning Studio — LearnSphere LMS',
      },
      {
        path: 'assignments',
        loadComponent: () =>
          import('./features/student/student-assignments.component').then(
            (m) => m.StudentAssignmentsComponent
          ),
        title: 'Assignments — LearnSphere LMS',
      },
      {
        path: 'quizzes',
        loadComponent: () =>
          import('./features/student/student-quizzes.component').then(
            (m) => m.StudentQuizzesComponent
          ),
        title: 'Quizzes — LearnSphere LMS',
      },
      {
        path: 'results',
        loadComponent: () =>
          import('./features/student/student-results.component').then(
            (m) => m.StudentResultsComponent
          ),
        title: 'Marks & Results — LearnSphere LMS',
      },
      {
        path: 'progress',
        loadComponent: () =>
          import('./features/student/student-progress.component').then(
            (m) => m.StudentProgressComponent
          ),
        title: 'Learning Progress — LearnSphere LMS',
      },
      {
        path: 'certificates',
        loadComponent: () =>
          import('./features/student/student-certificates.component').then(
            (m) => m.StudentCertificatesComponent
          ),
        title: 'Certificates — LearnSphere LMS',
      },
      {
        path: 'wishlist',
        loadComponent: () =>
          import('./features/student/student-wishlist.component').then(
            (m) => m.StudentWishlistComponent
          ),
        title: 'Saved Courses — LearnSphere LMS',
      },
      {
        path: 'notifications',
        loadComponent: () =>
          import('./features/student/student-notifications.component').then(
            (m) => m.StudentNotificationsComponent
          ),
        title: 'Notifications — LearnSphere LMS',
      },
      {
        path: 'settings',
        loadComponent: () =>
          import('./features/student/student-settings.component').then(
            (m) => m.StudentSettingsComponent
          ),
        title: 'Profile Settings — LearnSphere LMS',
      },
    ],
  },

  // Instructor Workspace
  {
    path: 'instructor',
    component: DashboardLayoutComponent,
    canActivate: [roleGuard('INSTRUCTOR')],
    data: { role: 'INSTRUCTOR' },
    children: [
      { path: '', redirectTo: 'overview', pathMatch: 'full' },
      {
        path: 'overview',
        loadComponent: () =>
          import('./features/instructor/instructor-overview.component').then(
            (m) => m.InstructorOverviewComponent
          ),
        title: 'Instructor Studio — LearnSphere LMS',
      },
      {
        path: 'courses',
        loadComponent: () =>
          import('./features/instructor/instructor-courses.component').then(
            (m) => m.InstructorCoursesComponent
          ),
        title: 'My Courses — Instructor Studio',
      },
      {
        path: 'courses/new',
        loadComponent: () =>
          import('./features/instructor/instructor-course-form.component').then(
            (m) => m.InstructorCourseFormComponent
          ),
        title: 'Create Course — Instructor Studio',
      },
      {
        path: 'courses/:id/edit',
        loadComponent: () =>
          import('./features/instructor/instructor-course-form.component').then(
            (m) => m.InstructorCourseFormComponent
          ),
        title: 'Edit Course — Instructor Studio',
      },
      {
        path: 'curriculum',
        loadComponent: () =>
          import('./features/instructor/instructor-curriculum.component').then(
            (m) => m.InstructorCurriculumComponent
          ),
        title: 'Sections & Lessons — Instructor Studio',
      },
      {
        path: 'assignments',
        loadComponent: () =>
          import('./features/instructor/instructor-assignments.component').then(
            (m) => m.InstructorAssignmentsComponent
          ),
        title: 'Assignments — Instructor Studio',
      },
      {
        path: 'quizzes',
        loadComponent: () =>
          import('./features/instructor/instructor-quizzes.component').then(
            (m) => m.InstructorQuizzesComponent
          ),
        title: 'Quizzes — Instructor Studio',
      },
      {
        path: 'submissions',
        loadComponent: () =>
          import('./features/instructor/instructor-submissions.component').then(
            (m) => m.InstructorSubmissionsComponent
          ),
        title: 'Submissions — Instructor Studio',
      },
      {
        path: 'marks',
        loadComponent: () =>
          import('./features/instructor/instructor-marks.component').then(
            (m) => m.InstructorMarksComponent
          ),
        title: 'Marks Management — Instructor Studio',
      },
      {
        path: 'students',
        loadComponent: () =>
          import('./features/instructor/instructor-students.component').then(
            (m) => m.InstructorStudentsComponent
          ),
        title: 'Student Progress — Instructor Studio',
      },
      {
        path: 'feedback',
        loadComponent: () =>
          import('./features/instructor/instructor-feedback.component').then(
            (m) => m.InstructorFeedbackComponent
          ),
        title: 'Course Feedback — Instructor Studio',
      },
      {
        path: 'profile',
        loadComponent: () =>
          import('./features/instructor/instructor-profile.component').then(
            (m) => m.InstructorProfileComponent
          ),
        title: 'Instructor Profile — Instructor Studio',
      },
    ],
  },

  // Administrator Workspace
  {
    path: 'admin',
    component: DashboardLayoutComponent,
    canActivate: [roleGuard('ADMIN')],
    data: { role: 'ADMIN' },
    children: [
      { path: '', redirectTo: 'overview', pathMatch: 'full' },
      {
        path: 'overview',
        loadComponent: () =>
          import('./features/admin/admin-overview.component').then(
            (m) => m.AdminOverviewComponent
          ),
        title: 'Admin Console — LearnSphere LMS',
      },
      {
        path: 'users',
        loadComponent: () =>
          import('./features/admin/admin-users.component').then((m) => m.AdminUsersComponent),
        title: 'User Management — Admin Console',
      },
      {
        path: 'instructors',
        loadComponent: () =>
          import('./features/admin/admin-instructors.component').then(
            (m) => m.AdminInstructorsComponent
          ),
        title: 'Instructor Management — Admin Console',
      },
      {
        path: 'courses',
        loadComponent: () =>
          import('./features/admin/admin-courses.component').then(
            (m) => m.AdminCoursesComponent
          ),
        title: 'Course Management — Admin Console',
      },
      {
        path: 'approvals',
        loadComponent: () =>
          import('./features/admin/admin-approvals.component').then(
            (m) => m.AdminApprovalsComponent
          ),
        title: 'Course Approval — Admin Console',
      },
      {
        path: 'categories',
        loadComponent: () =>
          import('./features/admin/admin-categories.component').then(
            (m) => m.AdminCategoriesComponent
          ),
        title: 'Category Management — Admin Console',
      },
      {
        path: 'enrolments',
        loadComponent: () =>
          import('./features/admin/admin-enrolments.component').then(
            (m) => m.AdminEnrolmentsComponent
          ),
        title: 'Enrolment Management — Admin Console',
      },
      {
        path: 'reports',
        loadComponent: () =>
          import('./features/admin/admin-reports.component').then(
            (m) => m.AdminReportsComponent
          ),
        title: 'Reports & Analytics — Admin Console',
      },
      {
        path: 'certificates',
        loadComponent: () =>
          import('./features/admin/admin-certificates.component').then(
            (m) => m.AdminCertificatesComponent
          ),
        title: 'Certificate Management — Admin Console',
      },
      {
        path: 'feedback',
        loadComponent: () =>
          import('./features/admin/admin-feedback.component').then(
            (m) => m.AdminFeedbackComponent
          ),
        title: 'Feedback Moderation — Admin Console',
      },
      {
        path: 'announcements',
        loadComponent: () =>
          import('./features/admin/admin-announcements.component').then(
            (m) => m.AdminAnnouncementsComponent
          ),
        title: 'Announcements — Admin Console',
      },
      {
        path: 'settings',
        loadComponent: () =>
          import('./features/admin/admin-settings.component').then(
            (m) => m.AdminSettingsComponent
          ),
        title: 'System Settings — Admin Console',
      },
    ],
  },

  // 404 Fallback
  {
    path: '',
    component: PublicLayoutComponent,
    children: [
      {
        path: '**',
        loadComponent: () =>
          import('./features/public/not-found.component').then((m) => m.NotFoundPageComponent),
        title: 'Page Not Found — LearnSphere LMS',
      },
    ],
  },
];
