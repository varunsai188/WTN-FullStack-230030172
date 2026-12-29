# LearnSphere LMS — Infrastructure Setup (Backend Stage 0)

This guide covers the **Stage 0 infrastructure foundation** for the LearnSphere LMS backend. No business APIs, database entities, JWT authentication, or frontend API integration are included in this stage.

> **Confirmed Project Decisions**
> - **Payments:** No payment gateway (free/demo enrollment).
> - **Object storage:** MinIO for course resources, thumbnails, and assignment uploads.
> - **Authentication (Stage 1):** Access token JWT in frontend memory + refresh token in `Secure`, `HttpOnly` cookie.
> - **User roles:** Single role per account (`STUDENT`, `INSTRUCTOR`, or `ADMIN`).
> - **API naming:** Canonical spelling `enrollments` across routes and services.
> - **Quiz attempts:** Maximum 3 attempts per student per quiz.
> - **Certificate eligibility:** 100% lessons completed + all mandatory assessments passed.

---

## 1. Prerequisites & Detected Tool Versions

| Tool | Required | Detected on This Machine |
|---|---|---|
| Java (JDK) | 21 LTS | OpenJDK 21.0.12.1 LTS (Eclipse Temurin) |
| Apache Maven | 3.9+ | Apache Maven 3.9.16 |
| Docker Desktop / Engine | Latest | **Not installed / not on PATH** (install before starting containers) |
| Docker Compose | v2 (`docker compose`) | **Not installed / not on PATH** |

Spring versions configured in `backend/pom.xml`:
- **Spring Boot:** `3.4.5`
- **Spring Cloud:** `2024.0.1` (official Spring Boot 3.4.x compatible release train)
- **Encoding:** UTF-8

---

## 2. Project Folder Structure

```text
LearnSphere-LMS-Project-Work/
├── frontend/                     # Existing Angular 22 app (untouched, demo mode)
├── docs/
│   ├── BACKEND_ARCHITECTURE.md
│   ├── BACKEND_IMPLEMENTATION_PLAN.md
│   └── infrastructure/
│       └── INFRASTRUCTURE_SETUP.md
├── infra/
│   └── docker/
│       ├── docker-compose.yml
│       ├── .env.example
│       └── .gitignore
├── backend/
│   ├── pom.xml                   # Maven parent POM (Java 21, Boot 3.4.5, Cloud 2024.0.1)
│   ├── common-events/            # Shared library placeholder POM
│   ├── common-security/          # Shared library placeholder POM
│   ├── eureka-server/            # Runnable Eureka discovery server (:8761)
│   ├── api-gateway/              # Runnable Spring Cloud Gateway (:8080)
│   ├── auth-service/             # Placeholder POM (Stage 1)
│   ├── user-service/             # Placeholder POM (Stage 1)
│   ├── course-service/           # Placeholder POM (Stage 2)
│   ├── content-service/          # Placeholder POM (Stage 2)
│   ├── enrollment-service/       # Placeholder POM (Stage 3)
│   ├── assessment-service/       # Placeholder POM (Stage 4)
│   ├── certificate-service/      # Placeholder POM (Stage 4)
│   ├── notification-service/     # Placeholder POM (Stage 5)
│   └── feedback-service/         # Placeholder POM (Stage 3)
└── README.md
```

---

## 3. Environment Variable Configuration

1. Copy the template file inside `infra/docker/`:
   ```powershell
   Copy-Item infra/docker/.env.example infra/docker/.env
   ```
2. Edit `infra/docker/.env` and replace every `CHANGE_ME_*` placeholder with local development values (for example, MinIO root password must be at least 8 characters).
3. Never commit `infra/docker/.env` to Git (ignored by `infra/docker/.gitignore`).

---

## 4. Docker Compose Commands

Run from `infra/docker/`:

