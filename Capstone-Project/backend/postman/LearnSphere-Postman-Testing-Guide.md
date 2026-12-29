# LearnSphere LMS — Postman API Testing Guide

## 1. Suite Files

| File | Purpose |
|---|---|
| `backend/postman/LearnSphere-LMS.postman_collection.json` | Postman Collection v2.1 (**11 folders, 131 requests**) with automated `pm.test(...)` scripts and token/ID chaining |
| `backend/postman/LearnSphere-LMS.local.postman_environment.json` | Local environment template (**31 variables**, zero hardcoded secrets) |
| `backend/postman/LearnSphere-API-Endpoint-Inventory.md` | Exact source-verified inventory of all **90 client endpoints**, **2 internal S2S endpoints**, health endpoints, and return-type notes |
| `backend/postman/LearnSphere-Postman-Testing-Guide.md` | This guide |

> Earlier draft files under `backend/postman/collections/` and `backend/postman/environments/` were preserved untouched.

---

## 2. Importing into Postman

1. Open **Postman Desktop** (recommended for local `localhost` cookie handling).
2. Click **Import** (top left).
3. Select both:
   - `backend/postman/LearnSphere-LMS.postman_collection.json`
   - `backend/postman/LearnSphere-LMS.local.postman_environment.json`
4. In the top-right environment dropdown, select **`LearnSphere LMS — Local Environment (Template)`**.

---

## 3. Environment Configuration

Before running authenticated requests, fill in these **Current Value** fields in the selected Postman environment (leave Initial Value blank for secrets so they are never exported):

| Variable | Value Guidance |
|---|---|
| `baseUrl` | Default: `http://localhost:8080/api/v1` (API Gateway prefix) |
| `gatewayUrl` | Default: `http://localhost:8080` |
| `eurekaUrl` | Default: `http://localhost:8761` |
| `authServiceUrl` .. `feedbackServiceUrl` | Default: `http://localhost:8081` .. `http://localhost:8089` (used only by `Infrastructure & Health`) |
| `testEmail` | Default: `qa.student@learnsphere.edu` (use a disposable test email for registration/E2E runs) |
| `testPassword` | **Required (secret):** Set locally. Must be **8–72 characters** with at least **1 letter** and **1 number**. Never commit it. |
| `accessToken` | **Auto-populated** by `Register`, `Login`, or `Refresh` test scripts (leave blank). |
| `refreshToken` | **Intentionally unused/blank** — see Section 4 below. |
| Entity IDs (`userId`, `courseId`, `sectionId`, `lessonId`, `resourceId`, `enrollmentId`, `assessmentId`, `submissionId`, `quizId`, `certificateId`, `certificateCode`, `notificationId`, `announcementId`, `feedbackId`, `categoryId`) | Auto-chained by create/list/login requests where available, or set manually for targeted tests. |

---

## 4. Authentication & HttpOnly Refresh Cookie Handling

- **Collection Auth:** Configured at the collection level as **Bearer Token** using `{{accessToken}}`. Public and negative-auth requests explicitly override auth to `No Auth`.
- **Correlation ID:** A collection-level pre-request script automatically attaches `X-Correlation-Id: {{$guid}}` on every request if absent.
- **Access Token Extraction:** Successful `POST /api/v1/auth/register` (`201`), `POST /api/v1/auth/login` (`200`), and `POST /api/v1/auth/refresh` (`200`) automatically save `json.accessToken` into the `accessToken` environment variable.
- **Why `refreshToken` stays blank:** LearnSphere's `auth-service` **never** returns a refresh token in JSON. Instead, it sets an `HttpOnly` cookie named **`ls_refresh_token`** (`path=/api/v1/auth`; dev: `SameSite=Lax; Secure=false`; prod: `SameSite=Strict; Secure=true`).
  - Postman automatically stores and sends this cookie in its built-in **Cookie Jar** for `localhost`.
  - Run `Login` first, then `POST /api/v1/auth/refresh` — Postman sends `ls_refresh_token`, the server rotates the cookie, and the test script updates `accessToken`.
  - Run `POST /api/v1/auth/logout` (`204 No Content`) to revoke the refresh token server-side and clear the cookie.
