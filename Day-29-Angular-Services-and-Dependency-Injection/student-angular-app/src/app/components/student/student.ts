
import { Component, OnInit, inject } from '@angular/core';
import { StudentService, Student } from '../../services/student';

@Component({
  selector: 'app-student',
  standalone: true,
  imports: [],
  templateUrl: './student.html',
  styleUrl: './student.css'
})
export class StudentComponent implements OnInit {

  private studentService = inject(StudentService);

  students: Student[] = [];

  ngOnInit(): void {
    this.loadStudents();
  }

  loadStudents(): void {
    this.students = this.studentService.getStudents();
  }

  getStudentById(id: string): Student | undefined {
    return this.studentService.getStudentById(id);
  }

  deleteStudent(id: string): void {
    this.studentService.deleteStudent(id);
    this.loadStudents();
  }
}