```powershell
# Validate docker-compose.yml syntax & variable resolution
docker compose --env-file .env config

# Start MySQL 8, Kafka (KRaft), MinIO (Silo image), and Mailpit
docker compose --env-file .env up -d

# Check container health status
docker compose ps

# Follow logs (optional)
docker compose logs -f

# Stop containers (preserves named volumes)
docker compose down
```

### Object Storage (Silo / MinIO-Compatible) & Development Bucket
Because `minio/minio` and `minio/mc` images are no longer available from Docker Hub, the `minio` service uses:
- **Image:** `docker.io/pgsty/silo:RELEASE.2026-12-26T00-00-00Z`
- **Compatibility notes:** Silo is a drop-in MinIO-compatible S3 object storage server supporting the existing `server /data --console-address ":9001"` command, `MINIO_ROOT_USER` / `MINIO_ROOT_PASSWORD` environment variables, `/data` volume format, ports `9000` (S3 API) and `9001` (web console), and `/minio/health/live` health endpoint. It bundles **`mcli`** in place of the separate `minio/mc` container, so the `minio-init` service has been removed.

After the `learnsphere-minio` container reports `healthy`, configure the `local` alias inside the container (reading credentials from container environment variables populated by `.env`, without printing or hardcoding secrets) and create the development bucket:

```powershell
# 1. Configure the local alias using the container's MINIO_ROOT_USER / MINIO_ROOT_PASSWORD
docker exec learnsphere-minio /bin/sh -c 'mcli alias set local http://127.0.0.1:9000 "$MINIO_ROOT_USER" "$MINIO_ROOT_PASSWORD"'

# 2. Create the development bucket (idempotent if you add --ignore-existing)
docker exec learnsphere-minio mcli mb local/learnsphere-dev-assets
```

*(Note: If you customized `MINIO_BUCKET` in `infra/docker/.env`, replace `learnsphere-dev-assets` with your configured bucket name.)*

Access the web console at `http://localhost:9001` using the `MINIO_ROOT_USER` and `MINIO_ROOT_PASSWORD` values from your `.env`.

### MySQL Separate Databases (Planned for Stages 1–5)
Docker initializes one default dev database (`MYSQL_DATABASE`). Dedicated per-service schemas (`ls_auth`, `ls_users`, `ls_courses`, `ls_content`, `ls_enrollments`, `ls_assessments`, `ls_certificates`, `ls_notifications`, `ls_feedback`) will be created via Flyway migrations starting in Stage 1.

---

## 5. Maven Commands

Run from `backend/`:

```powershell
# Validate reactor & compile all modules
mvn validate compile

# Run tests across runnable modules
mvn test

# Start Eureka Server (:8761)
mvn -pl eureka-server spring-boot:run

# In a second terminal, start API Gateway (:8080)
mvn -pl api-gateway spring-boot:run
```

### How Future Microservices Register with Eureka
Each microservice implemented in Stages 1–5 will include `spring-cloud-starter-netflix-eureka-client`, set a unique `spring.application.name` matching the route IDs in `api-gateway/src/main/resources/application.yml`, and point `eureka.client.service-url.defaultZone` to `http://localhost:8761/eureka/`.

---

## 6. Service Ports & URLs

| Component | Port | Local URL |
|---|---|---|
| Angular Frontend (demo mode) | `4200` | `http://localhost:4200` |
| API Gateway | `8080` | `http://localhost:8080` · Health: `/actuator/health` |
| Eureka Server | `8761` | `http://localhost:8761` · Health: `/actuator/health` |
| MySQL 8 | `3306` | `jdbc:mysql://localhost:3306` |
| Apache Kafka (KRaft) | `9092` | `localhost:9092` |
| MinIO S3 API | `9000` | `http://localhost:9000` |
| MinIO Web Console | `9001` | `http://localhost:9001` |
| Mailpit SMTP | `1025` | `smtp://localhost:1025` |
| Mailpit Web UI | `8025` | `http://localhost:8025` |

