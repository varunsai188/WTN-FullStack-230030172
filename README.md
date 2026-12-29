# WTN Full Stack Practice

A consolidated repository containing **32 days of full-stack development practice** and the **LearnSphere LMS capstone project**.

## Repository Overview

This repository brings together hands-on exercises completed across backend development, microservices, frontend development, API integration, and a complete full-stack capstone.

```text
WTN-FullStack-Practice/
├── Lab-Practice-Exercises/
│   ├── Day-01-Spring-REST-API/
│   ├── Day-02-Spring-Data-JPA/
│   ├── ...
│   └── Day-32-Angular-Material-and-Evaluation/
└── Capstone-Project/
    ├── backend/
    ├── frontend/
    ├── docs/
    ├── infra/
    ├── screenshots/
    └── README.md
```

---

## 1. Lab Practice Exercises

The `Lab-Practice-Exercises` directory contains all 32 day-wise folders. Each day folder preserves its own exercise files, source code, README, and available screenshots.

### Backend Development and Microservices

| Day | Exercise | Overview |
|---|---|---|
| 01 | Spring REST API | Build REST endpoints and perform CRUD operations. |
| 02 | Spring Data JPA | Connect Spring Boot with MySQL and implement repository-based persistence. |
| 03 | JPA Advanced | Work with pagination, sorting, JPQL, and entity relationships. |
| 04 | Exception Handling | Implement custom exceptions and centralized API exception handling. |
| 05 | Spring Testing and Mocking | Write unit and controller tests using testing and mocking tools. |
| 06 | API Documentation with OpenAPI | Document and explore REST APIs using OpenAPI/Swagger. |
| 07 | Introduction to Microservices | Understand microservice architecture and service separation. |
| 08 | Convert Monolith into Microservices | Decompose a monolithic application into independent services. |
| 09 | Netflix OSS and Spring Cloud | Explore service discovery and Spring Cloud ecosystem components. |
| 10 | Spring Cloud Gateway | Route client requests through an API Gateway. |
| 11 | Circuit Breaker with Resilience4J | Apply resilience patterns and handle service failures. |
| 12 | Apache Kafka | Introduce event-driven communication using Kafka. |
| 13 | GenAI and Backend Evaluation | Apply GenAI-assisted work and evaluate backend concepts and implementation. |

### React Development

| Day | Exercise | Overview |
|---|---|---|
| 14 | React Setup | Set up a React application and development environment. |
| 15 | React Components and JSX | Build reusable components using JSX. |
| 16 | React Props and State | Pass data through props and manage component state. |
| 17 | React Events, Refs and Lifecycle | Handle events and work with refs and lifecycle-related behavior. |
| 18 | React Forms | Build forms and implement form handling and validation. |
| 19 | Higher-Order Components and Render Props | Explore component reuse patterns using HOCs and render props. |
| 20 | Context API and React Router | Share application state and implement client-side routing. |
| 21 | Routing, Transitions and Node.js | Work with nested routing, navigation, and introductory Node.js server concepts. |
| 22 | ReactJS Evaluation and Backend Integration | Evaluate React implementation and integrate the frontend with backend APIs. |

### TypeScript and Angular Development

| Day | Exercise | Overview |
|---|---|---|
| 23 | TypeScript Fundamentals | Learn TypeScript language fundamentals and type-safe programming. |
| 24 | Angular Overview and Angular CLI | Understand Angular and create projects using Angular CLI. |
| 25 | Angular Components and Data Binding | Build Angular components and use data-binding techniques. |
| 26 | Angular Directives and Pipes | Use structural and attribute directives and transform displayed data with pipes. |
| 27 | Nested Components and Component Communication | Organize nested components and pass data/events between components. |
| 28 | Angular Lifecycle Methods | Understand and implement Angular component lifecycle hooks. |
| 29 | Angular Services and Dependency Injection | Create reusable services and use Angular dependency injection. |
| 30 | Angular Routing and REST API Integration | Configure application routes and connect Angular to REST APIs. |
| 31 | Angular Forms | Build and validate Angular forms. |
| 32 | Angular Material and Evaluation | Use Angular Material UI components and complete the Angular evaluation. |

---

## 2. Capstone Project: LearnSphere LMS

**LearnSphere LMS (Learning Management System)** is a web-based platform that brings students, instructors, and administrators together in one application.

It supports the learning lifecycle, from user registration and course enrollment to lessons, assignments, quizzes, progress tracking, certificates, and feedback.

### Problem Statement

