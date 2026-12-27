# Day 29: Angular Services and Dependency Injection

## Project Overview

This project demonstrates how to create and use Angular services, move
shared student data out of a component, inject a service into a
component, and manage student records through reusable service methods.

The application is a Student Management System built with Angular.
Student records are stored and managed by `StudentService`, while
`StudentComponent` uses the service to display and manage the records.

## Learning Objectives

-   Create an Angular service.
-   Move student data from a component into a service.
-   Inject a service into a standalone Angular component.
-   Implement methods to retrieve, add, update, and delete student
    records.
-   Understand dependency injection and reusable application
    architecture.

## Technologies Used

-   Angular
-   TypeScript
-   HTML
-   CSS
-   Angular CLI
-   Node.js and npm

## Project Structure

``` text
Day-29-Angular-Services-and-Dependency-Injection/
└── student-angular-app/
    ├── src/
    │   └── app/
    │       ├── services/
    │       │   └── student.ts
    │       ├── student/
    │       │   ├── student.ts
    │       │   ├── student.html
    │       │   └── student.css
    │       ├── app.ts
    │       ├── app.html
    │       └── app.css
    ├── screenshots/
    ├── angular.json
    ├── package.json
    └── README.md
```

*The exact component folder names may differ slightly depending on how
the Angular CLI generated the project.*

## Exercises Completed

### Exercise 1: Create StudentService

Created `StudentService` in `src/app/services/student.ts`.

The service uses `@Injectable({ providedIn: 'root' })`, allowing Angular
to provide it throughout the application. A `Student` interface defines
the record structure: ID, name, department, course, and marks. The
service contains five sample student records.

### Exercise 2: Move Student Data into StudentService

Moved student records out of the component and into `StudentService`.
This separates data management from the user interface and makes the
service reusable.

### Exercise 3: Inject StudentService into StudentComponent

Injected the service into the standalone `StudentComponent` using
Angular's `inject()` function:

``` typescript
private studentService = inject(StudentService);
```

The component loads student records during `ngOnInit()` by calling
`getStudents()`.

### Exercise 4: Implement Service Methods

Implemented these methods in `StudentService`:

  -----------------------------------------------------------------------
  Method                              Purpose
  ----------------------------------- -----------------------------------
  `getStudents()`                     Returns all student records.

  `getStudentById(id)`                Finds a student using the student
                                      ID.

  `addStudent(student)`               Adds a new student record.

  `updateStudent(updatedStudent)`     Updates an existing student record.

  `deleteStudent(id)`                 Removes a student using the student
                                      ID.
  -----------------------------------------------------------------------

The component uses the service to retrieve records and delete students.
The displayed list is refreshed after deletion.

### Exercise 5: Understand Dependency Injection

Used Angular dependency injection to provide `StudentService` to
`StudentComponent`. Instead of creating a service instance manually,
Angular provides the service. This supports separation of concerns and
makes the application easier to maintain.

## Sample Student Records

  -------------------------------------------------------------------------
  Student ID    Student Name  Department    Course                    Marks
  ------------- ------------- ------------- ------------- -----------------
  2300030172    Donthula      Computer      Full Stack                   92
                Varun Sai     Science       Development   

  2300030173    Rahul Kumar   Computer      Java                         85
                              Science       Programming   

  2300030174    Priya Sharma  Information   React JS                     89
                              Technology                  

  2300030175    Arjun Reddy   Software      Full Stack                   78
                              Engineering   Development   

  2300030176    Sneha Patel   Data Science  Python                       95
                                            Programming   
  -------------------------------------------------------------------------

## Application Features

-   Displays the total number of registered students.
-   Displays student profiles with ID, department, course, and marks.
-   Retrieves student records through `StudentService`.
-   Deletes a student record through the service.
-   Refreshes the displayed list after deletion.
-   Uses Angular dependency injection to share service functionality.

## Run the Application

Open a terminal in the Angular project directory:

``` bash
cd Day-29-Angular-Services-and-Dependency-Injection/student-angular-app
```

Install dependencies if required:

``` bash
npm.cmd install
```

Start the development server:

``` bash
npx.cmd ng serve
```

Open the local URL shown in the terminal, usually
`http://localhost:4200`.

## Screenshots

The `screenshots` folder contains visual evidence of the completed
Student Management System:

-   `01-day29-student-management-system.png`
-   `02-day29-student-management-system.png`

## Result

All five Day 29 exercises, Angular Services and Dependency Injection,
have been completed. Student data is managed by a reusable Angular
service, and the component accesses that service through dependency
injection.

## Key Takeaways

-   Services share data and functionality across components.
-   Dependency injection lets Angular provide required dependencies.
-   Separating data logic from UI components improves maintainability.
-   Service methods provide a central place to manage student records.
