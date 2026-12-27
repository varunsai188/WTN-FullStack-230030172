import { Component } from '@angular/core';

@Component({
  selector: 'app-add-student',
  standalone: true,
  imports: [],
  template: `
    <section class="page">
      <p class="eyebrow">STUDENT MANAGEMENT</p>
      <h1>Add Student</h1>
      <p>This page will be used to register a new student.</p>
    </section>
  `
})
export class AddStudent {}