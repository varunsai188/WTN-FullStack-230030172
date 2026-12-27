import { Component } from '@angular/core';

@Component({
  selector: 'app-student-detail',
  standalone: true,
  imports: [],
  template: `
    <section class="page">
      <p class="eyebrow">STUDENT INFORMATION</p>
      <h1>Student Details</h1>
      <p>This page will display details for an individual student.</p>
    </section>
  `
})
export class StudentDetail {}