# Day 26: Angular Directives and Pipes

## Overview

This practical demonstrates Angular's structural control flow,
traditional structural directives, attribute directives, built-in pipes,
and a student list with department filtering.

The exercises are integrated into a single Student Management System
website. A sidebar navigation layout lets users open each section within
the same application.

## Project Information

  Item                 Details
  -------------------- ------------------------------
  Day                  26
  Topic                Angular Directives and Pipes
  Application          Student Management System
  Frontend Framework   Angular
  Language             TypeScript
  Markup               HTML
  Styling              CSS
  Development Server   Angular CLI
  Local URL            `http://localhost:4200`

## Learning Objectives

-   Understand Angular's modern built-in control flow syntax.
-   Use traditional structural directives.
-   Apply dynamic CSS classes with `ngClass`.
-   Apply inline styles dynamically with `ngStyle`.
-   Format text, dates, currency, and decimal values using Angular
    pipes.
-   Display student records and filter them by department.
-   Combine multiple Angular exercises in one navigable application.

## Exercises Completed

### Exercise 1: Structural Control Flow

Implemented Angular's built-in control flow syntax:

-   `@if` to conditionally display the student's enrollment status.
-   `@for` to display a collection of student records.
-   `@switch` to display content based on the student's status.

**Expected result:** The page displays the enrollment message, student
records, and status-based content.

### Exercise 2: Traditional Structural Directives

Practised the traditional Angular structural directives:

-   `*ngIf`
-   `*ngFor`
-   `*ngSwitch`

**Expected result:** The application conditionally displays content,
repeats student information, and selects content based on a matching
condition.

### Exercise 3: Attribute Directives

Implemented:

-   `ngClass` to apply CSS classes according to the student's active or
    inactive status.
-   `ngStyle` to change text styling dynamically.

Interactive buttons allow the displayed status and text style to be
changed.

**Expected result:** The student status changes visually, and the text
styling updates when the user selects the corresponding button.

### Exercise 4: Angular Built-in Pipes

Implemented the following built-in pipes:

  -----------------------------------------------------------------------
  Pipe                                Purpose
  ----------------------------------- -----------------------------------
  `UpperCasePipe`                     Converts a name to uppercase.

  `LowerCasePipe`                     Converts a department name to
                                      lowercase.

  `DatePipe`                          Displays a date in different
                                      formats.

  `CurrencyPipe`                      Formats course fees as currency
                                      values.

  `DecimalPipe`                       Formats marks and attendance values
                                      to a chosen decimal precision.
  -----------------------------------------------------------------------

**Expected result:** The page displays original and formatted values for
the student name, department, date, course fees, marks, and attendance.

### Exercise 5: Student List with Department Filtering

Created a student list containing five student records and implemented
department filtering.

The page includes:

-   A department selection control.
-   Student cards displaying student name, student ID, department, and
    marks.
-   A total-student count.
-   Filtering based on the selected department.

**Student records used:**

  Student Name           Student ID Department                 Marks
  -------------------- ------------ ------------------------ -------
  Donthula Varun Sai              1 Computer Science              92
  Rahul Kumar                     2 Information Technology        85
  Priya Sharma                    3 Computer Science              89
  Arjun Reddy                     4 Electronics                   78
  Sneha Patel                     5 Information Technology        95

## Application Features

The completed exercises are presented in one Student Management System
interface with:

-   A sidebar navigation menu.
-   Dashboard overview with student and department statistics.
-   Student list with department filtering.
-   Structural directives section.
-   Attribute directives section.
-   Angular built-in pipes section.
-   Consistent styling across the application.
-   Single-page navigation between sections.

## Project Structure

The main Angular project follows the standard Angular CLI structure.
Relevant application files are organized under `src/app`.

``` text
Day-26-Angular-Directives-and-Pipes/
│
├── student-angular-app/
│   ├── src/
│   │   └── app/
│   │       ├── components/
│   │       │   ├── attribute-directive/
│   │       │   ├── directive-demo/
│   │       │   ├── pipe-demo/
│   │       │   └── student/
│   │       ├── app.ts
│   │       ├── app.html
│   │       ├── app.css
│   │       └── app.config.ts
│   ├── angular.json
│   ├── package.json
│   └── ...
│
├── screenshots/
│   ├── 01-modern-control-flow.png
│   ├── 02-angular-structural-control-flow.png
│   ├── 03-angular-attribute-directives.png
│   ├── 04-angular-built-in-pipes.png
│   ├── 05-student-management-dashboard.png
│   ├── 06-student-management-student-list.png
│   ├── 07-student-management-structural-directives.png
│   ├── 08-student-management-attribute-directives.png
│   └── 09-student-management-angular-pipes.png
│
└── README.md
```

> The folder and component names above describe the project
> organization. Keep the actual generated filenames in your local
> project if they differ.

## Screenshots

The `screenshots/` folder contains nine screenshots captured while
completing and verifying the exercises.

  ---------------------------------------------------------------------------------------
  Screenshot                                          Description
  --------------------------------------------------- -----------------------------------
  `01-modern-control-flow.png`                        Modern Angular control flow output.

  `02-angular-structural-control-flow.png`            Structural control flow section.

  `03-angular-attribute-directives.png`               Attribute directives output.

  `04-angular-built-in-pipes.png`                     Built-in pipes output.

  `05-student-management-dashboard.png`               Student Management System
                                                      dashboard.

  `06-student-management-student-list.png`            Student list and department filter.

  `07-student-management-structural-directives.png`   Structural directives page in the
                                                      application.

  `08-student-management-attribute-directives.png`    Attribute directives page in the
                                                      application.

  `09-student-management-angular-pipes.png`           Angular pipes page in the
                                                      application.
  ---------------------------------------------------------------------------------------

## How to Run the Application

### Prerequisites

-   Node.js and npm installed.
-   Angular CLI installed.
-   Visual Studio Code or another code editor.

### Install dependencies

Open a terminal in the Angular project folder:

``` bash
cd student-angular-app
npm install
```

### Start the development server

``` bash
ng serve
```

Open the application in a browser:

``` text
http://localhost:4200
```

If the Angular CLI is not available globally, run:

``` bash
npx ng serve
```

## Verification Checklist

-   [x] Exercise 1: `@if`, `@for`, and `@switch`
-   [x] Exercise 2: `*ngIf`, `*ngFor`, and `*ngSwitch`
-   [x] Exercise 3: `ngClass` and `ngStyle`
-   [x] Exercise 4: UpperCasePipe, LowerCasePipe, DatePipe,
    CurrencyPipe, and DecimalPipe
-   [x] Exercise 5: Student list with department filtering
-   [x] Combined Student Management System interface
-   [x] Screenshots captured

## Key Learnings

By completing this practical, I gained experience with:

1.  Rendering content conditionally and iterating over collections in
    Angular.
2.  Understanding both modern control flow and traditional structural
    directives.
3.  Dynamically applying CSS classes and inline styles.
4.  Formatting values using Angular's built-in pipes.
5.  Filtering student records based on department selection.
6.  Combining multiple Angular features into a single-page application.

## Conclusion

Day 26 successfully demonstrates Angular Directives and Pipes through
five completed exercises. The exercises are integrated into a single
Student Management System interface, and screenshots are included as
practical evidence.