- **Role Testing:** Public registration **always** assigns `STUDENT`. To test `INSTRUCTOR` or `ADMIN` endpoints, log in with an existing authorized account for that role (switching `testEmail`/`testPassword` temporarily), which updates `accessToken`.
- **Note on negative tests:** `01 - Auth Service` includes 5 negative tests (duplicate email `409`, weak password `400`, invalid credentials `401`, missing token `401`, invalid JWT `401`). `02`–`05` include missing-token (`401`), unauthorized-role (`403`), and duplicate-enrollment (`409`) checks.

---

## 5. Collection Structure (11 Folders, 131 Requests)

| Folder | Requests | Scope |
|---|---:|---|
| `Infrastructure & Health` | 15 | Eureka UI/health/apps, Gateway health & public key, 9 direct `/actuator/health`, CORS preflight `OPTIONS /courses` |
| `01 - Auth Service` | 11 | 6 implemented endpoints + 5 negative tests |
| `02 - User Service` | 8 | 6 implemented endpoints + 2 negative tests (`401`, `403`) |
| `03 - Course Service` | 18 | 16 implemented endpoints + 2 negative tests (`401`, `403`) |
| `04 - Content Service` | 13 | 12 implemented endpoints + 1 negative test (`401`) |
| `05 - Enrollment Service` | 15 | 14 implemented endpoints + 1 negative test (`409`) |
| `06 - Assessment Service` | 16 | All 16 client endpoints (assignments, submissions, grading, quizzes, attempts, eligibility, CSV export) |
| `07 - Certificate Service` | 6 | 5 endpoints (status patch tested twice: revoke & restore) |
| `08 - Notification Service` | 7 | All 7 endpoints (notifications + announcements) |
| `09 - Feedback Service` | 8 | All 8 endpoints (public testimonials, reviews, replies, moderation) |
| `10 - End-to-End Student Workflow` | 14 | Sequential `E2E 01`–`E2E 14` journey chaining tokens and IDs |

> **Quiz 4th-attempt limit note:** `06 - Assessment Service` covers the implemented `POST /api/v1/assessments/quizzes/{quizId}/attempts` endpoint (server enforces max 3 attempts). To verify rejection manually, submit a 4th attempt after 3 completed attempts and expect a `400`/`409`/`422` validation error from `assessment-service`.

---

## 6. Running Requests, Folders & the Collection Runner

- **Single Request:** Select the request, ensure the environment is active, click **Send**, and inspect the **Test Results** tab.
- **Folder Run:** Right-click a folder → **Run folder** (useful for verifying one microservice at a time).
- **End-to-End Student Workflow (`10 - End-to-End Student Workflow`):**
  1. Ensure **all required services** are UP and share the **same RSA keypair** (see Section 8).
  2. Set `testEmail` to a **fresh disposable address** (e.g., `qa.e2e.<timestamp>@learnsphere.edu`) and set `testPassword` (8+ chars, letter + number).
  3. Ensure at least one `PUBLISHED` course with curriculum exists in `course-service`/`content-service`.
  4. Run folder `10 - End-to-End Student Workflow` in **Collection Runner** (1 iteration, Delay `200ms`–`500ms`).
  5. Requests chain `accessToken`, `courseId`, `lessonId`, `enrollmentId`, and `quizId` sequentially from `E2E 01` through `E2E 14`.
- **Clean Up:** Remove disposable test records only if needed using your normal DB/admin workflows; avoid pointing `testEmail` at real accounts.

---

## 7. Interpreting HTTP Status Codes

| Status | Meaning in LearnSphere |
|---|---|
| `200 OK` | Request succeeded (read, update, login, refresh, toggle, mark-all-read) |
| `201 Created` | Resource created (`register`, `course`, `section`, `lesson`, `resource`, `enrollment`, `assignment`, `submission`, `quiz`, `attempt`, `certificate`, `notification`, `announcement`, `feedback`) |
| `204 No Content` | Succeeded with empty body (`logout`, `DELETE` endpoints, `PATCH /notifications/{id}/read`) |
| `400 Bad Request` | Bean validation failure (e.g. weak password, missing required field, invalid query/body) |
| `401 Unauthorized` | Missing, expired, malformed, or **key-mismatched** JWT (see Section 8) |
| `403 Forbidden` | Valid JWT, wrong role or not the resource owner |
| `404 Not Found` | Resource ID/code does not exist |
| `409 Conflict` | Duplicate email, duplicate enrollment, duplicate feedback per course, or invalid state transition |
| `503 Service Unavailable` | Downstream microservice is not registered in Eureka or is currently stopped |

