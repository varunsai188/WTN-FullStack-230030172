import { environment } from '../../../environments/environment';

/**
 * Backend capabilities that are NOT yet implemented in the Stage 2/3 microservices.
 * In live mode (`useMockApi: false`), these features are explicitly gated off so the UI
 * never sends requests to non-existent endpoints.
 */
export const BACKEND_CAPABILITIES = {
  forgotPassword: false,
  publicInstructorDirectory: false,
  adminRolePromotion: false,
  adminSettingsAndLogs: false,
  fileUploads: false,
} as const;

export type BackendCapabilityKey = keyof typeof BACKEND_CAPABILITIES;

export function isCapabilityAvailable(
  capability: BackendCapabilityKey,
  useMockApi: boolean = environment.useMockApi
): boolean {
  return useMockApi ? true : BACKEND_CAPABILITIES[capability];
}

/**
 * Centralized REST endpoint registry matching the implemented Spring Cloud API Gateway
 * routes and Stage 1–3 backend controllers verbatim.
 *
 * Notes:
 * - Canonical spelling is `/enrollments` (not `/enrolments`).
 * - Internal S2S routes (`/internal/v1/**`) are never exposed to or called by Angular.
 * - Unimplemented routes (`forgot-password`, `users/instructors`, `users/{id}/role`,
 *   `admin/settings`, `admin/activity-logs`, MinIO upload endpoints) are intentionally omitted.
 */
