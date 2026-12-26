"use strict";
class Person {
    name;
    age;
    constructor(name, age) {
        this.name = name;
        this.age = age;
    }
    displayPersonDetails() {
        console.log("Name:", this.name);
        console.log("Age:", this.age);
    }
}
// Student inherits from Person
class Student extends Person {
    studentId;
    department;
    course;
    constructor(name, age, studentId, department, course) {
        super(name, age);
        this.studentId = studentId;
        this.department = department;
        this.course = course;
    }
    displayStudentDetails() {
        this.displayPersonDetails();
        console.log("Student ID:", this.studentId);
        console.log("Department:", this.department);
        console.log("Course:", this.course);
    }
}
console.log("===== TYPESCRIPT INHERITANCE =====");
const student1 = new Student("Donthula Varun Sai", 21, 2300030172, "Computer Science", "Full Stack Development");
student1.displayStudentDetails();
