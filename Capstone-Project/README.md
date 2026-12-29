# LearnSphere LMS -- Learning Management System



## 1\. Project Overview

**LearnSphere LMS** is a web-based Learning Management System that
brings students, instructors, and administrators together on one
platform.

Students can discover and enroll in courses, access lessons and learning
resources, submit assignments, take quizzes, monitor their progress, and
access eligible certificates. Instructors can create and manage courses,
organize lessons, evaluate submissions, and monitor learners.
Administrators can manage users, review courses, oversee platform
activity, and publish announcements.

The project is designed around a microservices-based backend
architecture, with an Angular frontend and supporting infrastructure
managed through Docker Compose.

## 2\. Problem Statement

Learning activities are often spread across separate systems for course
registration, learning materials, assignments, assessments, and progress
tracking. This makes it difficult for learners and instructors to manage
the complete learning process.

LearnSphere LMS aims to provide a centralized platform for these
activities through role-based interfaces and a modular backend
architecture.

## 3\. Project Objectives

* Provide student, instructor, and administrator experiences.
* Support registration, login, and role-based access.
* Allow instructors to create and manage courses and lessons.
* Allow students to browse and enroll in courses.
* Support learning resources, assignments, and quizzes.
* Track learning progress and assessment results.
* Support course completion and certificate records.
* Provide notifications, announcements, and course feedback.
* Build backend services that can be developed and deployed
independently.

## 4\. User Roles and Capabilities

### Student

* Browse and search courses.
* View course and instructor details.
* Enroll in courses and access learning materials.
* Complete lessons, assignments, and quizzes.
* View marks, results, and learning progress.
* Access eligible certificates.
* Manage wishlist, notifications, and profile settings.
* Submit course ratings and feedback.

### Instructor

* Manage an instructor profile.
* Create, edit, and manage courses.
* Organize course sections and lessons.
* Add learning resources.
* Submit courses for administrator review.
* Create assignments and quizzes.
* Review submissions, grade work, and publish marks.
* Monitor student progress and course feedback.

### Administrator

* Manage student and instructor accounts.
* Manage user roles and account status.
* Verify instructors.
* Review, approve, or reject courses.
* Manage course categories and enrollments.
* Oversee certificates and feedback.
* Publish announcements.
* View reports and platform analytics.

## 5\. Technology Stack

Area                  Technology

\---

Frontend              Angular, TypeScript, HTML, CSS
Backend               Java 21, Spring Boot 3.4.5
Microservices         Spring Cloud 2024.0.1
API Gateway           Spring Cloud Gateway
Service discovery     Netflix Eureka
Security              Spring Security, JWT (RS256), BCrypt
Database              MySQL 8.4
Database migrations   Flyway
Messaging             Apache Kafka
Resilience            Resilience4J
Object storage        MinIO / Silo
Build tool            Maven
API documentation     SpringDoc / Swagger UI
API testing           Postman
Containers            Docker and Docker Compose
Version control       Git and GitHub

### 6\. Backend service responsibilities

\---

Module                                    Port Database schema      Responsibility

\---

`eureka-server`                           8761 ---                  Service registry

`api-gateway`                             8080 ---                  API routing and
gateway security

`auth-service`                            8081 `ls\_auth`            Registration,
login, tokens,
logout

`user-service`                            8082 `ls\_users`           Profiles,
preferences,
roles, account
status

`course-service`                          8083 `ls\_courses`         Courses,
categories,
course approval

`content-service`                         8084 `ls\_content`         Sections,
lessons,
learning
resources

`enrollment-service`                      8085 `ls\_enrollments`     Enrollments,
progress,
wishlist

`assessment-service`                      8086 `ls\_assessments`     Assignments,
submissions,
quizzes, grading

`certificate-service`                     8087 `ls\_certificates`    Certificate
eligibility and
records

`notification-service`                    8088 `ls\_notifications`   Notifications
and
announcements

`feedback-service`                        8089 `ls\_feedback`        Course reviews
and feedback
---

**Implementation status:** The frontend includes extensive role-based
demo functionality. The verified backend implementation includes the
shared libraries, Eureka server, API Gateway, Auth Service, and User
Service. The remaining business-service modules are present in the
repository structure, but should not be described as fully implemented
until their APIs, persistence, and tests have been completed and
verified. Check the current source code and project documentation for
the latest status.

## 7\. Frontend Features

### Public website

* Home page
* About LearnSphere
* Course catalogue and categories
* Course details
* Instructor directory and profiles
* Login and registration
* Forgot password page

### Student dashboard

* Overview dashboard
* My Courses
* Course learning interface
* Assignments
* Quizzes
* Marks and results
* Learning progress
* Certificates
* Wishlist
* Notifications
* Profile settings

### Instructor dashboard

* Overview dashboard
* My Courses
* Create and edit courses
* Sections and lessons
* Assignment management
* Quiz management
* Student submissions
* Marks management
* Student progress
* Course feedback
* Instructor profile

### Administrator dashboard

* Overview dashboard
* User management
* Instructor management
* Course management and approval
* Category management
* Enrollment management
* Reports and analytics
* Certificate management
* Feedback moderation
* Announcements
* System settings

