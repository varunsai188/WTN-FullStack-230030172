# Student Management System

A full-stack student management application starter project. The project
contains an Angular frontend and a Spring Boot backend connected to a
MySQL database.

## Technologies Used

-   Angular 21
-   TypeScript
-   HTML and CSS
-   Java 17
-   Spring Boot
-   Spring Data JPA
-   MySQL
-   Maven

## Project Structure

``` text
student-app/
├── frontend/
│   └── src/
│       └── app/
│           ├── app.ts
│           ├── pages.ts
│           ├── routes.ts
│           └── student.service.ts
└── backend/
    ├── src/main/java/com/example/students/
    │   ├── Student.java
    │   ├── StudentController.java
    │   ├── StudentRepository.java
    │   └── StudentsApplication.java
    └── src/main/resources/
        ├── application.properties
        └── data.sql
```

## Frontend

The Angular frontend includes these pages:

-   **Home:** Landing page for the student management application.
-   **Students:** Displays student records and provides a search field.
-   **Student Details:** Displays information for an individual student.
-   **Add Student:** Provides a form to enter a new student.

Angular Router is used for page navigation. The `StudentService` uses
`HttpClient` to communicate with the backend API.

## Backend

The Spring Boot backend provides REST API functionality for student
records. It uses:

-   `Student` as the student data model.
-   `StudentRepository` for database access.
-   `StudentController` for API endpoints.
-   Spring Data JPA for database operations.

## Database

The application is configured to use a MySQL database named `studentdb`.
Database connection settings are in
`backend/src/main/resources/application.properties`.

The default configuration uses the MySQL username `root` and password
`root`. Change these values or provide the `DB_USER` and `DB_PASSWORD`
environment variables to match your local MySQL setup.

## Running the Application

### Requirements

-   Node.js and npm
-   Java 17 or later
-   Maven
-   MySQL 8

### 1. Start MySQL

Make sure the MySQL server is running.

### 2. Start the Backend

Open a terminal:

``` bash
cd backend
mvn spring-boot:run
```

The backend API is available at:

``` text
http://localhost:8080/api/students
```

### 3. Start the Frontend

Open another terminal:

``` bash
cd frontend
npm install
npm start
```

Open the application at:

``` text
http://localhost:4200
```

## Note

This README describes the starter project structure and the
functionality represented by the supplied source files. Run and verify
the frontend, backend, and database connection in your local environment
before treating the application as complete.
