# LearnSphere LMS — Complete Backend Implementation Plan

> **Status:** Planning document only — **no backend microservices, database schemas, or real JWT authentication exist yet.**
> **Basis:** Full inspection of the existing Angular 22 frontend under `frontend/src/`.
> **Preservation Guarantee:** This plan proposes no deletion or replacement of existing mock functionality. All mock state (`environment.useMockApi = true`) remains intact until each phase is integrated and verified.

---

## Table of Contents

1. [Executive Summary & Current Frontend Audit](#1-executive-summary--current-frontend-audit)
2. [Features Currently Depending on Mock Data or `localStorage`](#2-features-currently-depending-on-mock-data-or-localstorage)
3. [Spring Boot Microservices Architecture & Topology](#3-spring-boot-microservices-architecture--topology)
4. [Service-by-Service Specifications](#4-service-by-service-specifications)
5. [Complete API Catalogue & Gaps vs. Existing `api.config.ts`](#5-complete-api-catalogue--gaps-vs-existing-apiconfigts)
6. [Database Ownership Matrix & Complete MySQL Schema Design](#6-database-ownership-matrix--complete-mysql-schema-design)
7. [JWT Authentication, Spring Security & RBAC Design](#7-jwt-authentication-spring-security--rbac-design)
8. [Apache Kafka Event-Driven Architecture](#8-apache-kafka-event-driven-architecture)
9. [Resilience4J Fault Tolerance & Service Communication](#9-resilience4j-fault-tolerance--service-communication)
10. [Angular-to-Backend Integration Strategy](#10-angular-to-backend-integration-strategy)
11. [Phased Development & Testing Sequence](#11-phased-development--testing-sequence)
12. [Implementation Checklist](#12-implementation-checklist)
13. [Assumptions & Unresolved Design Decisions](#13-assumptions--unresolved-design-decisions)

---

## 1. Executive Summary & Current Frontend Audit

### Inspected Source Artifacts
| Layer | Files Inspected | Key Observations |
|---|---|---|
| Environment | `frontend/src/environments/environment.ts`, `environment.prod.ts` | `useMockApi: true`, `apiBaseUrl: 'http://localhost:8080/api/v1'` (dev) |
| API Registry | `frontend/src/app/core/config/api.config.ts` | Defines `API_ENDPOINTS` for 10 domains; missing several endpoints needed by actual UI actions (detailed in Section 5) |
| HTTP Wrapper | `frontend/src/app/core/services/api-client.service.ts` | Uses `HttpClient`, attaches `Authorization: Bearer <token>` from `localStorage['learnsphere_access_token']`; **currently unused** |
| Domain Models | `frontend/src/app/core/models/lms.models.ts` | 17 interfaces + 6 union types defining full LMS shape (`User`, `Category`, `Course`, `CourseSection`, `Lesson`, `LessonResource`, `Enrolment`, `Assignment`, `AssignmentSubmission`, `Quiz`, `QuizAttempt`, `Certificate`, `CourseFeedback`, `NotificationItem`, `Announcement`, `ActivityLog`, `PlatformSettings`, `LearnSphereState`) |
| Auth & Guards | `frontend/src/app/core/services/auth.service.ts`, `core/guards/role.guard.ts` | Demo-only session via `localStorage['learnsphere_demo_session_user_id']`; `login()` ignores password parameter (`_password`); `switchDemoRole()` swaps active session freely |
| State Store | `frontend/src/app/core/services/learnsphere-store.service.ts` | Single signal-based store persisting entire `LearnSphereState` JSON to `localStorage['learnsphere_lms_state_v1']` with 30+ mutation methods |
| Routing | `frontend/src/app/app.routes.ts` | 4 route trees: Public (9 routes + 404), Student (11 routes), Instructor (12 routes), Admin (12 routes) guarded by `roleGuard()` |
| Feature Views | `features/public/`, `features/student/`, `features/instructor/`, `features/admin/` | Verified inline hardcoded arrays, CSV exports, form fields, and `localStorage` note persistence |

### Structural Mismatches Identified in Current Frontend
1. **Password Ignored on Login:** `AuthService.login(email, _password)` matches by email only.
2. **Embedded Curriculum in `Course`:** `lms.models.ts` nests `sections: CourseSection[]` inside `Course`, whereas microservices separate `course-service` (metadata) from `content-service` (sections/lessons/resources).
3. **Hardcoded Certificate Grade:** `LearnSphereStoreService.toggleLessonCompletion()` auto-issues certificates with hardcoded `'94% (Distinction)'` instead of calculating from actual quiz attempts and assignment marks.
4. **Denormalized Display Names:** `Course`, `Enrolment`, `AssignmentSubmission`, `QuizAttempt`, `Certificate`, and `CourseFeedback` include `studentName`, `instructorName`, `courseTitle`, and `categoryName` fields — good candidates for Kafka-maintained read projections or DTO enrichment.
5. **Minor Field Naming Mismatch in Student Settings:** `student-settings.component.ts` binds the "Published Grades" toggle to `announcementAlerts`. Backend should expose explicit `gradeNotifications` and `announcementAlerts` columns.
6. **Hardcoded `dummyAdmin` Actor on Registration:** `AuthService.register()` finds the first `ADMIN` user purely to satisfy `store.addUser(admin, ...)`.
7. **Simulated Media & File Uploads:** `course-player.component.ts` renders a simulated video overlay; `student-assignments.component.ts` captures a text `fileName` string rather than binary file upload; lesson resource downloads show an info toast.
8. **Missing Pagination Support in Store:** Only client-side slicing exists on `admin-users`, `admin-courses`, and `admin-enrolments`. Backend list endpoints must support server-side pagination (`page`, `size`, `sort`).

---

## 2. Features Currently Depending on Mock Data or `localStorage`

### A. All `localStorage` Keys Found in Source Code
| Key Pattern | Source File | Purpose | Backend Replacement |
|---|---|---|---|
| `learnsphere_lms_state_v1` | `learnsphere-store.service.ts` | Serializes entire `LearnSphereState` (users, courses, enrolments, wishlist, assignments, submissions, quizzes, attempts, certificates, feedback, notifications, announcements, activity logs, settings) | MySQL per-service schemas + REST APIs |
| `learnsphere_demo_session_user_id` | `auth.service.ts` | Persists demo active user ID across reloads | JWT access token + HTTP-only refresh cookie (or secure token flow) |
| `learnsphere_access_token` | `api-client.service.ts` | Reserved key for Bearer JWT (currently never written) | Written by real `AuthService.login()` / refreshed via interceptor |
| `learnsphere_note_${uid}_${courseId}_${lessonId}` | `course-player.component.ts` | Per-lesson personal study notes | `content-service` `lesson_notes` table |

### B. Feature-to-Mock Dependency Map
| Role / Area | Page / Component | Mock Operations Used |
|---|---|---|
| Public | `home.component.ts` | `publishedCourses()`, `categories()`, `instructors()`, `getCourseCountByCategory()`, **inline `testimonials[]`** |
| Public | `course-catalogue.component.ts` | `publishedCourses()`, `categories()`, client-side filter/sort |
| Public | `course-details.component.ts` | `getCourseById()`, `getUserById()`, `getEnrolment()`, `isInWishlist()`, `feedback()`, `enrolInCourse()`, `toggleWishlist()`, `submitCourseFeedback()`, `settings().pricingEnabled` |
| Public | `instructors.component.ts`, `instructor-profile-public.component.ts` | `instructors()`, `getUserById()`, `publishedCourses()` |
| Public / Auth | `login.component.ts`, `register.component.ts`, `forgot-password.component.ts` | `AuthService.login()`, `register()`, `settings().allowSelfRegistration`, simulated reset confirmation |
| Student | `student-overview.component.ts` | `getStudentEnrolments()`, `certificates()`, `assignments()`, `submissions()`, `quizAttempts()`, `getNotificationsForUser()`, **inline `weeklyProgressData[]`** |
| Student | `student-courses.component.ts` | `getStudentEnrolments()`, `getCourseById()` |
| Student | `course-player.component.ts` | `getCourseById()`, `getEnrolment()`, `toggleLessonCompletion()` (auto-cert), `localStorage` lesson notes, toast-only resource downloads |
| Student | `student-assignments.component.ts` | `assignments()`, `submissions()`, `submitAssignment()` |
| Student | `student-quizzes.component.ts` | `quizzes()`, `quizAttempts()`, `recordQuizAttempt()` |
| Student | `student-results.component.ts` | `submissions()` (published + graded), `quizAttempts()` |
| Student | `student-progress.component.ts` | `getStudentEnrolments()`, **inline `dailyMinutes[]`**, **hardcoded `12 days` streak** |
| Student | `student-certificates.component.ts` | `certificates()`, `getStudentEnrolments()`, `window.print()` PDF |
| Student | `student-wishlist.component.ts` | `getWishlistIds()`, `toggleWishlist()`, `enrolInCourse()` |
| Student | `student-notifications.component.ts` | `getNotificationsForUser()`, `markNotificationRead()`, `markAllNotificationsRead()` |
| Student | `student-settings.component.ts` | `updateUserProfile()`, toast-only password change |
| Instructor | `instructor-overview.component.ts` | `courses()`, `submissions()`, **inline `enrolmentTrend[]`** |
| Instructor | `instructor-courses.component.ts` | `courses()`, `submitCourseForApproval()`, `deleteCourse()` |
| Instructor | `instructor-course-form.component.ts` | `categories()`, `createCourse()`, `updateCourse()`, `submitCourseForApproval()` |
| Instructor | `instructor-curriculum.component.ts` | `addSection()`, `deleteSection()`, `addLesson()`, `deleteLesson()` |
| Instructor | `instructor-assignments.component.ts` | `assignments()`, `createAssignment()`, `deleteAssignment()` |
| Instructor | `instructor-quizzes.component.ts` | `quizzes()`, `createQuiz()`, `deleteQuiz()` |
| Instructor | `instructor-submissions.component.ts` | `submissions()`, `gradeSubmission()` |
| Instructor | `instructor-marks.component.ts` | `submissions()`, `toggleSubmissionPublish()`, client-side CSV export |
| Instructor | `instructor-students.component.ts` | `enrolments()`, `getUserById()`, `getCourseById()` |
| Instructor | `instructor-feedback.component.ts` | `feedback()`, `replyToFeedback()` |
| Instructor | `instructor-profile.component.ts` | `updateUserProfile()` |
| Admin | `admin-overview.component.ts` | `users()`, `courses()`, `categories()`, `activityLogs()`, **inline `activityTrend[]`** |
| Admin | `admin-users.component.ts` | `users()`, `addUser()`, `updateUserRole()`, `updateUserStatus()` |
| Admin | `admin-instructors.component.ts` | `instructors()`, `courses()`, `toggleInstructorVerified()` |
| Admin | `admin-courses.component.ts` | `courses()`, `categories()`, `toggleCourseFeatured()`, `setCourseStatus()` |
| Admin | `admin-approvals.component.ts` | `courses()` (`PENDING_APPROVAL`), `approveCourse()`, `rejectCourse()` |
| Admin | `admin-categories.component.ts` | `categories()`, `addCategory()`, `deleteCategory()` |
| Admin | `admin-enrolments.component.ts` | `enrolments()`, client-side CSV export |
| Admin | `admin-reports.component.ts` | `publishedCourses()`, `certificates()`, **inline `monthlyEnrolments[]`**, `window.print()` |
| Admin | `admin-certificates.component.ts` | `certificates()`, `toggleCertificateStatus()` |
| Admin | `admin-feedback.component.ts` | `feedback()`, `moderateFeedback()`, `deleteFeedback()` |
| Admin | `admin-announcements.component.ts` | `announcements()`, `publishAnnouncement()`, `deleteAnnouncement()` |
| Admin | `admin-settings.component.ts` | `settings()`, `updateSettings()`, `resetDemoData()` (remove/guard in production!) |

---

## 3. Spring Boot Microservices Architecture & Topology

**Recommended Stack:**
- Java 21 LTS (already installed locally: Temurin 21.0.12)
- Spring Boot 3.4.x / Spring Cloud 2024.x (verify exact BOM compatibility at project bootstrap)
- Spring Security 6 (OAuth2 Resource Server / JWT)
- Spring Data JPA + Hibernate + Flyway migrations
- MySQL 8.0+ (database-per-service pattern)
- Netflix Eureka Server (service discovery)
- Spring Cloud Gateway (reactive edge gateway)
- Apache Kafka + KRaft (no ZooKeeper required)
- Resilience4J (CircuitBreaker, Retry, TimeLimiter, Bulkhead)
- OpenFeign (or WebClient) for synchronous inter-service lookups where strictly necessary
- MapStruct / Bean Validation (`jakarta.validation`) + SpringDoc OpenAPI (Swagger UI)

### Service Communication Diagram

```mermaid
flowchart TB
    SPA["Angular 22 SPA\n(Student / Instructor / Admin)"] -->|HTTPS + Bearer JWT| GW["API Gateway (:8080)\nSpring Cloud Gateway + Resilience4J"]
    GW -.->|Discovery & Health| EUR["Eureka Server (:8761)"]

    GW --> AUTH["auth-service (:8081)"]
    GW --> USER["user-service (:8082)"]
    GW --> COURSE["course-service (:8083)"]
    GW --> CONTENT["content-service (:8084)"]
    GW --> ENROL["enrollment-service (:8085)"]
    GW --> ASSESS["assessment-service (:8086)"]
    GW --> CERT["certificate-service (:8087)"]
    GW --> NOTIF["notification-service (:8088)"]
    GW --> FB["feedback-service (:8089)"]

    AUTH --- DB1[("ls_auth")]
    USER --- DB2[("ls_users")]
    COURSE --- DB3[("ls_courses")]
    CONTENT --- DB4[("ls_content")]
    ENROL --- DB5[("ls_enrollments")]
    ASSESS --- DB6[("ls_assessments")]
    CERT --- DB7[("ls_certificates")]
    NOTIF --- DB8[("ls_notifications")]
    FB --- DB9[("ls_feedback")]

    AUTH -->|Publish| KAFKA[["Apache Kafka (:9092)"]]
    COURSE -->|Publish| KAFKA
    ENROL -->|Publish| KAFKA
    ASSESS -->|Publish| KAFKA
    CERT -->|Publish| KAFKA
    FB -->|Publish| KAFKA
    NOTIF -->|Publish / Consume| KAFKA

    KAFKA -->|Consume| USER
    KAFKA -->|Consume| COURSE
    KAFKA -->|Consume| CERT
    KAFKA -->|Consume| NOTIF
```

*(Note: All 9 domain services register with `eureka-server`. Synchronous OpenFeign calls are limited to strict validation paths — e.g., verifying `courseId` exists or checking published enrollment status — while cross-service side effects run asynchronously via Kafka.)*

---

## 4. Service-by-Service Specifications

### 4.1 Eureka Server (`eureka-server`, port `8761`)
- **Responsibilities:** Dynamic service registry, instance health monitoring, load-balanced logical names (`lb://course-service`).
- **REST Endpoints:** Eureka dashboard (`/`) and internal registry (`/eureka/**`).
- **Database:** None (stateless in-memory registry; enable peer replication in production).
- **Security:** Protect dashboard with HTTP Basic / internal network policy; never expose publicly behind the API Gateway.
- **Communication:** Receives heartbeats from API Gateway and all 9 domain services.

### 4.2 API Gateway (`api-gateway`, port `8080`)
- **Responsibilities:** Single public entry point (`/api/v1/**`), CORS policy for Angular origin, JWT signature verification & identity header propagation (`X-User-Id`, `X-User-Role`, `X-User-Email`), request rate limiting (Redis optional), Resilience4J timeouts/fallbacks, correlation ID (`X-Trace-Id`) injection, OpenAPI aggregation.
- **Route Mapping:**
  - `/api/v1/auth/**` → `lb://auth-service`
  - `/api/v1/users/**`, `/api/v1/admin/settings`, `/api/v1/admin/activity-logs` → `lb://user-service` *(or dedicated platform-settings config module inside `user-service` — see Unresolved Decisions)*
  - `/api/v1/courses/**`, `/api/v1/categories/**` → `lb://course-service`
  - `/api/v1/content/**` → `lb://content-service`
  - `/api/v1/enrolments/**` *(alias `/api/v1/enrollments/**` supported for consistency)* → `lb://enrollment-service`
  - `/api/v1/assessments/**` → `lb://assessment-service`
  - `/api/v1/certificates/**` → `lb://certificate-service`
  - `/api/v1/notifications/**`, `/api/v1/announcements/**` → `lb://notification-service`
  - `/api/v1/feedback/**`, `/api/v1/public/testimonials` → `lb://feedback-service`
- **Security:** Permits public routes (`/auth/login`, `/auth/register`, `/auth/refresh`, `/auth/forgot-password`, `/auth/reset-password`, `GET /courses`, `GET /courses/{id}`, `GET /categories`, `GET /users/instructors/**`, `GET /certificates/verify/{code}`, `GET /feedback/course/{courseId}`, `GET /public/testimonials`); validates Bearer JWT on all others.
- **Database:** None.

---

### 4.3 Auth Service (`auth-service`, port `8081`, DB: `ls_auth`)
- **Responsibilities:** Account credentials, BCrypt password hashing, registration, login, JWT access-token issuance, refresh-token rotation & revocation (logout), password-reset tokens, account status mirroring (`ACTIVE`/`SUSPENDED`).
- **Endpoints:**
  - `POST /api/v1/auth/register` — Public (respects `allowSelfRegistration`)
  - `POST /api/v1/auth/login` — Public
  - `POST /api/v1/auth/refresh` — Public (requires valid refresh token)
  - `POST /api/v1/auth/logout` — Authenticated (revokes refresh token)
  - `POST /api/v1/auth/forgot-password` — Public (returns generic 200 to prevent email enumeration)
  - `POST /api/v1/auth/reset-password` — Public (consumes hashed one-time reset token)
  - `POST /api/v1/auth/change-password` — Authenticated
  - `GET /api/v1/auth/me` — Authenticated (identity summary)
- **DTOs:**
  - `RegisterRequest { name, email, password, role: STUDENT|INSTRUCTOR, headline? }`
  - `LoginRequest { email, password }`
  - `AuthResponse { accessToken, tokenType, expiresInSeconds, user: { id, email, role, status } }` *(refresh token issued as HttpOnly cookie)*
  - `ForgotPasswordRequest { email }`, `ResetPasswordRequest { token, newPassword }`, `ChangePasswordRequest { currentPassword, newPassword }`
- **Tables:** `auth_credentials`, `refresh_tokens`, `password_reset_tokens` (see Section 6).
- **AuthZ:** Self-registration allows `STUDENT` or `INSTRUCTOR` only — **`ADMIN` creation restricted to seeded bootstrap or existing `ADMIN` via `user-service` + internal event.**
- **Communication:**
  - *Produces:* `lms.user.registered`, `lms.password.reset-requested`
  - *Consumes:* `lms.user.status-changed`, `lms.user.role-changed` (from `user-service` to keep token claims/revocation synced)

---

### 4.4 User Service (`user-service`, port `8082`, DB: `ls_users`)
- **Responsibilities:** Learner/instructor/admin profile data, preferences, social links, specializations, instructor verification badges, admin user management, platform settings, audit activity log.
- **Endpoints:**
  - `GET /api/v1/users/instructors` — Public (supports `q`, pagination)
  - `GET /api/v1/users/instructors/{id}` — Public
  - `GET /api/v1/users/me` / `PUT /api/v1/users/me` — Authenticated (update own profile & preferences)
  - `GET /api/v1/users` — `ADMIN` (search `q`, `role`, `status`, `page`, `size`)
  - `GET /api/v1/users/{id}` — `ADMIN` or self
  - `POST /api/v1/users` — `ADMIN` (creates user + publishes invite/registration event)
  - `PATCH /api/v1/users/{id}/role` — `ADMIN` (blocks self-demotion)
  - `PATCH /api/v1/users/{id}/status` — `ADMIN` (blocks self-suspension)
  - `PATCH /api/v1/users/{id}/verify` — `ADMIN` (toggle instructor verified badge)
  - `GET /api/v1/admin/settings` — Public subset (`pricingEnabled`, `allowSelfRegistration`, `platformName`, `tagline`) / Full object for `ADMIN`
  - `PUT /api/v1/admin/settings` — `ADMIN`
  - `GET /api/v1/admin/activity-logs` — `ADMIN` (`page`, `size`, `category`)
- **DTOs:**
  - `UserProfileDto` (mirrors Angular `User` interface + `preferences.gradeNotifications`)
  - `InstructorPublicDto { id, name, headline, bio, avatarInitials, avatarColor, location, verified, specializations[], rating, totalStudents, socialLinks }`
  - `UpdateProfileRequest { name, location, headline, bio, specializations[], socialLinks, preferences }`
  - `UpdateRoleRequest { role }`, `UpdateStatusRequest { status }`, `PlatformSettingsDto`, `ActivityLogDto`, `PageResponse<T>`
- **Tables:** `users`, `user_specializations`, `user_preferences`, `platform_settings`, `activity_logs`.
- **Communication:**
  - *Produces:* `lms.user.role-changed`, `lms.user.status-changed`, `lms.user.profile-updated`, `lms.settings.updated`
  - *Consumes:* `lms.user.registered`, `lms.enrolment.created` (updates `totalStudents`), `lms.feedback.submitted` (updates instructor `rating` projection), all domain audit events → `activity_logs`

---

### 4.5 Course Service (`course-service`, port `8083`, DB: `ls_courses`)
- **Responsibilities:** Course metadata, categories, pricing, levels, outcomes, skills, prerequisites, featured flags, approval workflow (`DRAFT → PENDING_APPROVAL → PUBLISHED / REJECTED → ARCHIVED`), catalog filtering & sorting, enrollment/rating read counters.
- **Endpoints:**
  - `GET /api/v1/courses` — Public (`q`, `categoryId`, `level`, `priceType=all|free|paid`, `minRating`, `duration=short|medium|long`, `featured`, `instructorId`, `sort=popular|rating|newest|duration`, `page`, `size`)
  - `GET /api/v1/courses/{id}` — Public if `PUBLISHED`; owner `INSTRUCTOR` or `ADMIN` for non-published
  - `GET /api/v1/courses/mine` — `INSTRUCTOR` (own courses + status filter)
  - `GET /api/v1/admin/courses` — `ADMIN` (all statuses, paginated)
  - `POST /api/v1/courses` — `INSTRUCTOR` (respects `autoApproveCourses` if submitted directly)
  - `PUT /api/v1/courses/{id}` — Owner `INSTRUCTOR` or `ADMIN`
  - `DELETE /api/v1/courses/{id}` — Owner `INSTRUCTOR` (draft/rejected) or `ADMIN`
  - `POST /api/v1/courses/{id}/submit` — Owner `INSTRUCTOR`
  - `POST /api/v1/courses/{id}/approve` — `ADMIN`
  - `POST /api/v1/courses/{id}/reject` — `ADMIN` (`{ reason }` required)
  - `PATCH /api/v1/courses/{id}/featured` — `ADMIN`
  - `PATCH /api/v1/courses/{id}/status` — `ADMIN` (`ARCHIVED`/`PUBLISHED`)
  - `GET /api/v1/categories` — Public (includes live `courseCount`)
  - `POST /api/v1/categories`, `PUT /api/v1/categories/{id}`, `DELETE /api/v1/categories/{id}` — `ADMIN`
- **DTOs:** `CourseSummaryDto`, `CourseDetailDto` (without heavy lesson bodies; Angular fetches curriculum from `content-service`), `CreateCourseRequest`, `UpdateCourseRequest`, `RejectCourseRequest { reason }`, `CategoryDto`.
- **Tables:** `categories`, `courses`, `course_outcomes`, `course_skills`, `course_requirements`, `course_approval_history`.
- **Communication:**
  - *Produces:* `lms.course.created`, `lms.course.status-changed`, `lms.course.updated`
  - *Consumes:* `lms.enrolment.created` (increment `enrolled_count`), `lms.course.completed` (recompute `completion_rate`), `lms.feedback.submitted` (update `rating`, `review_count`), `lms.user.profile-updated` (sync `instructor_name` projection)

---

### 4.6 Content Service (`content-service`, port `8084`, DB: `ls_content`)
- **Responsibilities:** Course sections, ordered lessons (`VIDEO`/`READING`/`LAB`), downloadable resource metadata (`PDF`/`CODE`/`SLIDES`/`LINK`), free-preview flags, **per-user personal lesson study notes** (replacing `learnsphere_note_*` `localStorage`).
- **Endpoints:**
  - `GET /api/v1/content/courses/{courseId}/curriculum` — Public returns metadata & `freePreview=true` bodies; full `content`/`videoUrl`/`resources` require enrolled `STUDENT`, owner `INSTRUCTOR`, or `ADMIN`
  - `POST /api/v1/content/courses/{courseId}/sections` — Owner `INSTRUCTOR` or `ADMIN`
  - `PUT /api/v1/content/sections/{sectionId}` / `DELETE /api/v1/content/sections/{sectionId}` — Owner `INSTRUCTOR` or `ADMIN`
  - `POST /api/v1/content/sections/{sectionId}/lessons` — Owner `INSTRUCTOR` or `ADMIN`
  - `PUT /api/v1/content/lessons/{lessonId}` / `DELETE /api/v1/content/lessons/{lessonId}` — Owner `INSTRUCTOR` or `ADMIN`
  - `POST /api/v1/content/lessons/{lessonId}/resources` / `DELETE /api/v1/content/resources/{resourceId}` — Owner `INSTRUCTOR` or `ADMIN`
  - `GET /api/v1/content/lessons/{lessonId}/note` / `PUT /api/v1/content/lessons/{lessonId}/note` — Authenticated enrolled `STUDENT` (scoped to `X-User-Id`)
  - `GET /api/v1/content/courses/{courseId}/stats` — Internal/S2S (`totalLessons`, `totalDurationMinutes`)
- **DTOs:** `SectionDto`, `LessonDto`, `LessonResourceDto`, `CreateSectionRequest`, `CreateLessonRequest`, `LessonNoteDto { lessonId, courseId, content, updatedAt }`.
- **Tables:** `course_sections`, `lessons`, `lesson_resources`, `lesson_notes`.
- **Communication:**
  - *Sync (Feign, Resilience4J):* Calls `course-service` to verify course ownership on writes; calls `enrollment-service` to verify access to non-preview lesson bodies.
  - *Produces:* `lms.content.updated` (carries `courseId`, `totalLessons` so `enrollment-service` recalculates progress percentages accurately).

---

### 4.7 Enrollment Service (`enrollment-service`, port `8085`, DB: `ls_enrollments`)
- **Responsibilities:** Student enrolments, lesson completion tracking, progress percentages, study hours logging, streak calculation, wishlist, analytics aggregates for Student & Admin dashboards.
- **Endpoints:**
  - `POST /api/v1/enrolments` — `STUDENT` (`{ courseId }`)
  - `GET /api/v1/enrolments/me` — `STUDENT` (own enrolments)
  - `GET /api/v1/enrolments/student/{studentId}` — Self or `ADMIN`
  - `GET /api/v1/enrolments/course/{courseId}` — Owner `INSTRUCTOR` or `ADMIN`
  - `GET /api/v1/enrolments` — `ADMIN` (`q`, `status`, `page`, `size`)
  - `GET /api/v1/enrolments/export` — `ADMIN` (CSV download)
  - `POST /api/v1/enrolments/{enrolmentId}/lessons/{lessonId}/toggle` — Owner `STUDENT` (toggles lesson complete, updates `progressPercent` & `hoursSpent`, emits `lms.course.completed` when reaching 100%)
  - `PATCH /api/v1/enrolments/{enrolmentId}/progress` — Owner `STUDENT` (updates hours spent / last accessed)
  - `GET /api/v1/enrolments/wishlist` — `STUDENT`
  - `POST /api/v1/enrolments/wishlist/{courseId}` / `DELETE /api/v1/enrolments/wishlist/{courseId}` — `STUDENT`
  - `GET /api/v1/enrolments/analytics/student/me` — `STUDENT` (replaces hardcoded `weeklyProgressData`, `dailyMinutes`, streak)
  - `GET /api/v1/enrolments/analytics/instructor/me` — `INSTRUCTOR` (replaces hardcoded `enrolmentTrend`)
  - `GET /api/v1/enrolments/analytics/admin` — `ADMIN` (replaces hardcoded `activityTrend`, `monthlyEnrolments`)
- **DTOs:** `EnrolmentDto`, `ToggleLessonResponse { lessonId, completed, progressPercent, status, hoursSpent, courseCompleted }`, `StudyAnalyticsDto`, `TimeSeriesPointDto { label, value }`.
- **Tables:** `enrollments`, `completed_lessons`, `study_sessions`, `wishlist_items`, `course_lesson_counts` (read projection from `lms.content.updated`).
- **Communication:**
  - *Sync (Feign):* Validates course exists & is `PUBLISHED` in `course-service` before enrolment.
  - *Produces:* `lms.enrolment.created`, `lms.course.completed`
  - *Consumes:* `lms.content.updated` (updates `course_lesson_counts`), `lms.course.status-changed`

---

### 4.8 Assessment Service (`assessment-service`, port `8086`, DB: `ls_assessments`)
- **Responsibilities:** Assignment definitions & rubrics, student submissions, instructor grading & result publication toggle, quizzes & multiple-choice questions, server-side quiz scoring & attempt history, marks CSV export, final grade calculation for certificates.
- **Endpoints:**
  - `GET /api/v1/assessments/assignments` — Filtered by `courseId` (enrolled `STUDENT`, owner `INSTRUCTOR`, or `ADMIN`)
  - `POST /api/v1/assessments/assignments` — `INSTRUCTOR` / `ADMIN`
  - `PUT /api/v1/assessments/assignments/{id}` / `DELETE /api/v1/assessments/assignments/{id}` — Owner `INSTRUCTOR` / `ADMIN`
  - `GET /api/v1/assessments/submissions` — `STUDENT` (own), `INSTRUCTOR` (owned courses), `ADMIN` (all)
  - `POST /api/v1/assessments/submissions` — `STUDENT` (`assignmentId`, `fileName`/`storageKey`, `notes`)
  - `PATCH /api/v1/assessments/submissions/{id}/grade` — Owner `INSTRUCTOR` / `ADMIN` (`{ score, feedback, published }`)
  - `PATCH /api/v1/assessments/submissions/{id}/publish` — Owner `INSTRUCTOR` / `ADMIN` (`{ published }`)
  - `GET /api/v1/assessments/submissions/export` — `INSTRUCTOR` (owned courses CSV) / `ADMIN`
  - `GET /api/v1/assessments/quizzes` — Scoped by `courseId` or `scope=enrolled|all`
  - `POST /api/v1/assessments/quizzes` — `INSTRUCTOR` / `ADMIN`
  - `DELETE /api/v1/assessments/quizzes/{id}` — Owner `INSTRUCTOR` / `ADMIN`
  - `POST /api/v1/assessments/quizzes/{id}/attempts` — `STUDENT` (submits `answers[]`, server computes score & returns explanations **without exposing `correctIndex` before submission!**)
  - `GET /api/v1/assessments/quiz-attempts/me` — `STUDENT`
  - `GET /api/v1/assessments/grades/summary` — Internal/S2S (used by `certificate-service` to calculate real `finalGrade`)
- **DTOs:** `AssignmentDto`, `SubmissionDto`, `GradeSubmissionRequest`, `QuizStudentDto` (strips `correctIndex` & `explanation`), `QuizInstructorDto`, `SubmitQuizRequest { answers[], timeTakenMinutes }`, `QuizAttemptResultDto`.
- **Tables:** `assignments`, `assignment_submissions`, `quizzes`, `quiz_questions`, `quiz_attempts`.
- **Communication:**
  - *Produces:* `lms.submission.created`, `lms.submission.graded`, `lms.quiz.attempted`
  - *Consumes:* `lms.user.profile-updated`, `lms.course.updated`

---

### 4.9 Certificate Service (`certificate-service`, port `8087`, DB: `ls_certificates`)
- **Responsibilities:** Automated issuance of uniquely coded completion certificates (`{prefix}-{YYYY}-{seq}`), public credential verification, admin revoke/restore audit trail, printable/PDF metadata.
- **Endpoints:**
  - `GET /api/v1/certificates/me` — `STUDENT`
  - `GET /api/v1/certificates` — `ADMIN` (`q`, `status`, `page`, `size`)
  - `GET /api/v1/certificates/verify/{certificateCode}` — **Public**
  - `PATCH /api/v1/certificates/{id}/status` — `ADMIN` (`VALID` / `REVOKED`)
- **DTOs:** `CertificateDto`, `CertificateVerificationDto { valid, certificateCode, studentName, courseTitle, instructorName, issuedAt, finalGrade, status }`.
- **Tables:** `certificates`, `certificate_audit_log`.
- **Communication:**
  - *Consumes:* `lms.course.completed` (idempotently creates certificate — unique key on `(student_id, course_id)` prevents duplicates; queries `assessment-service` via OpenFeign for real `finalGrade` with fallback `'Completed'` via Resilience4J!).
  - *Produces:* `lms.certificate.issued`, `lms.certificate.status-changed`

---

### 4.10 Notification Service (`notification-service`, port `8088`, DB: `ls_notifications`)
- **Responsibilities:** Per-user notification inbox, role/global targeting (`userId`, `ALL`, `ROLE_STUDENT`, `ROLE_INSTRUCTOR`, `ROLE_ADMIN`), per-user read tracking, admin broadcast announcements, optional async email delivery adapter (SMTP/SES) honoring user preferences.
- **Endpoints:**
  - `GET /api/v1/notifications/me` — Authenticated (`unreadOnly`, `page`, `size`)
  - `PATCH /api/v1/notifications/{id}/read` — Authenticated
  - `PATCH /api/v1/notifications/read-all` — Authenticated
  - `GET /api/v1/announcements` — Authenticated (filtered by user role) / `ADMIN` (all)
  - `POST /api/v1/announcements` — `ADMIN`
  - `DELETE /api/v1/announcements/{id}` — `ADMIN`
- **DTOs:** `NotificationDto`, `AnnouncementDto`, `CreateAnnouncementRequest { title, message, audience, priority }`.
- **Tables:** `notifications`, `notification_reads` *(normalized so global/role broadcasts track read state independently per user!)*, `announcements`.
- **Communication:**
  - *Consumes:* `lms.user.registered`, `lms.password.reset-requested`, `lms.course.status-changed`, `lms.enrolment.created`, `lms.submission.created`, `lms.submission.graded`, `lms.quiz.attempted`, `lms.course.completed`, `lms.certificate.issued`, `lms.feedback.submitted`.
  - *Produces:* `lms.announcement.published`

---

### 4.11 Feedback Service (`feedback-service`, port `8089`, DB: `ls_feedback`)
- **Responsibilities:** Course ratings & written reviews, instructor replies, admin moderation (`VISIBLE`/`FLAGGED`/`HIDDEN`), public featured testimonials endpoint.
- **Endpoints:**
  - `GET /api/v1/feedback/course/{courseId}` — Public (`VISIBLE` reviews only, paginated)
  - `GET /api/v1/feedback/instructor/me` — `INSTRUCTOR` (reviews for owned courses + rating distribution)
  - `GET /api/v1/feedback` — `ADMIN` (`status`, `courseId`, `page`, `size`)
  - `POST /api/v1/feedback` — Enrolled `STUDENT` (1 review per `(studentId, courseId)` recommended)
  - `POST /api/v1/feedback/{id}/reply` — Owner `INSTRUCTOR`
  - `PATCH /api/v1/feedback/{id}/moderate` — `ADMIN` (`{ status: VISIBLE|FLAGGED|HIDDEN }`)
  - `DELETE /api/v1/feedback/{id}` — `ADMIN`
  - `GET /api/v1/public/testimonials` — Public (replaces hardcoded `home.component.ts` array)
- **DTOs:** `FeedbackDto`, `CreateFeedbackRequest { courseId, rating, comment }`, `ReplyFeedbackRequest { reply }`, `ModerateFeedbackRequest { status }`, `TestimonialDto`.
- **Tables:** `course_feedback`, `testimonials`.
- **Communication:**
  - *Sync (Feign):* Verifies student is enrolled in `courseId` via `enrollment-service`.
  - *Produces:* `lms.feedback.submitted`, `lms.feedback.moderated` (so `course-service` & `user-service` recalculate average ratings!)

---

## 5. Complete API Catalogue & Gaps vs. Existing `api.config.ts`

### Gaps Found in Existing `frontend/src/app/core/config/api.config.ts`
Add these endpoints when transitioning from mock mode:
- **Auth:** `POST /auth/logout`, `POST /auth/reset-password`, `POST /auth/change-password`
- **Users:** `GET/PUT /users/me`, `PATCH /users/{id}/verify`, `GET /admin/activity-logs`
- **Courses:** `GET /courses/mine`, `GET /admin/courses`, `PATCH /courses/{id}/featured`, `PATCH /courses/{id}/status`, `PUT /categories/{id}`, `DELETE /categories/{id}`
- **Content:** `GET /content/courses/{courseId}/curriculum`, `PUT/DELETE /content/sections/{sectionId}`, `PUT/DELETE /content/lessons/{lessonId}`, `POST /content/lessons/{lessonId}/resources`, `DELETE /content/resources/{resourceId}`, `GET/PUT /content/lessons/{lessonId}/note`
- **Enrolments:** `GET /enrolments/me`, `GET /enrolments/course/{courseId}`, `GET /enrolments/export`, `POST /enrolments/{enrolmentId}/lessons/{lessonId}/toggle`, `GET/POST/DELETE /enrolments/wishlist`, `GET /enrolments/analytics/**`
- **Assessments:** `PUT/DELETE /assessments/assignments/{id}`, `PATCH /assessments/submissions/{id}/publish`, `GET /assessments/submissions/export`, `DELETE /assessments/quizzes/{id}`, `POST /assessments/quizzes/{id}/attempts`, `GET /assessments/quiz-attempts/me`
- **Certificates:** `GET /certificates/me`
- **Notifications:** `GET /notifications/me`, `PATCH /notifications/read-all`, `DELETE /announcements/{id}`
- **Feedback:** `GET /feedback/course/{courseId}`, `GET /feedback/instructor/me`, `POST /feedback/{id}/reply`, `DELETE /feedback/{id}`, `GET /public/testimonials`

### Standardized Error Envelope (RFC 7807 `ProblemDetail`)
Every microservice returns consistent JSON errors:
```json
{
  "type": "https://learnsphere.edu/errors/validation",
  "title": "Validation Failed",
  "status": 400,
  "detail": "Rejection reason is required.",
  "instance": "/api/v1/courses/crs-kafka/reject",
  "timestamp": "2026-12-28T06:00:00Z",
  "traceId": "4f8c2a1e9b",
  "fieldErrors": { "reason": "must not be blank" }
}
```

---

## 6. Database Ownership Matrix & Complete MySQL Schema Design

### Ownership Matrix (Strict Database-per-Service — Zero Cross-DB Foreign Keys)
| MySQL Database | Owning Service | Tables |
|---|---|---|
| `ls_auth` | `auth-service` | `auth_credentials`, `refresh_tokens`, `password_reset_tokens` |
| `ls_users` | `user-service` | `users`, `user_specializations`, `user_preferences`, `platform_settings`, `activity_logs` |
| `ls_courses` | `course-service` | `categories`, `courses`, `course_outcomes`, `course_skills`, `course_requirements`, `course_approval_history` |
| `ls_content` | `content-service` | `course_sections`, `lessons`, `lesson_resources`, `lesson_notes` |
| `ls_enrollments` | `enrollment-service` | `enrollments`, `completed_lessons`, `study_sessions`, `wishlist_items`, `course_lesson_counts` |
| `ls_assessments` | `assessment-service` | `assignments`, `assignment_submissions`, `quizzes`, `quiz_questions`, `quiz_attempts` |
| `ls_certificates` | `certificate-service` | `certificates`, `certificate_audit_log` |
| `ls_notifications` | `notification-service` | `notifications`, `notification_reads`, `announcements` |
| `ls_feedback` | `feedback-service` | `course_feedback`, `testimonials` |

*(All primary keys use `VARCHAR(36)` UUIDs or ULIDs stored consistently across services so external IDs remain non-sequential and safe to pass across Kafka events. InnoDB, `utf8mb4_unicode_ci`, UTC `DATETIME(3)` timestamps everywhere.)*

---

### Schema 1: `ls_auth` (`auth-service`)
- **`auth_credentials`**: `id` PK `VARCHAR(36)`, `email` `VARCHAR(190)` UNIQUE NOT NULL, `password_hash` `VARCHAR(100)` NOT NULL (BCrypt), `role` ENUM(`STUDENT`,`INSTRUCTOR`,`ADMIN`) NOT NULL, `status` ENUM(`ACTIVE`,`SUSPENDED`,`PENDING`) NOT NULL DEFAULT `'ACTIVE'`, `failed_attempts` INT DEFAULT 0, `locked_until` DATETIME(3) NULL, `created_at` DATETIME(3), `updated_at` DATETIME(3). Index: `idx_auth_email` (unique).
- **`refresh_tokens`**: `id` PK `VARCHAR(36)`, `user_id` `VARCHAR(36)` NOT NULL FK→`auth_credentials.id` ON DELETE CASCADE, `token_hash` `VARCHAR(64)` UNIQUE NOT NULL (SHA-256), `expires_at` DATETIME(3) NOT NULL, `revoked` BOOLEAN DEFAULT FALSE, `replaced_by_id` `VARCHAR(36)` NULL, `user_agent` `VARCHAR(255)` NULL, `created_at` DATETIME(3). Indexes: `idx_rt_user`, `idx_rt_expires`.
- **`password_reset_tokens`**: `id` PK `VARCHAR(36)`, `user_id` `VARCHAR(36)` NOT NULL FK→`auth_credentials.id` ON DELETE CASCADE, `token_hash` `VARCHAR(64)` UNIQUE NOT NULL, `expires_at` DATETIME(3) NOT NULL, `used_at` DATETIME(3) NULL, `created_at` DATETIME(3).

### Schema 2: `ls_users` (`user-service`)
- **`users`**: `id` PK `VARCHAR(36)` (matches `auth_credentials.id`), `name` `VARCHAR(120)` NOT NULL, `email` `VARCHAR(190)` UNIQUE NOT NULL, `role` ENUM(`STUDENT`,`INSTRUCTOR`,`ADMIN`) NOT NULL, `status` ENUM(`ACTIVE`,`SUSPENDED`,`PENDING`) NOT NULL, `headline` `VARCHAR(200)`, `bio` TEXT, `avatar_initials` `VARCHAR(4)`, `avatar_color` `VARCHAR(16)`, `location` `VARCHAR(120)`, `verified` BOOLEAN DEFAULT FALSE, `rating` DECIMAL(3,2) DEFAULT 0.00, `total_students` INT DEFAULT 0, `linkedin_url` `VARCHAR(255)`, `github_url` `VARCHAR(255)`, `website_url` `VARCHAR(255)`, `joined_date` DATE NOT NULL, `last_active` DATETIME(3). Indexes: `idx_users_role_status (role, status)`, `idx_users_name`.
- **`user_specializations`**: `id` PK `BIGINT AUTO_INCREMENT`, `user_id` `VARCHAR(36)` NOT NULL FK→`users.id` ON DELETE CASCADE, `specialization` `VARCHAR(80)` NOT NULL. Unique: `(user_id, specialization)`.
- **`user_preferences`**: `user_id` PK `VARCHAR(36)` FK→`users.id` ON DELETE CASCADE, `email_notifications` BOOLEAN DEFAULT TRUE, `assignment_reminders` BOOLEAN DEFAULT TRUE, `grade_notifications` BOOLEAN DEFAULT TRUE, `announcement_alerts` BOOLEAN DEFAULT TRUE, `weekly_digest` BOOLEAN DEFAULT TRUE, `daily_goal_minutes` INT DEFAULT 45.
- **`platform_settings`**: `id` PK `TINYINT` (singleton row `= 1`), `platform_name` `VARCHAR(120)`, `tagline` `VARCHAR(160)`, `support_email` `VARCHAR(190)`, `pricing_enabled` BOOLEAN, `auto_approve_courses` BOOLEAN, `allow_self_registration` BOOLEAN, `certificate_prefix` `VARCHAR(20)`, `maintenance_mode` BOOLEAN, `updated_by` `VARCHAR(36)`, `updated_at` DATETIME(3).
- **`activity_logs`**: `id` PK `VARCHAR(36)`, `actor_id` `VARCHAR(36)`, `actor_name` `VARCHAR(120)`, `role` ENUM(`STUDENT`,`INSTRUCTOR`,`ADMIN`), `action` `VARCHAR(160)`, `target` `VARCHAR(255)`, `category` ENUM(`COURSE`,`USER`,`ENROLMENT`,`ASSESSMENT`,`SYSTEM`), `created_at` DATETIME(3). Indexes: `idx_act_created (created_at DESC)`, `idx_act_category`.

### Schema 3: `ls_courses` (`course-service`)
- **`categories`**: `id` PK `VARCHAR(36)`, `name` `VARCHAR(100)` UNIQUE NOT NULL, `slug` `VARCHAR(120)` UNIQUE NOT NULL, `description` `VARCHAR(255)`, `icon` `VARCHAR(50)`, `accent_color` `VARCHAR(16)`, `created_at` DATETIME(3).
- **`courses`**: `id` PK `VARCHAR(36)`, `title` `VARCHAR(180)` NOT NULL, `subtitle` `VARCHAR(280)` NOT NULL, `description` TEXT NOT NULL, `category_id` `VARCHAR(36)` NOT NULL FK→`categories.id`, `category_name` `VARCHAR(100)` NOT NULL, `instructor_id` `VARCHAR(36)` NOT NULL, `instructor_name` `VARCHAR(120)` NOT NULL, `level` ENUM(`Beginner`,`Intermediate`,`Advanced`) NOT NULL, `price` DECIMAL(10,2) DEFAULT 0.00, `duration_hours` INT NOT NULL, `thumbnail_url` `VARCHAR(500)`, `rating` DECIMAL(3,2) DEFAULT 0.00, `review_count` INT DEFAULT 0, `enrolled_count` INT DEFAULT 0, `completion_rate` DECIMAL(5,2) DEFAULT 0.00, `status` ENUM(`DRAFT`,`PENDING_APPROVAL`,`PUBLISHED`,`REJECTED`,`ARCHIVED`) NOT NULL DEFAULT `'DRAFT'`, `featured` BOOLEAN DEFAULT FALSE, `rejection_reason` TEXT NULL, `language` `VARCHAR(40)` DEFAULT `'English'`, `created_at` DATETIME(3), `updated_at` DATETIME(3). Indexes: `idx_courses_status_featured`, `idx_courses_cat_level (category_id, level)`, `idx_courses_instructor`, `FULLTEXT idx_courses_ft (title, subtitle)`.
- **`course_outcomes`**: `id` PK `BIGINT AUTO_INCREMENT`, `course_id` `VARCHAR(36)` FK→`courses.id` ON DELETE CASCADE, `text` `VARCHAR(255)` NOT NULL, `sort_order` INT.
- **`course_skills`**: `id` PK `BIGINT AUTO_INCREMENT`, `course_id` `VARCHAR(36)` FK→`courses.id` ON DELETE CASCADE, `skill` `VARCHAR(60)` NOT NULL. Unique: `(course_id, skill)`.
- **`course_requirements`**: `id` PK `BIGINT AUTO_INCREMENT`, `course_id` `VARCHAR(36)` FK→`courses.id` ON DELETE CASCADE, `text` `VARCHAR(255)` NOT NULL, `sort_order` INT.
- **`course_approval_history`**: `id` PK `VARCHAR(36)`, `course_id` `VARCHAR(36)` FK→`courses.id` ON DELETE CASCADE, `admin_id` `VARCHAR(36)`, `decision` ENUM(`SUBMITTED`,`APPROVED`,`REJECTED`,`ARCHIVED`), `reason` TEXT NULL, `created_at` DATETIME(3).

### Schema 4: `ls_content` (`content-service`)
- **`course_sections`**: `id` PK `VARCHAR(36)`, `course_id` `VARCHAR(36)` NOT NULL, `title` `VARCHAR(180)` NOT NULL, `description` `VARCHAR(500)`, `sort_order` INT NOT NULL, `created_at` DATETIME(3). Index: `idx_sec_course (course_id, sort_order)`.
- **`lessons`**: `id` PK `VARCHAR(36)`, `section_id` `VARCHAR(36)` NOT NULL FK→`course_sections.id` ON DELETE CASCADE, `course_id` `VARCHAR(36)` NOT NULL, `title` `VARCHAR(180)` NOT NULL, `type` ENUM(`VIDEO`,`READING`,`LAB`) NOT NULL, `duration_minutes` INT NOT NULL, `video_url` `VARCHAR(500)` NULL, `summary` `VARCHAR(500)`, `content` MEDIUMTEXT, `free_preview` BOOLEAN DEFAULT FALSE, `sort_order` INT NOT NULL. Index: `idx_les_section (section_id, sort_order)`, `idx_les_course`.
- **`lesson_resources`**: `id` PK `VARCHAR(36)`, `lesson_id` `VARCHAR(36)` NOT NULL FK→`lessons.id` ON DELETE CASCADE, `title` `VARCHAR(180)` NOT NULL, `type` ENUM(`PDF`,`CODE`,`SLIDES`,`LINK`) NOT NULL, `url` `VARCHAR(500)` NOT NULL, `size_label` `VARCHAR(32)` NULL.
- **`lesson_notes`**: `id` PK `VARCHAR(36)`, `user_id` `VARCHAR(36)` NOT NULL, `course_id` `VARCHAR(36)` NOT NULL, `lesson_id` `VARCHAR(36)` NOT NULL FK→`lessons.id` ON DELETE CASCADE, `note_text` TEXT, `updated_at` DATETIME(3). Unique: `(user_id, lesson_id)`.

### Schema 5: `ls_enrollments` (`enrollment-service`)
- **`enrollments`**: `id` PK `VARCHAR(36)`, `student_id` `VARCHAR(36)` NOT NULL, `student_name` `VARCHAR(120)`, `course_id` `VARCHAR(36)` NOT NULL, `course_title` `VARCHAR(180)`, `progress_percent` TINYINT UNSIGNED DEFAULT 0, `status` ENUM(`ACTIVE`,`COMPLETED`) DEFAULT `'ACTIVE'`, `hours_spent` DECIMAL(6,2) DEFAULT 0.00, `enrolled_at` DATETIME(3) NOT NULL, `completed_at` DATETIME(3) NULL, `last_accessed_at` DATETIME(3). Unique: `(student_id, course_id)`. Indexes: `idx_enr_course`, `idx_enr_status`.
- **`completed_lessons`**: `id` PK `BIGINT AUTO_INCREMENT`, `enrollment_id` `VARCHAR(36)` NOT NULL FK→`enrollments.id` ON DELETE CASCADE, `lesson_id` `VARCHAR(36)` NOT NULL, `completed_at` DATETIME(3) NOT NULL. Unique: `(enrollment_id, lesson_id)`.
- **`study_sessions`**: `id` PK `VARCHAR(36)`, `student_id` `VARCHAR(36)` NOT NULL, `course_id` `VARCHAR(36)` NOT NULL, `minutes_studied` INT NOT NULL, `study_date` DATE NOT NULL. Index: `idx_study_student_date (student_id, study_date)`.
- **`wishlist_items`**: `id` PK `BIGINT AUTO_INCREMENT`, `student_id` `VARCHAR(36)` NOT NULL, `course_id` `VARCHAR(36)` NOT NULL, `created_at` DATETIME(3). Unique: `(student_id, course_id)`.
- **`course_lesson_counts`**: `course_id` PK `VARCHAR(36)`, `total_lessons` INT NOT NULL DEFAULT 0, `updated_at` DATETIME(3).

### Schema 6: `ls_assessments` (`assessment-service`)
- **`assignments`**: `id` PK `VARCHAR(36)`, `course_id` `VARCHAR(36)` NOT NULL, `title` `VARCHAR(200)` NOT NULL, `description` TEXT NOT NULL, `due_date` DATE NOT NULL, `max_points` INT NOT NULL, `rubric` TEXT, `created_by` `VARCHAR(36)` NOT NULL, `created_at` DATETIME(3). Index: `idx_asg_course (course_id, due_date)`.
- **`assignment_submissions`**: `id` PK `VARCHAR(36)`, `assignment_id` `VARCHAR(36)` NOT NULL FK→`assignments.id` ON DELETE CASCADE, `course_id` `VARCHAR(36)` NOT NULL, `student_id` `VARCHAR(36)` NOT NULL, `student_name` `VARCHAR(120)`, `file_name` `VARCHAR(255)`, `storage_key` `VARCHAR(500)` NULL, `notes` TEXT, `status` ENUM(`PENDING`,`SUBMITTED`,`GRADED`,`REVISION_REQUESTED`) DEFAULT `'SUBMITTED'`, `score` DECIMAL(6,2) NULL, `max_points` INT NOT NULL, `feedback` TEXT NULL, `published` BOOLEAN DEFAULT FALSE, `submitted_at` DATETIME(3), `graded_at` DATETIME(3) NULL. Unique: `(assignment_id, student_id)`. Index: `idx_sub_course_status (course_id, status)`.
- **`quizzes`**: `id` PK `VARCHAR(36)`, `course_id` `VARCHAR(36)` NOT NULL, `title` `VARCHAR(200)` NOT NULL, `description` TEXT, `time_limit_minutes` INT NOT NULL, `passing_score` TINYINT UNSIGNED NOT NULL, `created_by` `VARCHAR(36)` NOT NULL, `created_at` DATETIME(3). Index: `idx_qz_course`.
- **`quiz_questions`**: `id` PK `VARCHAR(36)`, `quiz_id` `VARCHAR(36)` NOT NULL FK→`quizzes.id` ON DELETE CASCADE, `prompt` TEXT NOT NULL, `options_json` JSON NOT NULL, `correct_index` TINYINT UNSIGNED NOT NULL, `explanation` TEXT, `sort_order` INT NOT NULL.
- **`quiz_attempts`**: `id` PK `VARCHAR(36)`, `quiz_id` `VARCHAR(36)` NOT NULL FK→`quizzes.id` ON DELETE CASCADE, `course_id` `VARCHAR(36)` NOT NULL, `student_id` `VARCHAR(36)` NOT NULL, `student_name` `VARCHAR(120)`, `answers_json` JSON NOT NULL, `score_percent` TINYINT UNSIGNED NOT NULL, `passed` BOOLEAN NOT NULL, `time_taken_minutes` INT NOT NULL, `completed_at` DATETIME(3). Index: `idx_qa_student_quiz (student_id, quiz_id)`.

### Schema 7: `ls_certificates` (`certificate-service`)
- **`certificates`**: `id` PK `VARCHAR(36)`, `certificate_code` `VARCHAR(40)` UNIQUE NOT NULL, `student_id` `VARCHAR(36)` NOT NULL, `student_name` `VARCHAR(120)` NOT NULL, `course_id` `VARCHAR(36)` NOT NULL, `course_title` `VARCHAR(180)` NOT NULL, `instructor_name` `VARCHAR(120)` NOT NULL, `final_grade` `VARCHAR(40)` NOT NULL, `status` ENUM(`VALID`,`REVOKED`) DEFAULT `'VALID'`, `issued_at` DATE NOT NULL, `updated_at` DATETIME(3). Unique: `(student_id, course_id)`. Index: `idx_cert_code`.
- **`certificate_audit_log`**: `id` PK `BIGINT AUTO_INCREMENT`, `certificate_id` `VARCHAR(36)` FK→`certificates.id` ON DELETE CASCADE, `actor_id` `VARCHAR(36)`, `action` ENUM(`ISSUED`,`REVOKED`,`RESTORED`), `reason` `VARCHAR(255)` NULL, `created_at` DATETIME(3).

### Schema 8: `ls_notifications` (`notification-service`)
- **`notifications`**: `id` PK `VARCHAR(36)`, `target_type` ENUM(`USER`,`ROLE`,`ALL`) NOT NULL, `target_value` `VARCHAR(64)` NOT NULL, `title` `VARCHAR(180)` NOT NULL, `message` TEXT NOT NULL, `type` ENUM(`INFO`,`SUCCESS`,`WARNING`,`ANNOUNCEMENT`,`GRADE`,`CERTIFICATE`) NOT NULL, `action_url` `VARCHAR(255)` NULL, `created_at` DATETIME(3) NOT NULL. Index: `idx_not_target (target_type, target_value, created_at DESC)`.
- **`notification_reads`**: `notification_id` `VARCHAR(36)` NOT NULL FK→`notifications.id` ON DELETE CASCADE, `user_id` `VARCHAR(36)` NOT NULL, `read_at` DATETIME(3) NOT NULL, PRIMARY KEY `(notification_id, user_id)`.
- **`announcements`**: `id` PK `VARCHAR(36)`, `title` `VARCHAR(180)` NOT NULL, `message` TEXT NOT NULL, `audience` ENUM(`ALL`,`STUDENT`,`INSTRUCTOR`) NOT NULL, `priority` ENUM(`NORMAL`,`IMPORTANT`) DEFAULT `'NORMAL'`, `published_by_id` `VARCHAR(36)` NOT NULL, `published_by_name` `VARCHAR(120)` NOT NULL, `published_at` DATETIME(3) NOT NULL.

### Schema 9: `ls_feedback` (`feedback-service`)
- **`course_feedback`**: `id` PK `VARCHAR(36)`, `course_id` `VARCHAR(36)` NOT NULL, `instructor_id` `VARCHAR(36)` NOT NULL, `student_id` `VARCHAR(36)` NOT NULL, `student_name` `VARCHAR(120)` NOT NULL, `rating` TINYINT UNSIGNED NOT NULL CHECK (`rating` BETWEEN 1 AND 5), `comment` TEXT NOT NULL, `instructor_reply` TEXT NULL, `status` ENUM(`VISIBLE`,`FLAGGED`,`HIDDEN`) DEFAULT `'VISIBLE'`, `created_at` DATETIME(3), `updated_at` DATETIME(3). Unique: `(course_id, student_id)`. Index: `idx_fb_course_status (course_id, status)`.
- **`testimonials`**: `id` PK `VARCHAR(36)`, `author_name` `VARCHAR(120)`, `role_label` `VARCHAR(160)`, `initials` `VARCHAR(4)`, `avatar_color` `VARCHAR(16)`, `quote` TEXT, `featured` BOOLEAN DEFAULT TRUE, `sort_order` INT.

---

## 7. JWT Authentication, Spring Security & RBAC Design

### Token Strategy
- **Algorithm:** RS256 (asymmetric RSA key pair preferred for microservices: only `auth-service` holds the private key; API Gateway and downstream services verify using public key / JWKS endpoint `GET /.well-known/jwks.json`).
- **Access Token (JWT):** Short-lived (**15 minutes**). Claims: `sub` (userId UUID), `email`, `role` (`STUDENT`/`INSTRUCTOR`/`ADMIN`), `iss` (`learnsphere-auth`), `iat`, `exp`, `jti`.
- **Refresh Token:** Opaque cryptographically random 256-bit token (**7 days**), stored **SHA-256 hashed** in `ls_auth.refresh_tokens`, rotated on every `POST /api/v1/auth/refresh`, delivered via **`HttpOnly; Secure; SameSite=Strict`** cookie.

### Lifecycle Flows
1. **Register (`POST /auth/register`):** Validates `allowSelfRegistration`, hashes password with BCrypt (cost 10–12), inserts `auth_credentials`, emits `lms.user.registered`, returns access token + sets refresh cookie.
2. **Login (`POST /auth/login`):** Checks credentials & `status != SUSPENDED` & brute-force lock (`failed_attempts >= 5` → 15-min lock), resets counter, creates rotated refresh token, returns access token.
3. **Token Validation (API Gateway + Resource Servers):** Gateway validates signature & expiry, strips client-supplied `X-User-*` headers, injects verified `X-User-Id`, `X-User-Role`, `X-User-Email`. Downstream services configure Spring Security `@EnableMethodSecurity` and re-verify ownership (e.g., an `INSTRUCTOR` can only edit courses where `course.instructorId == currentUserId`).
4. **Logout (`POST /auth/logout`):** Marks refresh token `revoked = true` in DB and clears HttpOnly cookie.
5. **Password Reset:** `POST /auth/forgot-password` generates random token, stores SHA-256 hash with 30-min TTL, emits `lms.password.reset-requested` for email dispatch; `POST /auth/reset-password` updates password and revokes **all** active refresh tokens for that user.

### RBAC Matrix
| Capability | Public | STUDENT | INSTRUCTOR | ADMIN |
|---|---|---|---|---|
| Browse published courses, categories, instructors, verify certificates | ✅ | ✅ | ✅ | ✅ |
| Enrol, toggle lessons, wishlist, submit assignments, take quizzes, review | ❌ | ✅ | ❌ | ❌ |
| Create/edit own courses, sections, lessons, assignments, quizzes, grade/reply | ❌ | ❌ | ✅ (owner only) | ✅ |
| Approve/reject/feature/archive courses, manage users/roles/categories/settings | ❌ | ❌ | ❌ | ✅ |
| Broadcast announcements, moderate feedback, revoke certificates, view audit logs | ❌ | ❌ | ❌ | ✅ |

---

## 8. Apache Kafka Event-Driven Architecture

Use a standard event envelope (`eventId`, `eventType`, `version`, `occurredAt`, `traceId`, `payload`) + **Transactional Outbox Pattern** (recommended for Phase 3 hardening) and idempotent consumers deduplicating by `eventId`.

| Topic | Producer | Consumers | Trigger & Payload Summary |
|---|---|---|---|
| `lms.user.registered` | `auth-service` | `user-service`, `notification-service` | New registration → `{ userId, name, email, role, headline }` |
| `lms.user.role-changed` | `user-service` | `auth-service` | Admin changes role → `{ userId, newRole }` (revoke refresh tokens!) |
| `lms.user.status-changed` | `user-service` | `auth-service` | Admin suspends/activates → `{ userId, newStatus }` (revoke refresh tokens!) |
| `lms.user.profile-updated` | `user-service` | `course-service`, `assessment-service` | Name updated → sync denormalized display names |
| `lms.password.reset-requested` | `auth-service` | `notification-service` | Dispatch reset email with one-time link |
| `lms.course.status-changed` | `course-service` | `notification-service`, `enrollment-service` | Submitted / Approved / Rejected / Archived → notify instructor/admin |
| `lms.content.updated` | `content-service` | `enrollment-service` | Section/lesson added or deleted → `{ courseId, totalLessons }` |
| `lms.enrolment.created` | `enrollment-service` | `course-service`, `user-service`, `notification-service` | Student enrols → increment counters & send notifications |
| `lms.course.completed` | `enrollment-service` | `certificate-service`, `course-service`, `notification-service` | 100% lessons completed → auto-issue certificate, update completion rate |
| `lms.submission.created` | `assessment-service` | `notification-service` | Assignment submitted → notify course instructor |
| `lms.submission.graded` | `assessment-service` | `notification-service` | Marks published → notify student |
| `lms.quiz.attempted` | `assessment-service` | `notification-service` | Quiz completed → notify student & record audit |
| `lms.certificate.issued` | `certificate-service` | `notification-service` | Certificate generated → notify student with code |
| `lms.feedback.submitted` | `feedback-service` | `course-service`, `user-service`, `notification-service` | New review → recompute course & instructor avg rating |
| `lms.announcement.published` | `notification-service` | Audit consumer (`user-service`) | Admin broadcast created |

---

## 9. Resilience4J Fault Tolerance & Service Communication

- **API Gateway Route Filters:** `CircuitBreaker` + `TimeLimiter` (`3s`) returning clean `503 Service Unavailable` JSON fallback (`ProblemDetail`) when a downstream service is unavailable.
- **OpenFeign Inter-Service Policies:**
  - `slidingWindowSize = 10`, `minimumNumberOfCalls = 5`, `failureRateThreshold = 50%`, `waitDurationInOpenState = 15s`, `permittedNumberOfCallsInHalfOpenState = 3`.
  - `Retry` (`maxAttempts = 3`, exponential backoff `300ms`) strictly on idempotent `GET` calls.
  - **Safe Fallbacks:** e.g., if `assessment-service` is temporarily unreachable during certificate generation, `certificate-service` retries or assigns `'Completed (Grade Pending)'` rather than dropping the completion event.
- **Kafka Error Handling:** Retry topic + Dead-Letter Topic (`*.DLT`) after 3 failed consumer attempts with structured error logging.

---

## 10. Angular-to-Backend Integration Strategy

Preserve all UI components by keeping reactive signal APIs intact while introducing HTTP-backed service adapters behind `environment.useMockApi`.

### Frontend Files to Update / Add (No Deletion of Existing Mock Mode)
1. **Add `auth.interceptor.ts` (`HttpInterceptorFn`):** Attaches `Authorization: Bearer <token>`, skips public endpoints, intercepts `401` responses to call `POST /auth/refresh` once and retry failed requests cleanly (logs out if refresh fails).
2. **Add `error.interceptor.ts`:** Parses RFC 7807 `ProblemDetail` responses and surfaces user-friendly `ToastService` errors.
3. **Update `api.config.ts`:** Add all missing endpoints listed in Section 5.
4. **Update `auth.service.ts`:** When `useMockApi === false`, delegate `login`, `register`, `logout`, `forgotPassword`, and session restore (`GET /auth/me`) to `ApiClientService`; **hide or disable the Demo Role Switcher in `dashboard-layout.component.ts` when `useMockApi === false`.**
5. **Create Feature API Services (facade pattern):** `CourseApiService`, `ContentApiService`, `EnrollmentApiService`, `AssessmentApiService`, `CertificateApiService`, `NotificationApiService`, `FeedbackApiService`, `UserApiService`, `AnalyticsApiService`.
6. **Migrate `LearnSphereStoreService` incrementally:** Keep the existing `LearnSphereStoreService` for mock mode, OR implement a `DataGateway` interface with two providers (`MockStoreProvider` vs `HttpApiProvider`) chosen in `app.config.ts` via `environment.useMockApi`.
7. **Component Adjustments Required:**
   - `course-player.component.ts`: Fetch curriculum from `content-service` + load/save notes via `/content/lessons/{id}/note` instead of `localStorage`.
   - `student-quizzes.component.ts`: Submit answers to server endpoint and display returned score + explanations.
   - `home.component.ts` & analytics views: Replace inline mock arrays (`testimonials`, `weeklyProgressData`, `dailyMinutes`, `enrolmentTrend`, `activityTrend`, `monthlyEnrolments`) with API responses.
   - `admin-settings.component.ts`: Hide `Reset Demo Data` button when `useMockApi === false`.
   - Add **loading spinners/skeletons** and **error retry states** around async HTTP fetches (e.g. `isLoading`, `error` signals).

---

## 11. Phased Development & Testing Sequence

| Stage | Scope | Verification Gate |
|---|---|---|
| **Stage 0 — Infrastructure** | Maven parent POM, Docker Compose (MySQL 8, Kafka KRaft, Mailpit), `eureka-server`, `api-gateway` | Eureka healthy, Gateway routes & CORS verified |
| **Stage 1 — Identity & Users** | `auth-service` (JWT + RS256 + refresh + BCrypt) + `user-service` + Flyway + RBAC + audit log | Unit + integration tests (`Testcontainers` MySQL); Angular `/login`, `/register`, `/admin/users`, `/student/settings` connected |
| **Stage 2 — Courses & Content** | `course-service` + `content-service` + approval flow + lesson notes | Instructor creates course → submits → Admin approves → Public catalogue updates; lesson notes persist in DB |
| **Stage 3 — Enrolments & Feedback** | `enrollment-service` + `feedback-service` + Kafka counters & rating projections | Student enrols, completes lessons, saves wishlist, submits review; counters update asynchronously |
| **Stage 4 — Assessments & Certificates** | `assessment-service` + `certificate-service` + server-side quiz scoring + auto-cert issuance | Student submits assignment → Instructor grades & publishes → 100% completion auto-generates verified certificate code |
| **Stage 5 — Notifications & Analytics** | `notification-service` + announcements + analytics endpoints + Mailpit emails | Real event-driven notifications & broadcasts; replace inline chart arrays in all 3 dashboards |
| **Stage 6 — Hardening & E2E** | Resilience4J chaos checks, DLT testing, OpenAPI docs, Playwright E2E, security audit, containerization | Full regression pass with `environment.useMockApi = false` |

---

## 12. Implementation Checklist

### Infrastructure & Shared Libraries
- [ ] Create `backend/` multi-module Maven project (Java 21, Spring Boot 3.4.x, Spring Cloud 2024.x)
- [ ] Create `common-events` & `common-security` shared JARs (event envelope, ProblemDetail handler, JWT parser)
- [ ] Configure `docker-compose.yml` (MySQL 8, Kafka KRaft, Mailpit, optional Redis & MinIO)
- [ ] Build & verify `eureka-server` (`:8761`)
- [ ] Build & verify `api-gateway` (`:8080`) with CORS, JWT filter, Resilience4J

### Domain Microservices
- [ ] `auth-service` + Flyway (`ls_auth`) + RS256 JWKS + refresh rotation
- [ ] `user-service` + Flyway (`ls_users`) + profiles + preferences + settings + activity logs
- [ ] `course-service` + Flyway (`ls_courses`) + catalog filters + approval workflow + categories
- [ ] `content-service` + Flyway (`ls_content`) + curriculum + resources + lesson notes
- [ ] `enrollment-service` + Flyway (`ls_enrollments`) + progress + wishlist + analytics
- [ ] `assessment-service` + Flyway (`ls_assessments`) + assignments + grading + server-scored quizzes
- [ ] `certificate-service` + Flyway (`ls_certificates`) + idempotent issuance + public verify
- [ ] `notification-service` + Flyway (`ls_notifications`) + normalized read tracking + announcements
- [ ] `feedback-service` + Flyway (`ls_feedback`) + reviews + replies + moderation + testimonials

### Frontend Integration & QA
- [ ] Complete `api.config.ts` with missing endpoints
- [ ] Add `auth.interceptor.ts` & `error.interceptor.ts`
- [ ] Implement HTTP API services & loading/error UI states
- [ ] Switch `environment.useMockApi` to `false` for integration testing (keep mock mode available!)
- [ ] Hide demo role switcher & Reset Demo Data in non-mock builds
- [ ] Execute E2E tests across Public, Student, Instructor, and Admin journeys

---

## 13. Assumptions & Unresolved Design Decisions

| Topic | Assumption Used in Plan | Decision Required Before Coding |
|---|---|---|
| **Currency & Payments** | Course `price` is stored as `DECIMAL(10,2)` USD; enrolment is immediate with no payment gateway | Confirm whether real checkout (Stripe/Razorpay) is needed or out of scope for capstone |
| **Video & File Storage** | `videoUrl`, `thumbnailUrl`, and assignment `storage_key` store URLs/keys | Choose object storage provider (local MinIO / AWS S3 / Cloudflare R2) and max upload sizes |
| **Token Storage on Web** | Access token in memory (or `localStorage` matching existing `ApiClientService`) + refresh token in HttpOnly cookie | Confirm memory-only access token (stronger XSS protection) vs `localStorage` simplicity |
| **Service Granularity** | `platform_settings` & `activity_logs` live inside `user-service` | Decide whether to keep inside `user-service` or split into a 10th `admin-config-service` |
| **Route Spelling** | Frontend uses British `enrolments`; gateway aliases `/enrollments` too | Standardize on one canonical spelling (`enrollments` or `enrolments`) before publishing OpenAPI |
| **Quiz Retakes & Attempts** | Unlimited retakes allowed; gradebook displays best score | Define max attempt limits, strict server-side timer enforcement, and question shuffling rules |
| **Final Certificate Grade** | Computed from weighted quiz + assignment averages (fallback `'Completed'`) | Confirm exact passing criteria (lessons-only 100% vs lessons + mandatory quiz/assignment pass) |
| **Email Delivery** | Mailpit for local dev testing | Choose production SMTP/provider (SES / SendGrid / Resend) |
| **Multi-Role Users** | Single `role` column per user (matches `User.role: UserRole`) | Confirm whether a user can hold both `STUDENT` and `INSTRUCTOR` simultaneously |
| **Production Angular Build** | Local Windows Application Control blocks `@rolldown/binding-win32-x64-msvc` native node binding | Plan CI/CD Linux container builds for production Angular bundles (`ng build`) |
