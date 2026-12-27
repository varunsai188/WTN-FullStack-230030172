
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-student',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './student.html',
  styleUrl: './student.css'
})
export class Student {
  // Student Information
  studentName: string = 'Donthula Varun Sai';
  studentId: number = 2300030172;
  department: string = 'Computer Science';
  course: string = 'Full Stack Development';
  college: string = 'Wipro Training Program';
  marks: number = 92;
  isEnrolled: boolean = true;

  // Property Binding
  studentButtonDisabled: boolean = false;
  studentProfileTitle: string = 'Student Profile Information';

  // Event Binding
  message: string = 'Click the button to view student information.';
  clickCount: number = 0;

  showStudentDetails(): void {
    this.message = `Welcome ${this.studentName}! Your student profile is active.`;
    this.clickCount++;
  }

  resetMessage(): void {
    this.message = 'Click the button to view student information.';
    this.clickCount = 0;
  }

  // Two-Way Binding
  editableStudentName: string = 'Donthula Varun Sai';
  editableDepartment: string = 'Computer Science';
}
