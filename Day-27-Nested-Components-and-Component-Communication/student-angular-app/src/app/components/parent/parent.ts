import { Component } from '@angular/core';
import { NgIf, DecimalPipe } from '@angular/common';
import { Child } from '../child/child';
import { StudentCard, Student } from '../student-card/student-card';

@Component({
  selector: 'app-parent',
  standalone: true,
  imports: [Child, StudentCard, NgIf, DecimalPipe],
  templateUrl: './parent.html',
  styleUrl: './parent.css'
})
export class Parent {

  student: Student = {
    name: 'Donthula Varun Sai',
    studentId: '2300030172',
    department: 'Computer Science',
    course: 'Full Stack Development',
    email: 'varun@example.com',
    marks: 92,
    status: 'Active'
  };

  students: Student[] = [
    {
      name: 'Donthula Varun Sai',
      studentId: '2300030172',
      department: 'Computer Science',
      course: 'Full Stack Development',
      email: 'varun@example.com',
      marks: 92,
      status: 'Active'
    },
    {
      name: 'Rahul Kumar',
      studentId: '2300030173',
      department: 'Computer Science',
      course: 'Java Programming',
      email: 'rahul@example.com',
      marks: 85,
      status: 'Active'
    },
    {
      name: 'Priya Sharma',
      studentId: '2300030174',
      department: 'Information Technology',
      course: 'React JS',
      email: 'priya@example.com',
      marks: 89,
      status: 'Active'
    },
    {
      name: 'Arjun Reddy',
      studentId: '2300030175',
      department: 'Software Engineering',
      course: 'Full Stack Development',
      email: 'arjun@example.com',
      marks: 78,
      status: 'Active'
    },
    {
      name: 'Sneha Patel',
      studentId: '2300030176',
      department: 'Data Science',
      course: 'Python Programming',
      email: 'sneha@example.com',
      marks: 95,
      status: 'Active'
    }
  ];

  parentMessage = '';

  receiveMessage(message: string): void {
    this.parentMessage = message;
  }
}