
interface StudentDetails {
  studentId: number;
  name: string;
  department: string;
  course: string;
  marks: number;

  displayDetails(): void;
}

class Student implements StudentDetails {
  studentId: number;
  name: string;
  department: string;
  course: string;
  marks: number;

  constructor(
    studentId: number,
    name: string,
    department: string,
    course: string,
    marks: number
  ) {
    this.studentId = studentId;
    this.name = name;
    this.department = department;
    this.course = course;
    this.marks = marks;
  }

  displayDetails(): void {
    console.log("Student ID:", this.studentId);
    console.log("Student Name:", this.name);
    console.log("Department:", this.department);
    console.log("Course:", this.course);
    console.log("Marks:", this.marks);
  }
}

console.log("===== TYPESCRIPT INTERFACE =====");

const student1 = new Student(
  2300030172,
  "Donthula Varun Sai",
  "Computer Science",
  "Full Stack Development",
  92
);

student1.displayDetails();
