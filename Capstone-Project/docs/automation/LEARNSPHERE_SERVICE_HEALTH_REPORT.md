# LearnSphere LMS — Service Health Report

**Date:** 2026-12-28

## 1. Docker Infrastructure Health (Live Snapshot)
| Container | Image | Health | Host Ports | Live Endpoint Check |
| --- | --- | --- | --- | --- |
| `learnsphere-mysql` | `mysql:8.4` | `healthy` (Up 9h) | `3307->3306` | `SHOW DATABASES;` returned all 10 LearnSphere schemas |
| `learnsphere-kafka` | `apache/kafka:3.9.2` | `healthy` (Up 9h) | `9092->9092` | 26 `lms.*` topics listed via `kafka-topics.sh` |
| `learnsphere-minio` | `pgsty/silo:RELEASE.2026-12-26T00-00-00Z` | `healthy` (Up 9h) | `9000-9001` | `GET /minio/health/live` → `200` |
| `learnsphere-mailpit` | `axllent/mailpit:latest` | `healthy` (Up 9h) | `1025`, `8025` | `GET /api/v1/messages` → `200` |

## 2. Currently Running Host Processes (Preserved Untouched)
| Process / Service | Port | PID | Health Endpoint | Eureka Status | Database |
| --- | ---: | ---: | --- | --- | --- |
| Angular Dev Server | `4200` | `11320` | `GET http://127.0.0.1:4200/` → `200` | N/A | N/A |
| `eureka-server` | `8761` | `4436` | `UP` (`200`) | Server | N/A |
| `api-gateway` | `8080` | `672` | `UP` (`200`) | `API-GATEWAY: UP` | N/A |
| `auth-service` | `8081` | `21808` | `UP` (`200`, MySQL `isValid()`) | `AUTH-SERVICE: UP` | `ls_auth` |
| `user-service` | `8082` | `14048` | `UP` (`200`, MySQL `isValid()`) | `USER-SERVICE: UP` | `ls_users` |

## 3. Complete 11-Service Matrix (Including Isolated Live Wave Verification)
All 7 Stage 2/3 microservices were verified live in isolated low-memory SerialGC waves (ports `18083–18089`, stopped cleanly afterward so host ports & RAM stay free):

| Service | Default Port | DB Schema | Host State | Isolated Live Verification | Kafka Status |
| --- | ---: | --- | --- | --- | --- |
| `eureka-server` | `8761` | N/A | **UP** (PID `4436`) | **PASS** (18761) | N/A |
| `api-gateway` | `8080` | N/A | **UP** (PID `672`) | **PASS** (18080, CORS + `X-Correlation-Id`) | N/A |
| `auth-service` | `8081` | `ls_auth` | **UP** (PID `21808`) | **PASS** (18081, RS256 + cookie rotation) | Producer configured |
| `user-service` | `8082` | `ls_users` | **UP** (PID `14048`) | **PASS** (18082, `lms.user.updated` live) | Producer/Consumer configured |
| `course-service` | `8083` | `ls_courses` | Not started on default port | **PASS** (18083, Flyway + CRUD + approval) | Outbox + consumer |
| `content-service` | `8084` | `ls_content` | Not started on default port | **PASS** (18084, Flyway + sections/lessons/notes) | N/A |
| `enrollment-service` | `8085` | `ls_enrollments` | Not started on default port | **PASS** (18085, Flyway + toggle + analytics) | Outbox producer |
| `assessment-service` | `8086` | `ls_assessments` | Not started on default port | **PASS** (18086, Flyway v4 + 3-attempt quiz cap) | Outbox producer |
| `certificate-service` | `8087` | `ls_certificates` | Not started on default port | **PASS** (18087, Flyway v2 + S2S HMAC + revoke) | Consumer + outbox |
| `notification-service` | `8088` | `ls_notifications` | Not started on default port | **PASS** (18088, live Kafka inbox `count=6`) | Consumer + outbox |
| `feedback-service` | `8089` | `ls_feedback` | Not started on default port | **PASS** (18089, public testimonials) | N/A |

## 4. Safe Startup Commands
To check status without changing running processes:
```powershell
.\infra\scripts\start-learnsphere-backend.ps1 -StatusOnly
```
To start Stage 2/3 waves on default ports (skipping already-UP services, using SerialGC low memory):
```powershell
.\infra\scripts\start-learnsphere-backend.ps1 -Wave core -SkipBuild
.\infra\scripts\start-learnsphere-backend.ps1 -Wave engagement -SkipBuild
```
> Note: Ensure all running services share the same `JWT_PUBLIC_KEY` / `JWT_PRIVATE_KEY` pair and `INTERNAL_CERT_SERVICE_SECRET` when validating tokens across Stage 1 + Stage 2/3 waves.
