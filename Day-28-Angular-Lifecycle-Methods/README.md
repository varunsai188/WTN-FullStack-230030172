# Day 28: Angular Lifecycle Methods

## Project Overview

This project demonstrates Angular component lifecycle hooks through a
Student Management System. It covers component initialization,
input-property changes, change detection, content and view lifecycle
events, and component cleanup.

The application uses Angular standalone components and displays student
information in a dashboard-style interface.

## Technologies Used

-   Angular
-   TypeScript
-   HTML
-   CSS
-   Angular standalone components
-   Angular lifecycle interfaces and hooks

## Project Structure

``` text
Day-28-Angular-Lifecycle-Methods/
├── screenshots/
│   ├── 01-angular-lifecycle-methods.png
│   ├── 02-ngOnInit-student-records.png
│   ├── 03-ngOnChanges-student-tracker.png
│   ├── 04-ngOnDestroy-component-destroyed.png
│   └── 05-angular-lifecycle-console-logs.png
└── student-angular-app/
    └── src/
        └── app/
            ├── components/
            │   ├── lifecycle-demo/
            │   │   ├── lifecycle-demo.ts
            │   │   ├── lifecycle-demo.html
            │   │   └── lifecycle-demo.css
            │   └── student-change-tracker/
            │       ├── student-change-tracker.ts
            │       ├── student-change-tracker.html
            │       └── student-change-tracker.css
            ├── app.ts
            ├── app.html
            ├── app.css
            └── app.routes.ts
```

## Exercises Completed

### Exercise 1: Understand Angular Component Lifecycle Hooks

Created a lifecycle demonstration page explaining the purpose of Angular
lifecycle hooks:

1.  `ngOnChanges()`
2.  `ngOnInit()`
3.  `ngDoCheck()`
4.  `ngAfterContentInit()`
5.  `ngAfterContentChecked()`
6.  `ngAfterViewInit()`
7.  `ngAfterViewChecked()`
8.  `ngOnDestroy()`

A lifecycle execution monitor displays recent lifecycle events.

### Exercise 2: Use `ngOnInit()` to Load Student Records

Implemented `OnInit` in the `LifecycleDemo` component.

-   Student records are initialized in `ngOnInit()`.
-   Five student profiles are displayed.
-   Student statistics show the total number of students and average
    marks.
-   Each student card displays the student ID, department, course,
    marks, and academic performance.
-   Console messages confirm that records have loaded.

### Exercise 3: Detect Input Changes Using `ngOnChanges()`

Created a reusable `StudentChangeTracker` child component.

-   The parent passes the selected student through the `@Input()`
    property.
-   The child implements `OnChanges`.
-   `ngOnChanges()` detects the initial student input and subsequent
    changes.
-   An input change history displays detected changes.
-   Selecting a different student updates the child component.

### Exercise 4: Implement `ngOnDestroy()` for Component Cleanup

Implemented component destruction and recreation for the Student Change
Tracker.

-   The Destroy Component button removes the tracker component.
-   `ngOnDestroy()` runs before the component is removed.
-   A confirmation message indicates that the component has been
    destroyed.
-   The Recreate Component button initializes the tracker again.
-   Console messages verify cleanup and recreation.

### Exercise 5: Observe Lifecycle Hook Execution

Used `console.log()` to observe lifecycle hook execution in browser
Developer Tools.

Verified the execution of the constructor and the following hooks:

-   `ngOnInit()`
-   `ngDoCheck()`
-   `ngAfterContentInit()`
-   `ngAfterContentChecked()`
-   `ngAfterViewInit()`
-   `ngAfterViewChecked()`
-   `ngOnChanges()`
-   `ngOnDestroy()`

The browser console confirms initialization, input changes, repeated
checking, destruction, and recreation.

## Student Records Used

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

## How to Run the Project

1.  Open the `student-angular-app` folder in Visual Studio Code.

2.  Open the integrated terminal.

3.  Install dependencies if they are not already installed:

    ``` bash
    npm install
    ```

4.  Start the Angular development server:

    ``` bash
    npx ng serve
    ```

5.  Open the application in a browser at `http://localhost:4200`.

If the project has a configured npm start script, `npm start` can also
be used.

## Screenshots

The `screenshots` folder contains optional evidence of the completed
exercises.

  ------------------------------------------------------------------------------
  Screenshot                                 Description
  ------------------------------------------ -----------------------------------
  `01-angular-lifecycle-methods.png`         Lifecycle hooks overview page

  `02-ngOnInit-student-records.png`          Student records loaded during
                                             initialization

  `03-ngOnChanges-student-tracker.png`       Student input change tracker

  `04-ngOnDestroy-component-destroyed.png`   Component destruction confirmation

  `05-angular-lifecycle-console-logs.png`    Lifecycle execution messages in
                                             browser console
  ------------------------------------------------------------------------------

These screenshots are supporting evidence and are not described as
mandatory lab submissions.

## Learning Outcomes

After completing Day 28, I learned how to:

-   Understand the Angular component lifecycle.
-   Use lifecycle interfaces and hooks in standalone components.
-   Initialize component data using `ngOnInit()`.
-   Detect input changes using `ngOnChanges()`.
-   Understand Angular change detection and view/content checking hooks.
-   Clean up resources and respond to component removal using
    `ngOnDestroy()`.
-   Pass data from a parent component to a child component using
    `@Input()`.
-   Inspect lifecycle execution through browser Developer Tools.

## Conclusion

Day 28 demonstrates how Angular lifecycle hooks control the different
stages of a component's existence. The Student Management System
provides practical examples of initialization, input updates, lifecycle
monitoring, component destruction, and recreation.
