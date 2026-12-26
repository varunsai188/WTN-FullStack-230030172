
// DAY 23 - EXERCISE 2
// TypeScript Fundamentals

console.log("===== TYPESCRIPT FUNDAMENTALS =====");

// 1. Variables and Data Types

let studentName: string = "Donthula Varun Sai";
let studentId: number = 2300030172;
let isEnrolled: boolean = true;
let department: string = "Computer Science";

console.log("\n1. VARIABLES AND DATA TYPES");
console.log("Student Name:", studentName);
console.log("Student ID:", studentId);
console.log("Department:", department);
console.log("Enrolled:", isEnrolled);

// 2. Arrays

let subjects: string[] = [
  "Java",
  "Python",
  "React JS",
  "Database Management",
];

console.log("\n2. ARRAY OF SUBJECTS");

subjects.forEach((subject, index) => {
  console.log(`${index + 1}. ${subject}`);
});

// 3. Functions

function calculateTotal(marks: number[]): number {
  let total = 0;

  for (const mark of marks) {
    total += mark;
  }

  return total;
}

function calculateAverage(total: number, count: number): number {
  return total / count;
}

let marks: number[] = [90, 85, 88, 92];
let totalMarks: number = calculateTotal(marks);
let averageMarks: number = calculateAverage(
  totalMarks,
  marks.length
);

console.log("\n3. FUNCTIONS");
console.log("Total Marks:", totalMarks);
console.log("Average Marks:", averageMarks);

// 4. Conditional Statements

console.log("\n4. CONDITIONAL STATEMENTS");

if (averageMarks >= 75) {
  console.log("Grade: Distinction");
} else if (averageMarks >= 60) {
  console.log("Grade: First Class");
} else if (averageMarks >= 35) {
  console.log("Grade: Pass");
} else {
  console.log("Result: Fail");
}

// 5. Loops

console.log("\n5. FOR LOOP");

for (let i = 1; i <= 5; i++) {
  console.log("Iteration:", i);
}

// 6. While Loop

console.log("\n6. WHILE LOOP");

let count: number = 1;

while (count <= 3) {
  console.log("Count:", count);
  count++;
}

// 7. Array Operations

console.log("\n7. ARRAY OPERATIONS");

let studentMarks: number[] = [90, 85, 88, 92, 78];

console.log("All Marks:", studentMarks);
console.log("Highest Mark:", Math.max(...studentMarks));
console.log("Lowest Mark:", Math.min(...studentMarks));

console.log("\n===== PROGRAM COMPLETED =====");