---

## 8. Diagnosing Unavailable Services & Key Mismatches

Run `Infrastructure & Health` first to inspect live availability.

### Currently Verified Runtime Baseline (at generation time)
- **Docker Infrastructure (`healthy`):** MySQL (`3307`), Kafka (`9092`), MinIO/Silo (`9000`/`9001`), Mailpit (`1025`/`8025`).
- **Host Services UP:** Angular (`4200`), Eureka (`8761`), API Gateway (`8080`), Auth (`8081`), User (`8082`).
- **Host Services DOWN:** Course (`8083`), Content (`8084`), Enrollment (`8085`), Assessment (`8086`), Certificate (`8087`), Notification (`8088`), Feedback (`8089`).

### Critical Ephemeral RSA Key Warning
- `auth-service`, `api-gateway`, and `user-service` default to `allow-ephemeral-keys-in-dev: true`.
- Unless launched with a **shared** `JWT_PRIVATE_KEY` (auth-service) and matching `JWT_PUBLIC_KEY` (gateway + all resource services), each JVM generates a different ephemeral RSA keypair on startup — causing valid login tokens from `auth-service` to fail with **`401 Unauthorized`** at the Gateway or downstream services.
- Similarly, `certificate-service` requires a shared `INTERNAL_CERT_SERVICE_SECRET` with `enrollment-service` and `assessment-service` for background HMAC-SHA256 v2 eligibility checks.
- On tight Windows pagefile environments, avoid launching all 11 G1GC JVMs simultaneously; start services in waves or with bounded heap (e.g. SerialGC `-Xmx160m`).

---

## 9. Kafka-Dependent Event Flows

These asynchronous flows rely on the running Apache Kafka broker (`localhost:9092`) and transactional outbox publishers inside each service:

1. `CoursePublished` / `CourseRejected` → triggers notifications in `notification-service`.
2. `EnrollmentCreated` → updates `course.enrolled_count` in `course-service` and creates notification.
3. `LessonCompleted` / `CourseCompleted` → triggers authoritative certificate eligibility recheck in `certificate-service` (via HMAC-signed `/internal/v1/...` calls).
4. `QuizPassed` / `AssignmentGraded` (published only) → triggers eligibility recheck and student notification.
5. `CertificateIssued` / `CertificateRevoked` → triggers student notification.
6. `NotificationCreated` → emitted after notification persistence.

When verifying async outcomes in Postman (e.g., `E2E 13 - Check Notification Inbox` or `enrolled_count`), allow a short delay (1–3 seconds) for outbox polling and Kafka consumer processing.

---

## 10. Status Matrix

| Area | Status | Notes |
|---|---|---|
| Docker infra (MySQL, Kafka, MinIO/Silo, Mailpit) | **UP & healthy** | All 10 MySQL schemas & 26 `lms.*` topics exist |
| Eureka (`8761`), Gateway (`8080`), Auth (`8081`), User (`8082`) | **UP** | Note shared ephemeral RSA key requirement before live JWT tests |
| Course, Content, Enrollment, Assessment, Certificate, Notification, Feedback (`8083`–`8089`) | **Implemented, currently DOWN** | Gateway returns `503` until started with shared JWT/S2S config |
| Internal S2S (`/internal/v1/...`) | **Implemented, excluded** | HMAC-SHA256 v2 w/ nonce; not exposed to Gateway/Postman |
| Password change, forgot/reset password, `/users/instructors`, `PATCH /users/{id}/role`, admin settings/logs, MinIO presigned uploads | **Not implemented** | Omitted from Postman collection |
| Postman automated runtime execution | **Not executed here** | JSON schema, variables, scripts, and secrets were statically validated; import and run in Postman once target services share RSA keys |
