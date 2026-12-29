# LearnSphere LMS — API Endpoint Inventory

> **Source of truth:** Verified directly against the implemented Spring Boot `@RestController` classes in `backend/`.
> **Default Gateway Prefix:** `http://localhost:8080/api/v1`
> **Discovery / Health:** Eureka (`http://localhost:8761`), Actuator (`/actuator/health`, `/actuator/info`; Gateway also exposes `/actuator/gateway`).

## Summary Counts

| Category | Count |
|---|---:|
| Implemented Business Microservices | 9 |
| Infrastructure Services (Eureka + API Gateway) | 2 |
| Implemented Client-Facing REST Endpoints | **90** |
| Internal Service-to-Service (HMAC-SHA256 v2) Endpoints | **2** |
| Total Controller Mappings | **92** |
| Postman Collection Requests (incl. health, negative tests, E2E) | **131** |

---

## 1. Auth Service (`auth-service`, port `8081`) — 6 Endpoints

Controller: `edu.learnsphere.auth.controller.AuthController` (`@RequestMapping("/api/v1/auth")`)

| Method | Path | Auth / Role | Request DTO / Params | Response / Status |
|---|---|---|---|---|
| `GET` | `/api/v1/auth/public-key` | Public | — | `200 OK` `{ issuer, algorithm: "RS256", publicKeyPem }` |
| `POST` | `/api/v1/auth/register` | Public | `RegisterRequest` (no `role` field; always assigns `STUDENT`; password 8–72 chars, ≥1 letter & ≥1 number) | `201 Created` `AuthResponse { accessToken, tokenType, expiresInSeconds, user }` + `Set-Cookie: ls_refresh_token` (`HttpOnly`) |
| `POST` | `/api/v1/auth/login` | Public | `LoginRequest { email, password }` | `200 OK` `AuthResponse` + `Set-Cookie: ls_refresh_token` (`HttpOnly`) |
| `POST` | `/api/v1/auth/refresh` | Cookie (`ls_refresh_token`) | `HttpOnly` cookie `path=/api/v1/auth` | `200 OK` `AuthResponse` (rotates refresh cookie) |
| `GET` | `/api/v1/auth/me` | Authenticated | Bearer JWT | `200 OK` `UserSummaryDto` |
| `POST` | `/api/v1/auth/logout` | Cookie / Public | `HttpOnly` cookie `ls_refresh_token` | `204 No Content` (revokes token & clears cookie) |

> **Note:** Refresh tokens are **never** returned in JSON response bodies. In dev profile, `ls_refresh_token` uses `SameSite=Lax; Secure=false`; in prod profile, `SameSite=Strict; Secure=true`.

---

## 2. User Service (`user-service`, port `8082`) — 6 Endpoints

Controller: `edu.learnsphere.user.controller.UserController` (`@RequestMapping("/api/v1/users")`)

| Method | Path | Auth / Role | Request DTO / Params | Response / Status |
|---|---|---|---|---|
| `GET` | `/api/v1/users/me` | Authenticated | — | `200 OK` `UserProfileDto` |
| `PUT` | `/api/v1/users/me` | Authenticated | `UpdateProfileRequest` | `200 OK` `UserProfileDto` |
| `GET` | `/api/v1/users/{id}` | Self or `ADMIN` | Path `id` | `200 OK` `UserProfileDto` |
| `GET` | `/api/v1/users/{id}/role` | Self or `ADMIN` | Path `id` | `200 OK` `{ userId, role }` |
| `GET` | `/api/v1/users` | `ADMIN` | Query `page`, `size`, `q`, `role`, `status` | `200 OK` `Page<UserProfileDto>` |
| `PATCH` | `/api/v1/users/{id}/status` | `ADMIN` | `UpdateUserStatusRequest` | `200 OK` `UserProfileDto` |

---

## 3. Course Service (`course-service`, port `8083`) — 16 Endpoints

Controller: `edu.learnsphere.course.controller.CourseController` (`@RequestMapping("/api/v1")`)

