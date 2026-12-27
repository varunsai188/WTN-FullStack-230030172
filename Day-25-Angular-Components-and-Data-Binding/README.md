# Day 25: Angular Components and Data Binding

## Overview

**Training:** Wipro Full Stack Development\
**Topic:** Angular Components and Data Binding\
**Framework:** Angular\
**Language:** TypeScript\
**Styling:** CSS\
**Package Manager:** npm\
**Development Server:** Angular CLI\
**Application URL:** http://localhost:4200

This project demonstrates Angular components and the four main
data-binding techniques: string interpolation, property binding, event
binding and two-way binding.

## Learning Objectives

-   Create a standalone Angular component.
-   Understand the structure of an Angular component.
-   Display component values using string interpolation.
-   Connect component properties to HTML element properties.
-   Handle user interactions using event binding.
-   Synchronize input fields and component properties using `ngModel`.
-   Build a student profile page with editable information.

## Exercises Completed

### Exercise 1: Create Student Component

Created a standalone `Student` component using Angular's `@Component`
decorator.

Student properties include: - Student name - Student ID - Department -
Course - College - Marks - Enrollment status

Main files: - `src/app/components/student/student.ts` -
`src/app/components/student/student.html` -
`src/app/components/student/student.css`

### Exercise 2: Implement String Interpolation

Used the `{{ }}` syntax to display component property values in the HTML
template, including the student's name, ID, department, course, college,
marks and enrollment status.

### Exercise 3: Implement Property Binding

Used `[property]` syntax to connect component properties to HTML element
properties. Examples include: - Binding a component property to an
input's `value`. - Binding a Boolean property to a button's `disabled`
state. - Binding a title property to a button's `title` attribute.

### Exercise 4: Implement Event Binding

Used `(event)` syntax to respond to user actions. Implemented: - A
button to display a student welcome message. - A click counter to track
button clicks. - A reset button to restore the initial message and
counter.

### Exercise 5: Implement Two-Way Binding Using `ngModel`

Imported `FormsModule` into the standalone Student component and used
`[(ngModel)]` to synchronize input fields with component properties.

Editable fields: - Student name - Department

Changes made in either input are reflected immediately in the displayed
values.

### Exercise 6: Create a Student Profile Page

Created a student profile interface displaying: - Student initials and
name - Course - Student ID - Department - College - Marks - Enrollment
status

Added editable fields for student name, department and course. Two-way
binding updates the displayed profile when these inputs change.

## Student Information Used

  Field               Value
  ------------------- ------------------------
  Student Name        Donthula Varun Sai
  Student ID          2300030172
  Department          Computer Science
  Course              Full Stack Development
  College / Program   Wipro Training Program
  Marks               92
  Enrollment Status   Enrolled

## Project Structure

``` text
Day-25-Angular-Components-and-Data-Binding/
│
├── screenshots/
│   ├── 01-student-component-created.png
│   ├── 02-student-component-output.png
│   ├── 03-angular-property-binding.png
│   ├── 04-angular-event-binding.png
│   ├── 05-angular-two-way-binding.png
│   └── 06-angular-student-profile.png
│
├── student-angular-app/
│   ├── public/
│   ├── src/
│   │   ├── app/
│   │   │   ├── components/
│   │   │   │   └── student/
│   │   │   │       ├── student.ts
│   │   │   │       ├── student.html
│   │   │   │       ├── student.css
│   │   │   │       └── student.spec.ts
│   │   │   ├── app.ts
│   │   │   ├── app.html
│   │   │   ├── app.css
│   │   │   ├── app.config.ts
│   │   │   └── app.routes.ts
│   │   ├── index.html
│   │   ├── main.ts
│   │   └── styles.css
│   ├── angular.json
│   ├── package.json
│   ├── package-lock.json
│   └── tsconfig.json
│
└── README.md
```

*This is the main project structure. Angular CLI may generate additional
configuration and test files.*

## Technologies Used

-   **Angular:** Component-based frontend framework.
-   **TypeScript:** Language used for component logic.
-   **HTML:** Component templates and page structure.
-   **CSS:** Styling and responsive layout.
-   **Angular FormsModule:** Enables template-driven form features such
    as `ngModel`.
-   **Angular CLI:** Creates, serves and builds the application.
-   **Node.js and npm:** Runtime and package management.

## Installation and Setup

### Prerequisites

Install Node.js and npm. Install Angular CLI globally:

``` bash
npm install -g @angular/cli
```

Check versions:

``` bash
node -v
npm -v
ng version
```

### Create the Angular project

``` bash
ng new student-angular-app
```

Choose CSS as the stylesheet format. Server-side rendering is not
required for this exercise.

Move into the project:

``` bash
cd student-angular-app
```

### Generate the Student component

``` bash
ng generate component components/student
```

### Install dependencies

``` bash
npm install
```

### Run the application

``` bash
ng serve -o
```

If PowerShell blocks the `ng` script, use:

``` powershell
ng.cmd serve -o
```

Open `http://localhost:4200` in the browser.

## Important Angular Data-Binding Syntax

  -----------------------------------------------------------------------
  Binding                 Syntax                  Purpose
  ----------------------- ----------------------- -----------------------
  String interpolation    `{{ value }}`           Displays component data
                                                  in a template

  Property binding        `[property]="value"`    Sets an HTML element
                                                  property

  Event binding           `(event)="handler()"`   Runs component code in
                                                  response to an event

  Two-way binding         `[(ngModel)]="value"`   Synchronizes an input
                                                  and component property
  -----------------------------------------------------------------------

### Two-way binding example

``` html
<input type="text" [(ngModel)]="studentName">
<p>Student Name: {{ studentName }}</p>
```

The standalone component must import `FormsModule`:

``` typescript
import { FormsModule } from '@angular/forms';

@Component({
  standalone: true,
  imports: [FormsModule]
})
```

## Screenshots

The `screenshots` folder contains the evidence captured during the
exercises:

1.  `01-student-component-created.png` - Student component creation.
2.  `02-student-component-output.png` - Student component browser
    output.
3.  `03-angular-property-binding.png` - Property binding demonstration.
4.  `04-angular-event-binding.png` - Event binding and click counter.
5.  `05-angular-two-way-binding.png` - Two-way binding demonstration.
6.  `06-angular-student-profile.png` - Completed Student Profile page.

These screenshots are supporting evidence. The exercise sheet does not
explicitly specify that screenshots must be submitted.

## Learning Outcomes

After completing Day 25, I gained practical experience with: - Creating
standalone Angular components. - Understanding component TypeScript,
HTML and CSS files. - Displaying dynamic values through string
interpolation. - Connecting component properties to HTML elements. -
Handling click events and updating component state. - Using
`FormsModule` and `ngModel` for two-way data binding. - Building a
student profile interface with editable information. - Running and
testing an Angular application using Angular CLI.

## Conclusion

Day 25 strengthened my understanding of Angular components and the four
main data-binding techniques: string interpolation, property binding,
event binding and two-way binding. I applied these concepts by building
a Student component and a Student Profile page with editable student
information.

**Status: All 6 exercises completed and tested in the browser.**
