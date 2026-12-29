# LearnSphere LMS — End-to-End Integration Report

**Date:** 2026-12-28

## 1. Architecture Connection Status
```text
Angular 22 Frontend (http://localhost:4200)
   ├── Demo Mode (useMockApi: true in environment.ts) -> LearnSphereStoreService
   └── Live Mode (useMockApi: false in environment.prod.ts)
          │  In-memory RS256 Access JWT + HttpOnly ls_refresh_token cookie + X-Correlation-Id
          ▼
Spring Cloud API Gateway (:8080)  ◄──►  Netflix Eureka (:8761)
   ├── auth-service (:8081)         -> MySQL ls_auth + Kafka
   ├── user-service (:8082)         -> MySQL ls_users + Kafka
   ├── course-service (:8083)       -> MySQL ls_courses + Kafka (outbox + consumer)
   ├── content-service (:8084)      -> MySQL ls_content
   ├── enrollment-service (:8085)   -> MySQL ls_enrollments + Kafka (outbox) + S2S HMAC internal API
   ├── assessment-service (:8086)   -> MySQL ls_assessments + Kafka (outbox) + S2S HMAC internal API
   ├── certificate-service (:8087)  -> MySQL ls_certificates + Kafka (consumer + outbox) + S2S signer
   ├── notification-service (:8088) -> MySQL ls_notifications + Kafka (consumer + outbox)
   └── feedback-service (:8089)     -> MySQL ls_feedback
```

## 2. Frontend Integration Verified
- **Environment config:** `angular.json` production `fileReplacements` swaps `environment.ts` → `environment.prod.ts` (`useMockApi: false`).
- **Security invariants:** Access JWT stored strictly in memory (`AuthTokenService`); never persisted in `localStorage`/`sessionStorage`. Refresh token uses `HttpOnly` cookie with `withCredentials: true`. Single-flight `401` refresh-and-retry (max 1 retry) verified.
- **Endpoints & DTOs:** Canonical `/enrollments` everywhere; 8 domain API services wired across Public (8), Student (11 + `course-card`), Instructor (11), and Admin (12) pages.
- **Build & Tests:**
  - `npx.cmd ng test --watch=false`: **34/34 PASSED (`exit 0`)**.
  - `npx.cmd ng build --configuration development`: **PASSED (`exit 0`)**.
  - `npx.cmd ng build --configuration production`: **BLOCKED externally (`exit -2147483645`)** by Windows Smart App Control (`ERR_DLOPEN_FAILED` on `rolldown-binding.win32-x64-msvc.node`). Use Linux CI/Docker:
    ```bash
    docker run --rm -v "$(pwd)/frontend:/app" -w /app node:22-alpine sh -c "npm ci && npx ng build --configuration production"
    ```

## 3. End-to-End Business Workflow Verification
| Workflow | Verified Layer | Status |
| --- | --- | --- |
| Student registration (`STUDENT`-only), login, refresh rotation, logout | Live Gateway + Auth + Unit Tests | **PASS** |
| Profile retrieval & update (`GET/PUT /users/me`) | Live Gateway + User + Kafka (`lms.user.updated`) | **PASS** |
| Course catalog, search, details, categories | Live Gateway + Course + Unit Tests | **PASS** |
| Course creation, ownership isolation, submit, admin approve | Live Course + Security (`403` cross-instructor) | **PASS** |
| Curriculum sections, lessons, personal notes | Live Content | **PASS** |
| Free enrollment, duplicate prevention, IDOR protection, progress to `100%` | Live Enrollment + Security (`403` IDOR) | **PASS** |
| Quiz creation, student view without answer keys, max 3 attempts (`409` on 4th) | Live Assessment + Security | **PASS** |
| Certificate denial before quiz pass, issuance after 100% + quiz pass, public verify, admin revoke | Live Certificate + S2S HMAC v2 w/ nonce | **PASS** |
| Announcements & event-driven notifications | Live Kafka → Notification (`count=6`) | **PASS** |
| Public testimonials & feedback services | Live Feedback | **PASS** |

## 4. Intentionally Gated Features (No Backend Endpoints Yet)
All 5 are explicitly gated in `frontend/src/app/core/config/api.config.ts` (`BACKEND_CAPABILITIES`, all `false` in live mode; zero fake responses):
1. `forgotPassword`
2. `publicInstructorDirectory`
3. `adminRolePromotion`
4. `adminSettingsAndLogs`
5. `fileUploads` (MinIO/Silo presigned upload/download endpoints)

## 5. Known External Limitations
- **Windows Smart App Control:** Blocks `rolldown-binding.win32-x64-msvc.node` during Angular production builds; dev build & Vitest pass cleanly.
- **Windows Pagefile Ceiling:** Launching all 11 simultaneous G1GC JVMs alongside Docker Desktop triggers `DOS error=1455`. Use `infra/scripts/start-learnsphere-backend.ps1` with wave startup (`stage1`, `core`, `engagement`) and SerialGC (`-Xmx192m`).
- **Pre-existing Stage 1 Host Processes:** Ports `8080–8082` and `8761` were already running and preserved untouched. Restart them with the latest packaged JARs and shared RSA/HMAC keys before running full 11-service live browser sessions at `http://localhost:4200`.
