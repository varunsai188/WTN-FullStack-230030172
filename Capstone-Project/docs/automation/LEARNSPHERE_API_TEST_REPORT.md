# LearnSphere LMS — API Test Report

**Date:** 2026-12-28

## 1. Postman Artifacts Generated (Secrets Excluded)
- Collection (Postman v2.1): [LearnSphere-LMS.postman_collection.json](file:///c:/Users/admin/Downloads/LearnSphere-LMS-Project-Work/backend/postman/collections/LearnSphere-LMS.postman_collection.json)
- Environment Template: [LearnSphere-LMS.local.postman_environment.json](file:///c:/Users/admin/Downloads/LearnSphere-LMS-Project-Work/backend/postman/environments/LearnSphere-LMS.local.postman_environment.json)
- Covers **Health & Discovery + all 9 microservices** (`auth`, `user`, `course`, `content`, `enrollment`, `assessment`, `certificate`, `notification`, `feedback`), automatically attaches `X-Correlation-Id` on every request, captures `accessToken` and entity IDs via test scripts, and stores **no passwords, keys, or tokens**.

## 2. Live Host API Gateway Smoke Check (`http://localhost:8080`)
| Request | Expected | Actual |
| --- | --- | --- |
| `GET /api/v1/auth/public-key` | `200` | **`200`** |
| `GET /api/v1/users/me` (no token) | `401` | **`401`** |
| `GET /api/v1/auth/me` (no token) | `401` | **`401`** |
| `OPTIONS /api/v1/courses` (`Origin: http://localhost:4200`, `X-Correlation-Id`) | `200` | **`200`** |

## 3. Automated Live E2E API & Security Suite (`62/62 PASSED, 0 FAILED`)
Executed across all 11 Spring Boot microservices (Wave 1: 28/28 through Gateway `18080` + Eureka `18761`; Waves 2 & 3: 34/34 against live MySQL 8.4 + Kafka 3.9.2).

| Domain | Key Endpoints Tested | Result |
| --- | --- | --- |
| **Auth** | `POST /auth/register` (ignores `role: ADMIN` → `STUDENT`), `HttpOnly ls_refresh_token`, `POST /auth/refresh` rotation, replay rejection (`401`), duplicate email (`409`), `POST /auth/login` (`ADMIN`), `POST /auth/logout` (`204`), post-logout refresh (`401`) | **PASS** |
| **Security / RBAC / IDOR** | Missing JWT (`401`), invalid JWT (`401`), `STUDENT` → `GET /users` (`403`), `STUDENT` → `POST /courses` (`403`), `INSTRUCTOR 2` editing `INSTRUCTOR 1` course (`403`), `STUDENT 2` toggling `STUDENT 1` enrollment (`403`), student quiz omits `correctIndex`/`explanation` | **PASS** |
| **Users** | `GET /users?page=0&size=10` (Admin), `PUT /users/me` (Student) | **PASS** |
| **Courses & Categories** | Public `GET /categories`, `GET /courses?q=`, Admin `POST /categories`, Instructor `POST /courses`, `POST /submit`, Admin `POST /approve` → `PUBLISHED` | **PASS** |
| **Content** | `POST /sections`, `POST /lessons`, `PUT/GET /lessons/{id}/note` | **PASS** |
| **Enrollments & Analytics** | `POST /enrollments`, duplicate (`409`), `POST /toggle` → `100%`, `GET /analytics/student/me`, `GET /analytics/admin` | **PASS** |
| **Assessments** | `POST /quizzes`, student-safe `GET /quizzes/{id}`, attempts 1–3 accepted, **4th attempt rejected (`409`)**, server-side pass | **PASS** |
| **Certificates** | Premature `POST /certificates/issue` denied (`400`), eligible issuance after 100% + mandatory quiz pass (`201`, exercises S2S HMAC v2 w/ nonce), public `GET /verify/{code}` (`valid=true`), Admin `PATCH /{id}/status` → `REVOKED`, re-verify (`valid=false`) | **PASS** |
| **Notifications & Kafka** | Admin `POST /announcements` (`201`), live Kafka consumer populated Student 2 inbox (`GET /notifications/me`, `count=6`) | **PASS** |
| **Feedback** | Public `GET /public/testimonials` (`200`) | **PASS** |

## 4. Unit & Gateway Regression Tests
- **`api-gateway`:** `JwtGatewayGlobalFilterTest` (**5/5 PASSED**), `ApiGatewayApplicationTests` (**1/1 PASSED** outside Windows sandbox).
- **Angular Frontend (`npx.cmd ng test --watch=false`):** **6/6 files, 34/34 tests PASSED, 0 errors**.
- **Backend Reactor (`mvn -f backend/pom.xml test-compile` & `package -DskipTests`):** **14/14 modules `BUILD SUCCESS`**.