## 8\. Authentication and Security

The implemented identity architecture uses:

* BCrypt password hashing.
* RS256-signed access JWTs.
* Short-lived access tokens.
* Opaque refresh tokens stored as SHA-256 hashes.
* Refresh-token rotation and reuse detection.
* HTTP-only refresh-token cookies.
* Logout and refresh-token revocation.
* Gateway validation of bearer tokens.
* Removal of untrusted client-supplied identity headers.
* Role and account-status checks.

### Authentication endpoints

All paths below are accessed through the API Gateway.

\---

Method                  Endpoint                    Purpose

\---

`POST`                  `/api/v1/auth/register`     Register a student
account

`POST`                  `/api/v1/auth/login`        Authenticate a user

`POST`                  `/api/v1/auth/refresh`      Rotate the refresh
token and obtain a new
access token

`POST`                  `/api/v1/auth/logout`       Revoke the refresh
token

`GET`                   `/api/v1/auth/me`           Get the authenticated
user's identity

`GET`                   `/api/v1/auth/public-key`   Retrieve the RSA public
key

`GET`                   `/api/v1/users/me`          Get the current user's
profile

`PUT`                   `/api/v1/users/me`          Update permitted
profile fields
---

Self-registration creates student accounts. Instructor and administrator
access must follow the project's controlled account-management process.

## 9\. Database Design

MySQL stores structured application data. Each microservice is intended
to own its schema and access its data through its own persistence layer.

\---

Schema                              Main data

\---

`ls\_auth`                           Authentication credentials and
refresh tokens

`ls\_users`                          User profiles and preferences

`ls\_courses`                        Courses, categories, and approval
records

`ls\_content`                        Sections, lessons, resources, and
lesson notes

`ls\_enrollments`                    Enrollments, completed lessons,
study sessions, and wishlist

`ls\_assessments`                    Assignments, submissions, quizzes,
and attempts

`ls\_certificates`                   Certificates and certificate audit
records

`ls\_notifications`                  Notifications, read status, and
announcements

## `ls\_feedback`                       Course feedback and testimonials

Flyway is used for versioned database migrations in the implemented
backend services.

## 10\. Kafka and Event-Driven Communication

Apache Kafka is included for asynchronous communication between
services. The implemented identity modules define user-related event
contracts and messaging workflows.

Topic                       Purpose

\---

`lms.user.registered`       Notify other services about a new user
`lms.user.updated`          Communicate permitted profile changes
`lms.user.status-changed`   Communicate account status changes
`lms.user.role-changed`     Communicate role changes

Example flow:

``` text
User registers
      |
      v
  Auth Service
      |
      v
Publish user-registered event
      |
      v
     Kafka
      |
      v
  User Service
      |
      v
Create user profile
```

Additional course, enrollment, assessment, certificate, and notification
event workflows can be added as their respective services are
implemented.

## 11\. Repository Structure

The following structure reflects the project folders shown in the
repository's File Explorer screenshots. Some internal files are omitted
for readability.

