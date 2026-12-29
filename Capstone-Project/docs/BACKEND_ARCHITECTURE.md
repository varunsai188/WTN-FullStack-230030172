# LearnSphere LMS — Spring Boot Microservices Architecture Blueprint

This document defines the planned production backend architecture designed to plug directly into the existing Angular frontend (`frontend/src/app/core/config/api.config.ts` and `ApiClientService`).

> **Note:** The current Angular frontend runs with `environment.useMockApi = true` using synchronized client-side mock services persisted to `localStorage`. Real cryptographic authentication, MySQL persistence, and Kafka messaging take effect once these Spring Boot services are implemented and connected.

## 1. High-Level Topology

```
                     ┌────────────────────────────────────────┐
                     │          Angular Frontend SPA          │
                     │   (Student / Instructor / Admin UI)    │
                     └───────────────────┬────────────────────┘
                                         │ HTTPS + JWT Bearer
                                         ▼
                     ┌────────────────────────────────────────┐
                     │    Spring Cloud API Gateway (:8080)    │
                     │   CORS · JWT Filter · Rate Limiting    │
                     └───────┬────────────────────────┬───────┘
                             │ Discovery (lb://)      │ Heartbeat
                             ▼                        ▼
              ┌─────────────────────────────┐  ┌─────────────────────────┐
              │   Netflix Eureka (:8761)    │  │   Apache Kafka (:9092)  │
              └─────────────────────────────┘  └───────────┬─────────────┘
                                                           │ Async Events
  ┌────────────┬────────────┬────────────┬────────────┬────┴───────┬────────────┐
  ▼            ▼            ▼            ▼            ▼            ▼            ▼
auth-svc    user-svc    course-svc  content-svc  enrol-svc   assess-svc   cert/notif/fb
(:8081)     (:8082)     (:8083)     (:8084)      (:8085)     (:8086)      (:8087-8089)
 MySQL       MySQL       MySQL       MySQL        MySQL       MySQL        MySQL
```

## 2. Microservice Responsibilities & Ports

| Service | Port | MySQL Schema | Core Responsibilities |
|---|---|---|---|
| `eureka-server` | `8761` | — | Dynamic service registry & instance discovery |
| `api-gateway` | `8080` | — | Centralized routing (`/api/v1/**`), CORS, JWT verification, Resilience4J circuit breakers |
| `auth-service` | `8081` | `ls_auth` | Registration, BCrypt password hashing, JWT issuance/refresh, password reset tokens |
| `user-service` | `8082` | `ls_users` | Profiles, roles (`STUDENT`, `INSTRUCTOR`, `ADMIN`), instructor verification, suspension status |
| `course-service` | `8083` | `ls_courses` | Courses, categories, pricing, lifecycle (`DRAFT`, `PENDING_APPROVAL`, `PUBLISHED`, `REJECTED`, `ARCHIVED`) |
| `content-service` | `8084` | `ls_content` | Course sections, ordered lessons, video/document resource links, object-storage keys |
| `enrolment-service` | `8085` | `ls_enrolments` | Student enrolments, lesson completion tracking, progress percentage, wishlist |
| `assessment-service` | `8086` | `ls_assessments` | Assignments, submissions, rubrics, quizzes, attempts, grading & marks publishing |
| `certificate-service` | `8087` | `ls_certificates` | Automated certificate code generation, verification lookup, revoke/restore audit |
| `notification-service` | `8088` | `ls_notifications` | User notification feeds, read tracking, admin broadcast announcements |
| `feedback-service` | `8089` | `ls_feedback` | Course ratings, reviews, instructor replies, admin moderation |

## 3. REST API Contracts (Aligned with `api.config.ts`)

- **Auth**: `POST /api/v1/auth/login`, `POST /api/v1/auth/register`, `POST /api/v1/auth/forgot-password`, `POST /api/v1/auth/refresh`, `GET /api/v1/auth/me`
- **Users**: `GET /api/v1/users`, `PATCH /api/v1/users/{id}/role`, `PATCH /api/v1/users/{id}/status`, `GET /api/v1/users/instructors`
- **Courses & Categories**: `GET/POST /api/v1/courses`, `GET/PUT/DELETE /api/v1/courses/{id}`, `POST /api/v1/courses/{id}/submit`, `POST /api/v1/courses/{id}/approve`, `POST /api/v1/courses/{id}/reject`, `GET/POST /api/v1/categories`
- **Content**: `GET/POST /api/v1/content/courses/{courseId}/sections`, `POST /api/v1/content/sections/{sectionId}/lessons`
- **Enrolments**: `POST /api/v1/enrolments`, `GET /api/v1/enrolments/student/{studentId}`, `PATCH /api/v1/enrolments/{id}/progress`
- **Assessments**: `GET/POST /api/v1/assessments/assignments`, `POST /api/v1/assessments/submissions`, `PATCH /api/v1/assessments/submissions/{id}/grade`, `GET/POST /api/v1/assessments/quizzes`, `POST /api/v1/assessments/quiz-attempts`
- **Certificates**: `GET /api/v1/certificates`, `GET /api/v1/certificates/verify/{code}`, `PATCH /api/v1/certificates/{id}/revoke`
- **Notifications & Announcements**: `GET /api/v1/notifications`, `PATCH /api/v1/notifications/{id}/read`, `GET/POST /api/v1/announcements`
- **Feedback**: `GET/POST /api/v1/feedback`, `PATCH /api/v1/feedback/{id}/moderate`
- **Settings**: `GET/PUT /api/v1/admin/settings`

## 4. Apache Kafka Event Topics

| Topic | Producer | Consumers | Purpose |
|---|---|---|---|
| `lms.user.registered` | `auth-service` | `user-service`, `notification-service` | Initialize user profile & send welcome alert |
| `lms.course.status-changed` | `course-service` | `notification-service` | Notify instructor on Admin approval/rejection |
| `lms.enrolment.created` | `enrolment-service` | `course-service`, `notification-service` | Increment enrolment counter & notify learner/instructor |
| `lms.course.completed` | `enrolment-service` | `certificate-service`, `notification-service` | Auto-issue verified completion certificate |
| `lms.submission.graded` | `assessment-service` | `notification-service` | Alert student when instructor publishes marks |
| `lms.announcement.published` | `notification-service` | Fan-out consumers | Broadcast announcements to targeted role feeds |

## 5. Resilience4J Fault-Tolerance Policy

- **Circuit Breaker** on inter-service OpenFeign calls (`slidingWindowSize=10`, `failureRateThreshold=50`, `waitDurationInOpenState=15s`).
- **Retry** with exponential backoff for transient MySQL/network failures (max 3 attempts on idempotent GETs).
- **TimeLimiter** (`timeoutDuration=3s`) at API Gateway routes so slow downstream services return graceful fallback DTOs instead of stalling dashboards.

## 6. Swapping the Angular Frontend from Mock to Live Backend

1. Start Eureka, MySQL, Kafka, all domain services, and API Gateway (`http://localhost:8080`).
2. Set `useMockApi: false` and confirm `apiBaseUrl` in `frontend/src/environments/environment.ts`.
3. Store the signed JWT returned by `POST /api/v1/auth/login` in `learnsphere_access_token` (or HTTP-only cookie in hardened deployments).
4. Swap store methods in `LearnSphereStoreService` / feature services to call `ApiClientService` against `API_ENDPOINTS`.