Learning activities are often distributed across separate systems for course registration, learning materials, assignments, assessments, and progress tracking. LearnSphere LMS provides a centralized platform for managing these activities through role-based interfaces and a modular backend.

### User Roles

**Student**
- Browse and search courses.
- Enroll in courses and access learning materials.
- Complete lessons, assignments, and quizzes.
- View marks, results, and learning progress.
- Access eligible certificates.
- Manage wishlist, notifications, and profile settings.
- Submit course ratings and feedback.

**Instructor**
- Create, edit, and manage courses.
- Organize course sections, lessons, and resources.
- Submit courses for administrator review.
- Create assignments and quizzes.
- Review submissions, grade work, and publish marks.
- Monitor student progress and course feedback.

**Administrator**
- Manage student and instructor accounts, roles, and account status.
- Verify instructors.
- Review, approve, or reject courses.
- Manage categories and enrollments.
- Oversee certificates and feedback.
- Publish announcements.
- View reports and platform analytics.

### Main Functional Modules

- Authentication and role-based access
- User and profile management
- Course creation, review, and management
- Course enrollment
- Learning content and resources
- Assignments and submissions
- Quizzes and assessments
- Marks and progress tracking
- Certificate management
- Notifications and announcements
- Course feedback and ratings
- Administrative reports

### Technology Stack

| Area | Technology |
|---|---|
| Frontend | Angular, TypeScript, HTML, CSS |
| Backend | Java 21, Spring Boot 3.4.5 |
| Microservices | Spring Cloud 2024.0.1 |
| API Gateway | Spring Cloud Gateway |
| Service Discovery | Netflix Eureka |
| Security | Spring Security, JWT (RS256), BCrypt |
| Database | MySQL 8.4 |
| Database Migrations | Flyway |
| Event Messaging | Apache Kafka |
| Resilience | Resilience4J |
| Object Storage | MinIO / Silo |
| Build Tool | Maven |
| API Documentation | SpringDoc / Swagger UI |
| API Testing | Postman |
| Containers | Docker and Docker Compose |
| Version Control | Git and GitHub |

### Backend Services

The backend is organized into independently structured services:

- API Gateway
- Eureka Server
- Auth Service
- User Service
- Course Service
- Enrollment Service
- Content Service
- Assessment Service
- Certificate Service
- Notification Service
- Feedback Service
- Common Events
- Common Security

### Architecture Summary

The Angular frontend communicates with backend services through the Spring Cloud API Gateway. Netflix Eureka supports service discovery. Spring Boot microservices manage their respective business capabilities and persistent data in MySQL. Apache Kafka supports asynchronous event-driven workflows. Docker Compose is used to manage supporting infrastructure and application containers.

### Project Structure

```text
Capstone-Project/
├── backend/
│   ├── api-gateway/
│   ├── eureka-server/
│   ├── auth-service/
│   ├── user-service/
│   ├── course-service/
│   ├── enrollment-service/
│   ├── content-service/
│   ├── assessment-service/
│   ├── certificate-service/
│   ├── notification-service/
│   ├── feedback-service/
│   ├── common-events/
│   ├── common-security/
│   └── postman/
├── frontend/
├── docs/
├── infra/
├── screenshots/
├── Application-Components-and-Integration-Design.docx
├── Project-Selection.docx
├── System-Architecture.docx
├── README.md
└── .gitignore
```

For capstone-specific setup instructions, implementation details, and project documentation, see [`Capstone-Project/README.md`](Capstone-Project/README.md).

---

## 3. Repository Structure and Usage

- `Lab-Practice-Exercises/`: day-wise learning exercises from Day 01 to Day 32.
- `Capstone-Project/`: the integrated LearnSphere LMS application, its documentation, infrastructure, and screenshots.

Each lab exercise is maintained in its own folder. Refer to the README inside an individual day folder for its specific instructions and implementation details.

## 4. Repository

**GitHub:** [WTN-FullStack-Practice](https://github.com/varunsai188/WTN-FullStack-Practice)

**Primary branch:** `main`

---

## 5. Learning Outcome

This repository demonstrates hands-on practice across:

- Java and Spring Boot backend development
- REST API design, persistence, and testing
- Microservices architecture and service communication
- API Gateway, service discovery, resilience, and Kafka
- React, TypeScript, and Angular frontend development
- Frontend routing, forms, component communication, and API integration
- Full-stack application architecture and integration
- Git, GitHub, Docker, API documentation, and testing workflows

The 32 practice days build the foundation, while LearnSphere LMS brings the major backend and frontend concepts together in a full-stack capstone project.
