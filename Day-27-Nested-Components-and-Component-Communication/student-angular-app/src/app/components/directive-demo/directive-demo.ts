import { Component } from '@angular/core';

@Component({
  selector: 'app-directive-demo',
  standalone: true,
  imports: [],
  templateUrl: './directive-demo.html',
  styleUrl: './directive-demo.css'
})
export class DirectiveDemo {
  isEnrolled: boolean = true;

  students = [
    { id: 1, name: 'Donthula Varun Sai', department: 'Computer Science', marks: 92 },
    { id: 2, name: 'Rahul Kumar', department: 'Information Technology', marks: 85 },
    { id: 3, name: 'Priya Sharma', department: 'Computer Science', marks: 89 },
    { id: 4, name: 'Arjun Reddy', department: 'Electronics', marks: 78 },
    { id: 5, name: 'Sneha Patel', department: 'Information Technology', marks: 95 }
  ];

  studentStatus: string = 'Active';
}