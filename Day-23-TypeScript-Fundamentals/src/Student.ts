
export class Student {
  studentId: number;
  studentName: string;
  department: string;
  course: string;
  marks: number;

  constructor(
    studentId: number,
    studentName: string,
    department: string,
    course: string,
    marks: number
  ) {
    this.studentId = studentId;
    this.studentName = studentName;
    this.department = department;
    this.course = course;
    this.marks = marks;
  }

  displayDetails(): void {
    console.log("Student ID:", this.studentId);
    console.log("Student Name:", this.studentName);
    console.log("Department:", this.department);
    console.log("Course:", this.course);
    console.log("Marks:", this.marks);
  }

  calculateGrade(): string {
    if (this.marks >= 90) return "Distinction";
    if (this.marks >= 75) return "First Class";
    if (this.marks >= 60) return "Second Class";
    if (this.marks >= 35) return "Pass";
    return "Fail";
  }
}
