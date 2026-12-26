
class Person {
  name: string;
  age: number;

  constructor(name: string, age: number) {
    this.name = name;
    this.age = age;
  }

  displayPersonDetails(): void {
    console.log("Name:", this.name);
    console.log("Age:", this.age);
  }
}

// Student inherits from Person
class Student extends Person {
  studentId: number;
  department: string;
  course: string;

  constructor(
    name: string,
    age: number,
    studentId: number,
    department: string,
    course: string
  ) {
    super(name, age);

    this.studentId = studentId;
    this.department = department;
    this.course = course;
  }

  displayStudentDetails(): void {
    this.displayPersonDetails();

    console.log("Student ID:", this.studentId);
    console.log("Department:", this.department);
    console.log("Course:", this.course);
  }
}

console.log("===== TYPESCRIPT INHERITANCE =====");

const student1 = new Student(
  "Donthula Varun Sai",
  21,
  2300030172,
  "Computer Science",
  "Full Stack Development"
);

student1.displayStudentDetails();