| Method | Path | Auth / Role | Request DTO / Params | Response / Status |
|---|---|---|---|---|
| `GET` | `/api/v1/courses` | Public | Query `page`, `size`, `q`, `categoryId`, `level`, `priceType`, `minRating`, `duration`, `featured`, `instructorId` | `200 OK` `Page<CourseDto>` (published only) |
| `GET` | `/api/v1/courses/{id}` | Public (if `PUBLISHED`) / Owner / `ADMIN` | Path `id` | `200 OK` `CourseDto` |
| `GET` | `/api/v1/categories` | Public | — | `200 OK` `List<CategoryDto>` |
| `GET` | `/api/v1/courses/mine` | `INSTRUCTOR`, `ADMIN` | Query `page`, `size` | `200 OK` `Page<CourseDto>` |
| `GET` | `/api/v1/admin/courses` | `ADMIN` | Query `page`, `size`, `q`, `categoryId`, `status` | `200 OK` `Page<CourseDto>` |
| `POST` | `/api/v1/categories` | `ADMIN` | `CategoryRequest` | `201 Created` `CategoryDto` |
| `PUT` | `/api/v1/categories/{id}` | `ADMIN` | `CategoryRequest` | `200 OK` `CategoryDto` |
| `POST` | `/api/v1/courses` | `INSTRUCTOR`, `ADMIN` | `CreateCourseRequest` | `201 Created` `CourseDto` |
| `PUT` | `/api/v1/courses/{id}` | Owner `INSTRUCTOR`, `ADMIN` | `UpdateCourseRequest` | `200 OK` `CourseDto` |
| `POST` | `/api/v1/courses/{id}/submit` | Owner `INSTRUCTOR`, `ADMIN` | — | `200 OK` `CourseDto` |
| `POST` | `/api/v1/courses/{id}/approve` | `ADMIN` | — | `200 OK` `CourseDto` (emits `CoursePublished`) |
| `POST` | `/api/v1/courses/{id}/reject` | `ADMIN` | `RejectCourseRequest` | `200 OK` `CourseDto` (emits `CourseRejected`) |
| `PATCH` | `/api/v1/courses/{id}/featured` | `ADMIN` | `FeaturedRequest` | `200 OK` `CourseDto` |
| `PATCH` | `/api/v1/courses/{id}/status` | `ADMIN` | `CourseStatusRequest` | `200 OK` `CourseDto` |
| `DELETE` | `/api/v1/courses/{id}` | Owner (non-published) / `ADMIN` | — | `204 No Content` |
| `DELETE` | `/api/v1/categories/{id}` | `ADMIN` (unused category) | — | `204 No Content` |

---

## 4. Content Service (`content-service`, port `8084`) — 12 Endpoints

Controller: `edu.learnsphere.content.controller.ContentController` (`@RequestMapping("/api/v1/content")`)

| Method | Path | Auth / Role | Request DTO / Params | Response / Status |
|---|---|---|---|---|
| `GET` | `/api/v1/content/courses/{courseId}/curriculum` | Public (preview) / Enrolled (full) | Path `courseId` | `200 OK` `CurriculumDto` |
| `GET` | `/api/v1/content/courses/{courseId}/stats` | Public | Path `courseId` | `200 OK` `CourseContentStatsDto` |
| `POST` | `/api/v1/content/courses/{courseId}/sections` | Owner `INSTRUCTOR`, `ADMIN` | `SectionRequest` | `201 Created` `SectionDto` |
| `PUT` | `/api/v1/content/sections/{sectionId}` | Owner `INSTRUCTOR`, `ADMIN` | `SectionRequest` | `200 OK` `SectionDto` |
| `POST` | `/api/v1/content/sections/{sectionId}/lessons` | Owner `INSTRUCTOR`, `ADMIN` | `LessonRequest` | `201 Created` `LessonDto` |
| `PUT` | `/api/v1/content/lessons/{lessonId}` | Owner `INSTRUCTOR`, `ADMIN` | `LessonRequest` | `200 OK` `LessonDto` |
| `POST` | `/api/v1/content/lessons/{lessonId}/resources` | Owner `INSTRUCTOR`, `ADMIN` | `ResourceRequest` | `201 Created` `ResourceDto` |
| `PUT` | `/api/v1/content/lessons/{lessonId}/note` | Authenticated | `LessonNoteRequest` | `200 OK` `LessonNoteDto` |
| `GET` | `/api/v1/content/lessons/{lessonId}/note` | Authenticated | Path `lessonId` | `200 OK` `LessonNoteDto` |
| `DELETE` | `/api/v1/content/resources/{resourceId}` | Owner `INSTRUCTOR`, `ADMIN` | Path `resourceId` | `204 No Content` |
| `DELETE` | `/api/v1/content/lessons/{lessonId}` | Owner `INSTRUCTOR`, `ADMIN` | Path `lessonId` | `204 No Content` |
| `DELETE` | `/api/v1/content/sections/{sectionId}` | Owner `INSTRUCTOR`, `ADMIN` | Path `sectionId` | `204 No Content` |