``` text
LearnSphere-LMS-Project-Work/
|
|-- frontend/
|   |-- public/
|   |-- src/
|   |-- node\_modules/          (generated locally)
|   |-- dist/                  (generated build output)
|   |-- .angular/              (Angular cache)
|   |-- angular.json
|   |-- package.json
|   |-- package-lock.json
|   |-- tsconfig.json
|   |-- README.md
|   `-- .gitignore
|
|-- backend/
|   |-- common-events/
|   |-- common-security/
|   |-- eureka-server/
|   |-- api-gateway/
|   |-- auth-service/
|   |-- user-service/
|   |-- course-service/
|   |-- content-service/
|   |-- enrollment-service/
|   |-- assessment-service/
|   |-- certificate-service/
|   |-- notification-service/
|   |-- feedback-service/
|   |-- .postman/
|   |-- postman/
|   `-- pom.xml
|
|-- infra/
|   |-- docker/
|   `-- scripts/
|
|-- docs/
|   |-- BACKEND\_IMPLEMENTATION\_PLAN.md
|   |-- BACKEND\_ARCHITECTURE.md
|   |-- automation/
|   `-- infrastructure/
|
|-- screenshots/
|
`-- README.md
```

Generated folders such as `node\_modules`, `dist`, and `.angular` are
local development/build artifacts and generally should not be committed
unless there is a specific project requirement.

## 12\. Infrastructure and Ports

Component                Port Purpose

\---

Angular frontend         4200 Web application
API Gateway              8080 Backend entry point
Auth Service             8081 Authentication
User Service             8082 User management
Eureka                   8761 Service discovery
MySQL                    3307 Database connection from host
Kafka                    9092 Event messaging
MinIO / Silo API         9000 Object storage API
MinIO / Silo Console     9001 Object storage console
Mailpit SMTP             1025 Development email
Mailpit Web UI           8025 Email testing interface

The Docker Compose configuration and `.env` file in `infra/docker/` are
the source of truth for the actual local container configuration.

## 13\. Prerequisites

Install the following before running the project:

* Java Development Kit (JDK) 21
* Apache Maven
* Node.js and npm
* Angular CLI compatible with the project
* Docker Desktop
* Git
* Postman (for API testing)

## 14\. Setup and Execution

Run commands from the relevant project directories. The instructions
below assume Windows PowerShell.

### Step 1: Open the project

``` powershell
cd "$HOME\\Downloads\\LearnSphere-LMS-Project-Work"
```

If the project is stored elsewhere, replace the path with its actual
location.

### Step 2: Configure Docker environment

``` powershell
cd infra/docker
```

Create or verify the local `.env` file using the project's environment
template. Set the required values without committing secrets to Git.

Start the infrastructure:

``` powershell
docker compose --env-file .env up -d
```

Check container status:

``` powershell
docker compose ps
```

### Step 3: Build the backend

Open a new terminal:

``` powershell
cd "$HOME\\Downloads\\LearnSphere-LMS-Project-Work\\backend"
```

Build the Maven project:

``` powershell
mvn clean install
```

### Step 4: Start backend services

Start the implemented services in separate terminals, beginning with
Eureka.

``` powershell
cd "$HOME\\Downloads\\LearnSphere-LMS-Project-Work\\backend"
mvn -pl eureka-server spring-boot:run
```

In separate terminals:

``` powershell
mvn -pl auth-service spring-boot:run
```

``` powershell
mvn -pl user-service spring-boot:run
```

``` powershell
mvn -pl api-gateway spring-boot:run
```

The backend services may require environment variables for MySQL
credentials and JWT keys. Follow the configuration in the relevant
service's `application.yml` and profile-specific files. Do not put
private keys or passwords in source control.

### Step 5: Start the Angular frontend

Open another terminal:

``` powershell
cd "$HOME\\Downloads\\LearnSphere-LMS-Project-Work\\frontend"
```

Install dependencies:

``` powershell
npm install
```

Start Angular:

``` powershell
ng serve
```

Open the application:

**http://localhost:4200**

> The frontend currently supports demo mode using mock data and browser
> local storage. A running Angular application does not by itself mean
> all screens are connected to live backend APIs. Verify the API
> integration configuration before treating a workflow as end-to-end.

## 15\. API Documentation and Testing

Swagger UI is available for the implemented services when they are
running:

* Auth Service: `http://localhost:8081/swagger-ui.html`
* User Service: `http://localhost:8082/swagger-ui.html`

The repository also contains Postman-related folders for API testing
assets.

### Suggested authentication test cases

1. Register a new student.
2. Attempt duplicate registration.
3. Log in with valid credentials.
4. Attempt login with invalid credentials.
5. Call the current-user endpoint without a token.
6. Call the current-user endpoint with a valid bearer token.
7. Verify role-based access to administrator endpoints.
8. Refresh the access token.
9. Log out.
10. Verify that a revoked refresh token cannot be reused.

### Useful verification commands

Backend tests:

``` powershell
mvn clean test
```

Backend build:

``` powershell
mvn clean install
```

Frontend development build:

``` powershell
cd frontend
ng build --configuration development
```

Record actual test results and build outcomes when updating this README.
Do not report a test as passed unless it has been executed successfully.

## 16\. Screenshots

The `screenshots/` directory contains the application's visual evidence.
The screenshot collection covers the following areas:

\---

Screenshot numbers                  Area

\---

01--05                              Student, instructor, and
administrator login and
registration

06--10                              Public website, course categories,
catalogue, About page, instructor
directory

11--20                              Student dashboard and student
features

21--31                              Instructor dashboard and instructor
features

32--34                              Eureka, Docker containers, and
Postman gateway verification

35--41                              MySQL schemas and table structures

42--45                              Postman gateway checks, collection
overview, and Swagger documentation
---

Screenshot filenames and extensions should match the actual files in
`screenshots/`. Keep the original evidence files unchanged.

## 17\. Future Enhancements

* Complete and test all remaining business microservices.
* Connect all frontend workflows to live backend APIs.
* Complete course and content management APIs.
* Complete enrollment and progress persistence.
* Complete assignment, quiz, and grading workflows.
* Implement certificate eligibility and issuance end to end.
* Complete Kafka-based event workflows.
* Integrate object storage for learning resources and submissions.
* Implement notification delivery and email workflows.
* Add automated end-to-end testing.
* Add centralized logging, monitoring, and deployment automation.

## 18\. Project Outcome

LearnSphere LMS brings the main activities of an online learning
environment into a single application. It combines role-based Angular
interfaces with a modular Spring Boot backend architecture and
supporting infrastructure.

The project demonstrates frontend development, REST API design,
microservices organization, authentication and authorization, database
design, service discovery, containerized infrastructure, and
event-driven system design.

\---

## Project Information

Field              Details

\---

Project            LearnSphere LMS
Category           Learning Management System
Application type   Full-stack web application
Frontend           Angular
Backend            Java and Spring Boot
Architecture       Microservices
Database           MySQL
Messaging          Apache Kafka
API Testing        Postman
Containerization   Docker
