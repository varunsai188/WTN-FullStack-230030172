import { Injectable } from '@angular/core';

export interface Student {
  id: string;
  name: string;
  department: string;
  course: string;
  marks: number;
}

@Injectable({
  providedIn: 'root'
})
export class StudentService {

  private students: Student[] = [
    {
      id: '2300030172',
      name: 'Donthula Varun Sai',
      department: 'Computer Science',
      course: 'Full Stack Development',
      marks: 92
    },
    {
      id: '2300030173',
      name: 'Rahul Kumar',
      department: 'Computer Science',
      course: 'Java Programming',
      marks: 85
    },
    {
      id: '2300030174',
      name: 'Priya Sharma',
      department: 'Information Technology',
      course: 'React JS',
      marks: 89
    },
    {
      id: '2300030175',
      name: 'Arjun Reddy',
      department: 'Software Engineering',
      course: 'Full Stack Development',
      marks: 78
    },
    {
      id: '2300030176',
      name: 'Sneha Patel',
      department: 'Data Science',
      course: 'Python Programming',
      marks: 95
    }
  ];

  getStudents(): Student[] {
    return this.students;
  }

  getStudentById(id: string): Student | undefined {
    return this.students.find(student => student.id === id);
  }

  addStudent(student: Student): void {
    this.students.push(student);
  }

  updateStudent(updatedStudent: Student): void {
    const index = this.students.findIndex(
      student => student.id === updatedStudent.id
    );

    if (index !== -1) {
      this.students[index] = updatedStudent;
    }
  }

  deleteStudent(id: string): void {
    this.students = this.students.filter(
      student => student.id !== id
    );
  }
}