---

## 5. Enrollment Service (`enrollment-service`, port `8085`) — 14 Client Endpoints

Controller: `edu.learnsphere.enrollment.controller.EnrollmentController` (`@RequestMapping("/api/v1/enrollments")`)

| Method | Path | Auth / Role | Request DTO / Params | Response / Status |
|---|---|---|---|---|
| `POST` | `/api/v1/enrollments` | `STUDENT` | `EnrollRequest { courseId }` (free/demo enrollment) | `201 Created` `EnrollmentDto` (emits `EnrollmentCreated`) |
| `GET` | `/api/v1/enrollments/me` | `STUDENT` | — | `200 OK` **`List<EnrollmentDto>`** (JSON array, **not** `Page`) |
| `GET` | `/api/v1/enrollments/check` | Authenticated | Query `courseId` | `200 OK` `{ enrolled: boolean }` |
| `GET` | `/api/v1/enrollments/status` | Authenticated | Query `courseId` | `200 OK` `EnrollmentStatusDto` |
| `GET` | `/api/v1/enrollments/course/{courseId}` | Owner `INSTRUCTOR`, `ADMIN` | Path `courseId` | `200 OK` **`List<EnrollmentDto>`** (JSON array, **not** `Page`) |
| `GET` | `/api/v1/enrollments` | `ADMIN` | Query `page`, `size` | `200 OK` `Page<EnrollmentDto>` |
| `POST` | `/api/v1/enrollments/{enrollmentId}/lessons/{lessonId}/toggle` | `STUDENT` | Path `enrollmentId`, `lessonId` | `200 OK` `EnrollmentDto` (emits `LessonCompleted` / `CourseCompleted`) |
| `GET` | `/api/v1/enrollments/wishlist/me` | `STUDENT` | — | `200 OK` `List<WishlistItemDto>` |
| `POST` | `/api/v1/enrollments/wishlist/{courseId}` | `STUDENT` | Path `courseId` | `201 Created` / `200 OK` `WishlistItemDto` |
| `DELETE` | `/api/v1/enrollments/wishlist/{courseId}` | `STUDENT` | Path `courseId` | `204 No Content` |
| `GET` | `/api/v1/enrollments/analytics/student/me` | `STUDENT` | — | `200 OK` `StudentAnalyticsDto` |
| `GET` | `/api/v1/enrollments/analytics/instructor/me` | `INSTRUCTOR`, `ADMIN` | — | `200 OK` `InstructorAnalyticsDto` |
| `GET` | `/api/v1/enrollments/analytics/admin` | `ADMIN` | — | `200 OK` `AdminAnalyticsDto` |
| `GET` | `/api/v1/enrollments/export` | `ADMIN` | — | `200 OK` `text/csv` |

---

## 6. Assessment Service (`assessment-service`, port `8086`) — 16 Client Endpoints

Controller: `edu.learnsphere.assessment.controller.AssessmentController` (`@RequestMapping("/api/v1/assessments")`)

