import { Component } from '@angular/core';

@Component({
  selector: 'app-students',
  standalone: true,
  imports: [],
  template: `
    <section class="page">
      <p class="eyebrow">STUDENT DIRECTORY</p>
      <h1>Students</h1>
      <p>This page will display all registered student records.</p>
    </section>
  `
})
export class Students {}