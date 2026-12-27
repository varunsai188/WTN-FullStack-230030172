# Day 32: Angular Material and Evaluation

## Project: Student Management Dashboard

This project is a Student Management Dashboard built with Angular and
Angular Material. It provides a dashboard overview and a student
management interface with search, sorting, pagination, and student
record operations.

## Technologies Used

-   Angular 20
-   Angular Material
-   Angular CDK
-   TypeScript
-   HTML and SCSS
-   JSON Server for the local REST API
-   RxJS and Angular HttpClient

## Project Features

### Dashboard

-   Displays the total number of students.
-   Calculates average marks.
-   Shows passed and failed student counts.
-   Displays the number of students in each course.

### Student Management

-   Displays student records in a table.
-   Searches students by name, email, or course.
-   Supports column sorting.
-   Supports pagination.
-   Provides an Add Student dialog.
-   Supports editing student details.
-   Supports deleting student records with confirmation.
-   Includes form validation and user feedback.

## Angular Material Components

The application uses Angular Material components and features including:

-   Toolbar
-   Sidenav
-   Table
-   Paginator
-   Sort
-   Form Field
-   Input
-   Button
-   Dialog

## Project Structure

``` text
student-dashboard/
├── src/
│   ├── app/
│   │   ├── app.component.html
│   │   ├── app.component.scss
│   │   ├── app.component.ts
│   │   ├── dialogs.ts
│   │   └── student.service.ts
│   ├── index.html
│   ├── main.ts
│   └── styles.scss
├── db.json
├── angular.json
├── package.json
└── tsconfig.json
```

## REST API

JSON Server is used as a local REST API for student records.

API endpoint:

``` text
http://localhost:3000/students
```

The `StudentService` uses Angular `HttpClient` to perform:

-   GET: Retrieve all students.
-   POST: Add a student.
-   PUT: Update a student.
-   DELETE: Delete a student.

Student records are stored in `db.json`.

## Installation and Execution

### Requirements

-   Node.js 20.19+ or 22.12+
-   npm

### Install dependencies

``` bash
npm install
```

### Start the REST API

Open a terminal in the project folder and run:

``` bash
npm run api
```

The API runs at:

``` text
http://localhost:3000
```

### Start the Angular application

Open a second terminal in the project folder and run:

``` bash
npm start
```

Open the application at:

``` text
http://localhost:4200
```

Keep both terminals running while using the application.

## Build

To create a production build, run:

``` bash
npm run build
```

## Learning Outcomes

-   Configuring Angular Material in an Angular application.
-   Using Material UI components.
-   Building a dashboard with summary statistics.
-   Displaying data with Material tables, sorting, and pagination.
-   Implementing search and form dialogs.
-   Using Angular services and HttpClient.
-   Performing CRUD operations through a REST API.
-   Organizing an Angular application into reusable components and
    services.
