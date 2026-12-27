# Day 27: Angular Nested Components and Component Communication

## Project Overview

This project demonstrates how Angular standalone components communicate
with one another and how reusable components can be used to build a
student management interface.

The application is presented as **StudentHub**, a professional student
management portal. It includes a dashboard, parent-child component
communication, a reusable student profile card, and a directory
displaying multiple student profiles.

## Objectives

-   Create parent and child components.
-   Pass student information from a parent component to a child
    component using `@Input()`.
-   Send an event from a child component to its parent using `@Output()`
    and `EventEmitter`.
-   Build a reusable `StudentCard` component.
-   Display multiple student profiles by reusing the same component.
-   Organize Angular components into a structured application.

## Technologies Used

-   Angular
-   TypeScript
-   HTML
-   CSS
-   Angular standalone components
-   `@Input()`
-   `@Output()`
-   `EventEmitter`
-   Angular control flow (`@for`)
-   Angular built-in pipes

## Project Structure

``` text
Day-27-Nested-Components-and-Component-Communication/
└── student-angular-app/
    └── src/
        └── app/
            ├── app.ts
            ├── app.html
            ├── app.css
            └── components/
                ├── parent/
                │   ├── parent.ts
                │   ├── parent.html
                │   └── parent.css
                ├── child/
                │   ├── child.ts
                │   ├── child.html
                │   └── child.css
                └── student-card/
                    ├── student-card.ts
                    ├── student-card.html
                    └── student-card.css
```

*The structure above highlights the main files used for this day's
exercises. Other generated Angular files and supporting components may
also exist in the project.*

## Exercises Completed

### Exercise 1: Parent and Child Components

Created separate Parent and Child standalone components.

-   The Parent component acts as the container.
-   The Child component is rendered inside the Parent component.
-   The application displays the parent-child component hierarchy.
-   Student information is maintained by the Parent component.

### Exercise 2: Passing Data from Parent to Child Using `@Input()`

Implemented Angular `@Input()` properties in the Child component.

The Parent component passes the following student details:

-   Student name
-   Student ID
-   Department
-   Course
-   Email address

The Child component receives and displays the values supplied by its
parent.

### Exercise 3: Child-to-Parent Communication Using `@Output()`

Implemented child-to-parent event communication using `@Output()` and
`EventEmitter`.

-   The Child component emits a confirmation message when the user
    selects the action button.
-   The Parent component listens for the emitted event.
-   The Parent component displays a confirmation panel after receiving
    the message.

This demonstrates communication from a nested child component back to
its parent.

### Exercise 4: Reusable StudentCard Component

Created a reusable StudentCard component to display a student's profile.

The card displays:

-   Student name
-   Student ID
-   Department
-   Course
-   Email address
-   Marks
-   Student status

The Parent component supplies the student object to the reusable card
through an input property.

### Exercise 5: Display Multiple Student Cards

Used the same StudentCard component to display five student profiles.

The Student Management Directory includes:

  -------------------------------------------------------------------------
  Student Name  Student ID    Department    Course                    Marks
  ------------- ------------- ------------- ------------- -----------------
  Donthula      2300030172    Computer      Full Stack                   92
  Varun Sai                   Science       Development   

  Rahul Kumar   2300030173    Computer      Java                         85
                              Science       Programming   

  Priya Sharma  2300030174    Information   React JS                     89
                              Technology                  

  Arjun Reddy   2300030175    Software      Full Stack                   78
                              Engineering   Development   

  Sneha Patel   2300030176    Data Science  Python                       95
                                            Programming   
  -------------------------------------------------------------------------

The directory also displays summary information:

-   Total students: 5
-   Active students: 5
-   Average marks: 87.8%

The five profiles are rendered by iterating over the student array and
passing each student object to the reusable StudentCard component.

## How to Run the Project

### 1. Open the project folder

``` bash
cd Day-27-Nested-Components-and-Component-Communication/student-angular-app
```

### 2. Install dependencies

``` bash
npm install
```

### 3. Start the Angular development server

``` bash
ng serve
```

If Angular CLI is not available globally, use:

``` bash
npx ng serve
```

### 4. Open the application

Visit:

``` text
http://localhost:4200
```

The Parent and Child page is available at:

``` text
http://localhost:4200/parent-child
```

## Screenshot Evidence

The following screenshots are suggested evidence for the completed
exercises. Screenshots are optional unless separately required by the
lab instructions.

  -------------------------------------------------------------------------
  Screenshot                            Description
  ------------------------------------- -----------------------------------
  `01-parent-child-components.png`      Parent and Child components
                                        displayed together

  `02-parent-child-dashboard.png`       StudentHub dashboard

  `03-parent-child-communication.png`   Parent-child communication and
                                        confirmation

  `04-reusable-student-card.png`        Reusable StudentCard component

  `05-multiple-student-cards.png`       Student directory containing all
                                        five profiles
  -------------------------------------------------------------------------

Store the screenshots in the day's `screenshots` folder.

## Key Learning Outcomes

After completing this exercise, the following Angular concepts were
practised:

1.  Creating and using standalone components.
2.  Nesting a child component inside a parent component.
3.  Passing data from parent to child using `@Input()`.
4.  Sending events from child to parent using `@Output()` and
    `EventEmitter`.
5.  Building reusable UI components.
6.  Rendering a collection of data with Angular control flow.
7.  Separating application logic, templates, and styles.
8.  Building a structured, professional student management interface.

## Completion Status

**Day 27 exercises: Completed**

The application demonstrates parent-child component communication,
reusable component design, and the display of multiple student profiles
in a single Angular application.