| Method | Path | Auth / Role | Request DTO / Params | Response / Status |
|---|---|---|---|---|
| `POST` | `/api/v1/assessments/assignments` | `INSTRUCTOR`, `ADMIN` | `AssignmentRequest` | `201 Created` `AssignmentDto` |
| `GET` | `/api/v1/assessments/courses/{courseId}/assignments` | Authenticated | Path `courseId` | `200 OK` `List<AssignmentDto>` |
| `PUT` | `/api/v1/assessments/assignments/{assessmentId}` | Owner `INSTRUCTOR`, `ADMIN` | `AssignmentRequest` | `200 OK` `AssignmentDto` |
| `POST` | `/api/v1/assessments/assignments/{assessmentId}/submissions` | `STUDENT` | `SubmissionRequest` | `201 Created` `SubmissionDto` |
| `GET` | `/api/v1/assessments/assignments/{assessmentId}/submissions` | Owner `INSTRUCTOR`, `ADMIN` | Path `assessmentId` | `200 OK` `List<SubmissionDto>` |
| `GET` | `/api/v1/assessments/submissions/me` | `STUDENT` | — | `200 OK` `List<SubmissionDto>` |
| `PATCH` | `/api/v1/assessments/submissions/{submissionId}/grade` | Owner `INSTRUCTOR`, `ADMIN` | `GradeSubmissionRequest` | `200 OK` `SubmissionDto` (emits `AssignmentGraded` when published) |
| `DELETE` | `/api/v1/assessments/assignments/{assessmentId}` | Owner `INSTRUCTOR`, `ADMIN` | Path `assessmentId` | `204 No Content` |
| `POST` | `/api/v1/assessments/quizzes` | `INSTRUCTOR`, `ADMIN` | `QuizRequest` (max 3 attempts enforced) | `201 Created` `QuizManageDto` |
| `GET` | `/api/v1/assessments/courses/{courseId}/quizzes` | Authenticated | Path `courseId` | `200 OK` `List<QuizSummaryDto>` |
| `GET` | `/api/v1/assessments/quizzes/{quizId}` | Authenticated (Student-safe) | Path `quizId` | `200 OK` `QuizDto` (**no answer keys / explanations**) |
| `GET` | `/api/v1/assessments/quizzes/{quizId}/manage` | Owner `INSTRUCTOR`, `ADMIN` | Path `quizId` | `200 OK` `QuizManageDto` (includes answer keys) |
| `POST` | `/api/v1/assessments/quizzes/{quizId}/attempts` | `STUDENT` | `QuizAttemptRequest` (max 3 attempts) | `201 Created` `QuizAttemptDto` (emits `QuizPassed` if passed) |
| `GET` | `/api/v1/assessments/quizzes/{quizId}/attempts/me` | `STUDENT` | Path `quizId` | `200 OK` `List<QuizAttemptDto>` |
| `GET` | `/api/v1/assessments/eligibility/{courseId}` | `STUDENT` | Path `courseId` | `200 OK` `AssessmentEligibilityDto` |
| `GET` | `/api/v1/assessments/courses/{courseId}/grades/export` | Owner `INSTRUCTOR`, `ADMIN` | Path `courseId` | `200 OK` `text/csv` |

---

## 7. Certificate Service (`certificate-service`, port `8087`) — 5 Endpoints

Controller: `edu.learnsphere.certificate.controller.CertificateController` (`@RequestMapping("/api/v1/certificates")`)

| Method | Path | Auth / Role | Request DTO / Params | Response / Status |
|---|---|---|---|---|
| `POST` | `/api/v1/certificates/issue` | `STUDENT` | `IssueCertificateRequest { courseId }` (100% lessons + mandatory assessments) | `201 Created` `CertificateDto` (emits `CertificateIssued`) |
| `GET` | `/api/v1/certificates/me` | `STUDENT` | — | `200 OK` `List<CertificateDto>` |
| `GET` | `/api/v1/certificates` | `ADMIN` | — | `200 OK` **`List<CertificateDto>`** (JSON array, **not** `Page`) |
| `GET` | `/api/v1/certificates/verify/{code}` | Public | Path `code` | `200 OK` `CertificateVerificationDto` |
| `PATCH` | `/api/v1/certificates/{id}/status` | `ADMIN` | `UpdateCertificateStatusRequest` (revoke / restore) | `200 OK` `CertificateDto` (emits `CertificateRevoked` when revoked) |

---

## 8. Notification Service (`notification-service`, port `8088`) — 7 Endpoints

Controller: `edu.learnsphere.notification.controller.NotificationController` (`@RequestMapping("/api/v1")`)

| Method | Path | Auth / Role | Request DTO / Params | Response / Status |
|---|---|---|---|---|
| `GET` | `/api/v1/notifications/me` | Authenticated | — | `200 OK` `Page<NotificationDto>` / inbox payload |
| `PATCH` | `/api/v1/notifications/{id}/read` | Authenticated (owner) | Path `id` | **`204 No Content`** (void) |
| `PATCH` | `/api/v1/notifications/read-all` | Authenticated | — | `200 OK` **`{ "markedRead": <int> }`** |
| `POST` | `/api/v1/notifications` | `ADMIN` | `CreateNotificationRequest` | `201 Created` `NotificationDto` (emits `NotificationCreated`) |
| `GET` | `/api/v1/announcements` | Authenticated | — | `200 OK` `List<AnnouncementDto>` |
| `POST` | `/api/v1/announcements` | `ADMIN` | `CreateAnnouncementRequest` | `201 Created` `AnnouncementDto` |
| `DELETE` | `/api/v1/announcements/{id}` | `ADMIN` | Path `id` | `204 No Content` |

---

