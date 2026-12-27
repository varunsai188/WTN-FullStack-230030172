
import { Component } from '@angular/core';

interface StudentRecord {
  id: number;
  name: string;
  department: string;
  marks: number;
}

@Component({
  selector: 'app-student',
  standalone: true,
  templateUrl: './student.html',
  styleUrl: './student.css'
})
export class Student {
  selectedDepartment: string = 'All';

  students: StudentRecord[] = [
    { id: 1, name: 'Donthula Varun Sai', department: 'Computer Science', marks: 92 },
    { id: 2, name: 'Rahul Kumar', department: 'Information Technology', marks: 85 },
    { id: 3, name: 'Priya Sharma', department: 'Computer Science', marks: 89 },
    { id: 4, name: 'Arjun Reddy', department: 'Electronics', marks: 78 },
    { id: 5, name: 'Sneha Patel', department: 'Information Technology', marks: 95 }
  ];

  departments: string[] = [
    'Computer Science',
    'Information Technology',
    'Electronics'
  ];

  get filteredStudents(): StudentRecord[] {
    if (this.selectedDepartment === 'All') {
      return this.students;
    }

    return this.students.filter(
      student => student.department === this.selectedDepartment
    );
  }

  onDepartmentChange(event: Event): void {
    const selectElement = event.target as HTMLSelectElement;
    this.selectedDepartment = selectElement.value;
  }
}
