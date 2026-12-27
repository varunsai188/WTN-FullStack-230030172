import { Component } from '@angular/core';

@Component({
  selector: 'app-student',
  standalone: true,
  imports: [],
  templateUrl: './student.html',
  styleUrl: './student.css'
})
export class Student {
  studentName = 'Donthula Varun Sai';
  studentId = '2300030172';
  department = 'Computer Science';
  course = 'Full Stack Development';
}