export function buildApiEndpoints(baseUrl: string = environment.apiBaseUrl) {
  return {
    auth: {
      register: `${baseUrl}/auth/register`,
      login: `${baseUrl}/auth/login`,
      refresh: `${baseUrl}/auth/refresh`,
      logout: `${baseUrl}/auth/logout`,
      me: `${baseUrl}/auth/me`,
      publicKey: `${baseUrl}/auth/public-key`,
    },
    users: {
      base: `${baseUrl}/users`,
      me: `${baseUrl}/users/me`,
      byId: (id: string) => `${baseUrl}/users/${id}`,
      role: (id: string) => `${baseUrl}/users/${id}/role`,
      status: (id: string) => `${baseUrl}/users/${id}/status`,
    },
    courses: {
      base: `${baseUrl}/courses`,
      mine: `${baseUrl}/courses/mine`,
      adminList: `${baseUrl}/admin/courses`,
      byId: (id: string) => `${baseUrl}/courses/${id}`,
      submitForApproval: (id: string) => `${baseUrl}/courses/${id}/submit`,
      approve: (id: string) => `${baseUrl}/courses/${id}/approve`,
      reject: (id: string) => `${baseUrl}/courses/${id}/reject`,
      featured: (id: string) => `${baseUrl}/courses/${id}/featured`,
      status: (id: string) => `${baseUrl}/courses/${id}/status`,
      categories: `${baseUrl}/categories`,
      categoryById: (id: string) => `${baseUrl}/categories/${id}`,
    },
    content: {
      curriculum: (courseId: string) => `${baseUrl}/content/courses/${courseId}/curriculum`,
      stats: (courseId: string) => `${baseUrl}/content/courses/${courseId}/stats`,
      sections: (courseId: string) => `${baseUrl}/content/courses/${courseId}/sections`,
      sectionById: (sectionId: string) => `${baseUrl}/content/sections/${sectionId}`,
      lessons: (sectionId: string) => `${baseUrl}/content/sections/${sectionId}/lessons`,
      lessonById: (lessonId: string) => `${baseUrl}/content/lessons/${lessonId}`,
      resources: (lessonId: string) => `${baseUrl}/content/lessons/${lessonId}/resources`,
      resourceById: (resourceId: string) => `${baseUrl}/content/resources/${resourceId}`,
      lessonNote: (lessonId: string) => `${baseUrl}/content/lessons/${lessonId}/note`,
    },
    enrollments: {
      base: `${baseUrl}/enrollments`,
      me: `${baseUrl}/enrollments/me`,
      check: `${baseUrl}/enrollments/check`,
      status: `${baseUrl}/enrollments/status`,
      byCourse: (courseId: string) => `${baseUrl}/enrollments/course/${courseId}`,
      toggleLesson: (enrollmentId: string, lessonId: string) =>
        `${baseUrl}/enrollments/${enrollmentId}/lessons/${lessonId}/toggle`,
      wishlistMe: `${baseUrl}/enrollments/wishlist/me`,
      wishlistItem: (courseId: string) => `${baseUrl}/enrollments/wishlist/${courseId}`,
      studentAnalytics: `${baseUrl}/enrollments/analytics/student/me`,
      instructorAnalytics: `${baseUrl}/enrollments/analytics/instructor/me`,
      adminAnalytics: `${baseUrl}/enrollments/analytics/admin`,
      exportCsv: `${baseUrl}/enrollments/export`,
    },
    assessments: {
      assignments: `${baseUrl}/assessments/assignments`,
      courseAssignments: (courseId: string) =>
        `${baseUrl}/assessments/courses/${courseId}/assignments`,
      assignmentById: (id: string) => `${baseUrl}/assessments/assignments/${id}`,
      assignmentSubmissions: (assignmentId: string) =>
        `${baseUrl}/assessments/assignments/${assignmentId}/submissions`,
      mySubmissions: `${baseUrl}/assessments/submissions/me`,
      gradeSubmission: (submissionId: string) =>
        `${baseUrl}/assessments/submissions/${submissionId}/grade`,
      quizzes: `${baseUrl}/assessments/quizzes`,
      courseQuizzes: (courseId: string) => `${baseUrl}/assessments/courses/${courseId}/quizzes`,
      quizById: (quizId: string) => `${baseUrl}/assessments/quizzes/${quizId}`,
      quizManage: (quizId: string) => `${baseUrl}/assessments/quizzes/${quizId}/manage`,
      quizAttempts: (quizId: string) => `${baseUrl}/assessments/quizzes/${quizId}/attempts`,
      myQuizAttempts: (quizId: string) => `${baseUrl}/assessments/quizzes/${quizId}/attempts/me`,
      eligibility: (courseId: string) => `${baseUrl}/assessments/eligibility/${courseId}`,
      exportGradesCsv: (courseId: string) =>
        `${baseUrl}/assessments/courses/${courseId}/grades/export`,
    },
    certificates: {
      base: `${baseUrl}/certificates`,
      issue: `${baseUrl}/certificates/issue`,
      me: `${baseUrl}/certificates/me`,
      verify: (code: string) => `${baseUrl}/certificates/verify/${code}`,
      updateStatus: (id: string) => `${baseUrl}/certificates/${id}/status`,
    },
    notifications: {
      base: `${baseUrl}/notifications`,
      me: `${baseUrl}/notifications/me`,
      markRead: (id: string) => `${baseUrl}/notifications/${id}/read`,
      readAll: `${baseUrl}/notifications/read-all`,
      announcements: `${baseUrl}/announcements`,
      announcementById: (id: string) => `${baseUrl}/announcements/${id}`,
    },
    feedback: {
      base: `${baseUrl}/feedback`,
      byCourse: (courseId: string) => `${baseUrl}/feedback/course/${courseId}`,
      instructorMe: `${baseUrl}/feedback/instructor/me`,
      reply: (id: string) => `${baseUrl}/feedback/${id}/reply`,
      moderate: (id: string) => `${baseUrl}/feedback/${id}/moderate`,
      byId: (id: string) => `${baseUrl}/feedback/${id}`,
      publicTestimonials: `${baseUrl}/public/testimonials`,
    },
  } as const;
}

export const API_ENDPOINTS = buildApiEndpoints(environment.apiBaseUrl);

/** Auth endpoints that read or set the HttpOnly `ls_refresh_token` cookie. */
export const COOKIE_AUTH_PATHS = [
  '/auth/login',
  '/auth/register',
  '/auth/refresh',
  '/auth/logout',
] as const;

/** Auth endpoints that must NOT trigger Bearer injection or 401 refresh-and-retry. */
export const PUBLIC_AUTH_PATHS = [
  '/auth/login',
  '/auth/register',
  '/auth/refresh',
  '/auth/logout',
  '/auth/public-key',
] as const;

export function isApiBaseUrl(url: string, apiBaseUrl: string = environment.apiBaseUrl): boolean {
  return url.startsWith(apiBaseUrl);
}

export function matchesApiPathSuffix(
  url: string,
  suffixes: readonly string[],
  apiBaseUrl: string = environment.apiBaseUrl
): boolean {
  if (!isApiBaseUrl(url, apiBaseUrl)) return false;
  const path = url.slice(apiBaseUrl.length).split('?')[0];
  return suffixes.some((suffix) => path === suffix);
}
