# LearnSphere LMS — Backend Setup Report

**Date:** 2026-12-28
**Project Root:** `C:\Users\admin\Downloads\LearnSphere-LMS-Project-Work`

## 1. Technology Stack (Verified from `backend/pom.xml`)
- **Java:** 21
- **Spring Boot:** 3.4.5
- **Spring Cloud:** 2024.0.1
- **Security / JWT:** Spring Security + `jjwt` 0.12.6 (RS256 access tokens in memory, HttpOnly `ls_refresh_token` cookie) + hardened HMAC-SHA256 v2 S2S auth with atomic DB nonce replay protection
- **OpenAPI:** `springdoc-openapi-starter-webmvc-ui` 2.8.6
- **Build:** Maven multi-module reactor (`edu.learnsphere:learnsphere-backend:0.1.0-SNAPSHOT`)

## 2. Maven Modules (13 Child Modules + Parent POM = 14 Reactor Modules)
| Module | Role | Default Port | Database Schema |
| --- | --- | ---: | --- |
| `common-events` | Shared Jackson-only Kafka event envelopes & domain contracts | Library | N/A |
| `common-security` | RS256 JWT service, `AuthPrincipal`, shared security utilities | Library | N/A |
| `eureka-server` | Netflix Eureka service discovery registry | `8761` | N/A |
| `api-gateway` | Spring Cloud Gateway (edge RS256 JWT filter, CORS, method-aware public GET allowlist) | `8080` | N/A |
| `auth-service` | Registration (`STUDENT`-only), login, RS256 JWT issuance, refresh rotation, logout | `8081` | `ls_auth` |
| `user-service` | User profiles, preferences, role lookup, admin listing & status updates | `8082` | `ls_users` |
| `course-service` | Courses, categories, approval workflow, featured placement, Kafka outbox + enrollment consumer | `8083` | `ls_courses` |
| `content-service` | Curriculum, sections, lessons, resources, personal lesson notes | `8084` | `ls_content` |
| `enrollment-service` | Free enrollments, lesson progress, wishlist, analytics, CSV export, Kafka outbox, S2S internal eligibility | `8085` | `ls_enrollments` |
| `assessment-service` | Assignments, submissions, grading/publish, quizzes (max 3 attempts), server-side scoring, Kafka outbox, S2S internal eligibility | `8086` | `ls_assessments` |
| `certificate-service` | Eligibility-checked issuance, public verification, admin revoke/restore, Kafka consumer + outbox | `8087` | `ls_certificates` |
| `notification-service` | Targeted inbox, mark read / read-all, announcements, Kafka consumers + outbox | `8088` | `ls_notifications` |
| `feedback-service` | Course reviews, instructor replies, admin moderation, public testimonials | `8089` | `ls_feedback` |

## 3. Infrastructure Configuration (`infra/docker/docker-compose.yml`)
- **MySQL 8.4** (`learnsphere-mysql`, `localhost:3307->3306`): All 10 databases present (`learnsphere_dev`, `ls_auth`, `ls_users`, `ls_courses`, `ls_content`, `ls_enrollments`, `ls_assessments`, `ls_certificates`, `ls_notifications`, `ls_feedback`). Persistent volume `learnsphere_mysql_data`.
- **Apache Kafka 3.9.2 KRaft** (`learnsphere-kafka`, `localhost:9092`): 26 `lms.*` topics live (including `.dlt` dead-letter topics). Persistent volume `learnsphere_kafka_data`.
- **MinIO-compatible Silo** (`learnsphere-minio`, `localhost:9000-9001`): `pgsty/silo:RELEASE.2026-12-26T00-00-00Z`, HTTP `/minio/health/live` → `200`. Persistent volume `learnsphere_minio_data`.
- **Mailpit** (`learnsphere-mailpit`, SMTP `1025`, UI/API `8025`): HTTP `/api/v1/messages` → `200`.

## 4. Safe Startup Automation
- Script: [start-learnsphere-backend.ps1](file:///c:/Users/admin/Downloads/LearnSphere-LMS-Project-Work/infra/scripts/start-learnsphere-backend.ps1)
- Features:
  - Verifies Docker container health before starting services.
  - Reads `infra/docker/.env` into process memory without printing any secret.
  - Generates ephemeral in-memory dev RSA-2048 keypair & S2S secret if caller does not supply `JWT_PRIVATE_KEY` / `JWT_PUBLIC_KEY` / `INTERNAL_CERT_SERVICE_SECRET`.
  - Never kills processes occupying existing ports; skips already-healthy services.
  - Supports waves (`-Wave stage1`, `core`, `engagement`, `all`), `-SkipBuild`, `-StatusOnly`, and memory-safe SerialGC (`-Xmx192m`) to avoid Windows pagefile exhaustion.

## 5. Configuration Findings & Notes
- **Resolved during live QA:** Granted `learnsphere_app` privileges on the 7 Stage 2 MySQL databases (`ls_courses`..`ls_feedback`) after initial Flyway startup returned `Access denied`.
- **Minor warning:** Unused `import java.util.List;` in `enrollment-service`'s `InternalServiceSecurityProperties.java:7` (harmless).
- **Profiles:** Every microservice ships `application.yml`, `application-dev.yml`, and `application-prod.yml` (33 YAML files total).
