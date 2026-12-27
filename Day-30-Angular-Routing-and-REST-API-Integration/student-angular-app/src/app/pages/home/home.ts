import { Component } from '@angular/core';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [],
  template: `
    <section class="page">
      <p class="eyebrow">DAY 30 · ANGULAR ROUTING</p>
      <h1>Welcome to StudentHub</h1>
      <p>Student Management System</p>
      <p>Explore student records and manage student information.</p>
    </section>
  `
})
export class Home {}