## 9. Feedback Service (`feedback-service`, port `8089`) — 8 Endpoints

Controller: `edu.learnsphere.feedback.controller.FeedbackController` (`@RequestMapping("/api/v1")`)

| Method | Path | Auth / Role | Request DTO / Params | Response / Status |
|---|---|---|---|---|
| `GET` | `/api/v1/public/testimonials` | Public | — | `200 OK` `List<TestimonialDto>` |
| `GET` | `/api/v1/feedback/course/{courseId}` | Public | Path `courseId` | `200 OK` `CourseFeedbackSummaryDto` |
| `POST` | `/api/v1/feedback` | `STUDENT` (1 per course) | `SubmitFeedbackRequest` | `201 Created` `FeedbackDto` |
| `GET` | `/api/v1/feedback/instructor/me` | `INSTRUCTOR`, `ADMIN` | — | `200 OK` **`List<FeedbackDto>`** (JSON array, **not** `Page`) |
| `POST` | `/api/v1/feedback/{id}/reply` | Owner `INSTRUCTOR`, `ADMIN` | `ReplyFeedbackRequest` | `200 OK` `FeedbackDto` |
| `GET` | `/api/v1/feedback` | `ADMIN` | — | `200 OK` **`List<FeedbackDto>`** (JSON array, **not** `Page`) |
| `PATCH` | `/api/v1/feedback/{id}/moderate` | `ADMIN` | `ModerateFeedbackRequest` | `200 OK` `FeedbackDto` |
| `DELETE` | `/api/v1/feedback/{id}` | `ADMIN` | Path `id` | `204 No Content` |

---

## 10. Internal Service-to-Service Endpoints (Excluded from Gateway & Postman)

These endpoints require HMAC-SHA256 v2 request signing with per-service secret, timestamp window, and atomic one-time nonce replay prevention. They are **not** routed through the API Gateway and are intentionally excluded from the Postman collection:

| Service | Method | Path | Caller | Purpose |
|---|---|---|---|---|
| `enrollment-service` | `GET` | `/internal/v1/enrollments/status` | `certificate-service` | Authoritative 100% lesson completion check |
| `assessment-service` | `GET` | `/internal/v1/assessments/eligibility` | `certificate-service` | Authoritative mandatory-assessment pass check |

---

## 11. Infrastructure & Actuator Health Endpoints

| Service | URL | Exposed Endpoints |
|---|---|---|
| Eureka Server | `http://localhost:8761` | `/`, `/eureka/apps`, `/actuator/health`, `/actuator/info` |
| API Gateway | `http://localhost:8080` | `/actuator/health`, `/actuator/info`, `/actuator/gateway` |
| All 9 Business Services | `http://localhost:8081`–`8089` | `/actuator/health`, `/actuator/info` |

---

## 12. Return-Type Discrepancies Noted vs Earlier Assumptions

The following actual controller return types differ from generic `Page<T>` assumptions (backend/frontend source was **not** modified during Postman generation):

1. `GET /api/v1/enrollments/me` → returns **`List<EnrollmentDto>`**, not `Page<EnrollmentDto>`.
2. `GET /api/v1/enrollments/course/{courseId}` → returns **`List<EnrollmentDto>`**, not `Page<EnrollmentDto>`.
3. `GET /api/v1/certificates` (`ADMIN`) → returns **`List<CertificateDto>`**, not `Page<CertificateDto>`.
4. `GET /api/v1/feedback/instructor/me` → returns **`List<FeedbackDto>`**, not `Page<FeedbackDto>`.
5. `GET /api/v1/feedback` (`ADMIN`) → returns **`List<FeedbackDto>`**, not `Page<FeedbackDto>`.
6. `PATCH /api/v1/notifications/{id}/read` → returns **`204 No Content`** (empty body).
7. `PATCH /api/v1/notifications/read-all` → returns **`200 OK` `{ "markedRead": <int> }`**.

---

## 13. Features Not Implemented in Backend

These endpoints are **absent** from the current Spring Boot controllers and therefore omitted from the Postman collection:

- Password change (`PUT`/`POST /api/v1/auth/password` or similar)
- Forgot password / reset password flow
- Public instructor directory (`GET /api/v1/users/instructors`)
- Admin role assignment / promotion (`PATCH /api/v1/users/{id}/role`)
- Admin system settings and activity logs (`/api/v1/admin/settings`, `/api/v1/admin/activity-logs`)
- MinIO/Silo presigned file upload / download endpoints
