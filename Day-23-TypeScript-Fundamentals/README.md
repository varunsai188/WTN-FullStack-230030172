# Day 23: TypeScript Fundamentals

## Overview

This folder contains the practical exercises completed for **Day 23:
TypeScript Fundamentals** as part of the Wipro Full Stack Development
training.

The exercises introduce TypeScript syntax and core programming concepts,
then apply object-oriented programming through a Student class,
inheritance, interfaces, and an array of Student objects.

## Learning Objectives

-   Install and configure TypeScript.
-   Understand variables, data types, arrays, functions, loops, and
    conditional statements.
-   Create classes with properties, constructors, and methods.
-   Implement inheritance in TypeScript.
-   Define and implement interfaces.
-   Create and process an array of Student objects.

## Technologies Used

-   TypeScript
-   Node.js
-   npm / npx
-   Visual Studio Code

## Project Structure

``` text
Day-23-TypeScript-Fundamentals/
|-- src/
|   |-- basics.ts
|   |-- Student.ts
|   |-- Inheritance.ts
|   |-- Interfaces.ts
|   |-- StudentArray.ts
|-- dist/                 # Generated JavaScript output
|-- screenshots/
|-- node_modules/
|-- package.json
|-- package-lock.json
|-- tsconfig.json
|-- README.md
```

## Exercises Completed

### Exercise 1: Install TypeScript

Installed Node.js and npm, initialized the TypeScript project, and
installed TypeScript as a project dependency.

Verified the compiler version with:

``` powershell
npx.cmd tsc --version
```

### Exercise 2: TypeScript Fundamentals

Created `src/basics.ts` to practise:

-   Variables and data types: string, number, and boolean.
-   Arrays for subject names and student marks.
-   Functions to calculate total and average marks.
-   `for` and `while` loops.
-   Conditional statements to determine a grade.
-   Array operations to find the highest and lowest marks.

The program displays student information, subjects, marks, grade, loop
output, and array calculations.

### Exercise 3: Create a Student Class

Created `src/Student.ts` with a `Student` class containing:

-   Student ID, student name, department, course, and marks properties.
-   A constructor to initialize student details.
-   A `displayDetails()` method.
-   A `calculateGrade()` method.

The class was compiled and executed successfully.

### Exercise 4: Implement Inheritance

Created `src/Inheritance.ts` to demonstrate inheritance. A child student
class extends a parent class for common person details and adds
student-specific information. The program demonstrates reuse of
inherited properties and methods.

### Exercise 5: Implement Interfaces

Created `src/Interfaces.ts` to demonstrate a TypeScript interface. A
class implements the student details interface, assigns student
information, and displays the details.

### Exercise 6: Array of Student Objects

Created `src/StudentArray.ts`.

The program imports the `Student` class from `Student.ts`, creates an
array containing five Student objects, iterates through the array using
`forEach()`, displays each student's details and grade, and prints the
total number of students.

## Student Records Used

  -------------------------------------------------------------------------
  Student ID    Student Name  Department    Course                    Marks
  ------------- ------------- ------------- ------------- -----------------
  2300030172    Donthula      Computer      Full Stack                   92
                Varun Sai     Science       Development   

  2300030173    Rahul Kumar   Information   Java                         85
                              Technology    Programming   

  2300030174    Priya Sharma  Computer      React JS                     89
                              Science                     

  2300030175    Arjun Reddy   Software      Python                       78
                              Engineering   Programming   

  2300030176    Sneha Patel   Data Science  Database                     95
                                            Management    
  -------------------------------------------------------------------------

## How to Run the Programs

Open the terminal in the `Day-23-TypeScript-Fundamentals` folder.

### Check TypeScript installation

``` powershell
npx.cmd tsc --version
```

### Exercise 2: TypeScript fundamentals

``` powershell
npx.cmd tsc --ignoreConfig src/basics.ts --outDir dist
node dist/basics.js
```

### Exercise 3: Student class

``` powershell
npx.cmd tsc --ignoreConfig --module commonjs --target ES2020 src/Student.ts --outDir dist
node dist/Student.js
```

### Exercise 4: Inheritance

``` powershell
npx.cmd tsc --ignoreConfig --module commonjs --target ES2020 src/Inheritance.ts --outDir dist
node dist/Inheritance.js
```

### Exercise 5: Interfaces

``` powershell
npx.cmd tsc --ignoreConfig --module commonjs --target ES2020 src/Interfaces.ts --outDir dist
node dist/Interfaces.js
```

### Exercise 6: Array of Student objects

Compile both files together because `StudentArray.ts` imports the
Student class:

``` powershell
npx.cmd tsc --ignoreConfig --module commonjs --verbatimModuleSyntax false --target ES2020 src/StudentArray.ts src/Student.ts --outDir dist
node dist/StudentArray.js
```

**Note:** `--ignoreConfig` is used because the installed TypeScript
compiler reports that `tsconfig.json` is not loaded when individual
source files are supplied on the command line. The module options allow
the import/export example to compile as CommonJS JavaScript for Node.js
execution.

## Screenshots

The `screenshots` folder contains evidence of the practical exercises
and their successful execution.

Suggested filenames:

1.  `01-typescript-installation.png` - TypeScript compiler version.
2.  `02-typescript-basics.png` - Variables, data types, arrays,
    functions, loops, and conditions output.
3.  `03-student-class.png` - Student class execution output.
4.  `04-typescript-inheritance.png` - Inheritance execution output.
5.  `05-typescript-interface.png` - Interface execution output.
6.  `06-array-of-student-objects.png` - Output displaying all five
    Student objects.

Use the screenshots actually captured during the exercises. These
filenames are suggested evidence names.

## Concepts Learned

-   TypeScript installation and compiler usage.
-   Static typing and common data types.
-   Arrays and array methods.
-   Functions and return types.
-   Iteration with loops.
-   Conditional logic.
-   Classes, properties, constructors, and methods.
-   Inheritance and code reuse.
-   Interfaces and implementation.
-   Arrays of class instances.
-   Compiling TypeScript into JavaScript and running it with Node.js.

## Conclusion

Day 23 strengthened the fundamentals of TypeScript and introduced
object-oriented programming concepts. All six exercises were
implemented, compiled, and tested, including the Student class,
inheritance, interfaces, and an array of Student objects.

**Status: All six Day 23 exercises completed.**
