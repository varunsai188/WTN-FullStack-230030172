import { Component, Input } from '@angular/core';

export interface Student {
  name: string;
  studentId: string;
  department: string;
  course: string;
  email: string;
  marks: number;
  status: string;
}

@Component({
  selector: 'app-student-card',
  standalone: true,
  templateUrl: './student-card.html',
  styleUrl: './student-card.css'
})
export class StudentCard {
  @Input() student!: Student;
}