---

## 7. Current Security Posture (Stage 0 Only)

**JWT authentication is NOT active yet.** In Stage 0, the following infrastructure endpoints are accessible locally without authentication:
- Eureka Server (`http://localhost:8761/` and `/actuator/health`, `/actuator/info`)
- API Gateway (`/actuator/health`, `/actuator/info`, and `/actuator/gateway` in `dev` profile only)

The `/api/v1/**` gateway routes are configured as discovery placeholders pointing to `lb://<service-name>`, and no business microservices are running yet. Production profile (`SPRING_PROFILES_ACTIVE=prod`) hides actuator health details and disables `/actuator/gateway` exposure. Real RS256 JWT validation and RBAC will be implemented in **Stage 1 (`auth-service` + `common-security`)**.

---

## 8. Troubleshooting

- **`docker` command not found:** Install Docker Desktop for Windows, restart your terminal, and verify `docker compose version`.
- **Port already in use:** Change the corresponding port variable in `infra/docker/.env` (e.g., `MYSQL_PORT=3307`) or pass `-DEUREKA_PORT=8762` / `-DAPI_GATEWAY_PORT=8081`.
- **Kafka container unhealthy:** Ensure `CLUSTER_ID` is a valid base64-encoded 16-byte string (default placeholder is pre-set in `.env.example`).
- **MinIO fails to start:** `MINIO_ROOT_PASSWORD` must be at least 8 characters.

---

## 9. Verification Results & Limitations

Executed on **2026-12-28**:

| Check | Result |
|---|---|
| `mvn -f backend/pom.xml validate compile test -B -ntp -o` | **Passed** (`BUILD SUCCESS`, all 14 reactor modules validated/compiled; `eureka-server` and `api-gateway` context-load tests passed) |
| Eureka Server startup (`http://localhost:8761/`) | **Passed** (Dashboard HTTP `200`, `/actuator/health` returned `UP`) |
| API Gateway startup (`http://localhost:8080/`) | **Passed** (`/actuator/health` returned `UP`, `/actuator/gateway/routes` HTTP `200`) |
| Eureka service registration (`GET /eureka/apps`) | **Passed** (`API-GATEWAY` registered in Eureka) |
| `docker compose config` / MySQL / Kafka / MinIO / Mailpit containers | **Blocked / Not Run** — `docker` and `docker compose` are not installed or not on `PATH` on this machine |

### Object Storage Image Migration Check (2026-12-28)
- Replaced `minio/minio:latest` with `docker.io/pgsty/silo:RELEASE.2026-12-26T00-00-00Z` in `infra/docker/docker-compose.yml`.
- Removed the `minio-init` service that depended on `minio/mc:latest`.
- Updated the `minio` healthcheck to check `http://127.0.0.1:9000/minio/health/live` with `mcli ready local` fallback.
- MySQL, Kafka, Mailpit, backend Java code, and frontend Angular code were left unchanged.
- `docker compose --env-file .env config` could **not** be executed inside this environment because `docker` is not installed or not on `PATH` here. Run it manually from `infra/docker/` on a machine with Docker Desktop installed.

### Manual Retry Once Docker Desktop Is Installed
```powershell
Copy-Item infra/docker/.env.example infra/docker/.env
# Edit infra/docker/.env to replace CHANGE_ME_* values
cd infra/docker
docker compose --env-file .env config
docker compose --env-file .env up -d
docker compose ps
```

### Remaining Limitations (Stage 0 Scope)
- No business microservices, database tables, Flyway migrations, JWT auth, or frontend API integration exist yet.
- Docker containers (MySQL 8, Kafka KRaft, MinIO, Mailpit) could not be started or validated until Docker Desktop is installed.
- Running `eureka-server` and `api-gateway` concurrently on a fresh `~/.m2/repository` can race on Maven `.lastUpdated` tracking files; start them one after another on the first run.
