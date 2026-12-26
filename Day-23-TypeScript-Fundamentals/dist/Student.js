"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Student = void 0;
class Student {
    constructor(studentId, studentName, department, course, marks) {
        this.studentId = studentId;
        this.studentName = studentName;
        this.department = department;
        this.course = course;
        this.marks = marks;
    }
    displayDetails() {
        console.log("Student ID:", this.studentId);
        console.log("Student Name:", this.studentName);
        console.log("Department:", this.department);
        console.log("Course:", this.course);
        console.log("Marks:", this.marks);
    }
    calculateGrade() {
        if (this.marks >= 90)
            return "Distinction";
        if (this.marks >= 75)
            return "First Class";
        if (this.marks >= 60)
            return "Second Class";
        if (this.marks >= 35)
            return "Pass";
        return "Fail";
    }
}
exports.Student = Student;
