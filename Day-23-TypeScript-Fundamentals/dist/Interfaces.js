"use strict";
class Student {
    studentId;
    name;
    department;
    course;
    marks;
    constructor(studentId, name, department, course, marks) {
        this.studentId = studentId;
        this.name = name;
        this.department = department;
        this.course = course;
        this.marks = marks;
    }
    displayDetails() {
        console.log("Student ID:", this.studentId);
        console.log("Student Name:", this.name);
        console.log("Department:", this.department);
        console.log("Course:", this.course);
        console.log("Marks:", this.marks);
    }
}
console.log("===== TYPESCRIPT INTERFACE =====");
const student1 = new Student(2300030172, "Donthula Varun Sai", "Computer Science", "Full Stack Development", 92);
student1.displayDetails();
