"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const Student_1 = require("./Student");
console.log("===== ARRAY OF STUDENT OBJECTS =====");
const students = [
    new Student_1.Student(2300030172, "Donthula Varun Sai", "Computer Science", "Full Stack Development", 92),
    new Student_1.Student(2300030173, "Rahul Kumar", "Information Technology", "Java Programming", 85),
    new Student_1.Student(2300030174, "Priya Sharma", "Computer Science", "React JS", 89),
    new Student_1.Student(2300030175, "Arjun Reddy", "Software Engineering", "Python Programming", 78),
    new Student_1.Student(2300030176, "Sneha Patel", "Data Science", "Database Management", 95)
];
students.forEach((student, index) => {
    console.log(`\n----- STUDENT ${index + 1} -----`);
    student.displayDetails();
    console.log("Grade:", student.calculateGrade());
});
console.log("\nTotal Students:", students.length);
console.log("===== PROGRAM COMPLETED =====");
