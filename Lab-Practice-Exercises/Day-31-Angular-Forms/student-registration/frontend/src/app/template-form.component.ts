import { Component, inject } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { COURSES, StudentService, emptyStudent, errorText, message } from './student.service';

@Component({
  selector: 'app-template-form',
  imports: [FormsModule],
  template: `
  <form class="card" #f="ngForm" (ngSubmit)="submit(f)" novalidate>
    <h2>Template-driven form</h2>
    <div class="grid">
      <label>Full name
        <input name="name" [(ngModel)]="student.name" #name="ngModel" required minlength="3">
        <small>{{ msg(name.control, 'Name', f.submitted) }}</small></label>
      <label>Email
        <input type="email" name="email" [(ngModel)]="student.email" #email="ngModel" required email>
        <small>{{ msg(email.control, 'Email', f.submitted) }}</small></label>
      <label>Mobile number
        <input name="phone" [(ngModel)]="student.phone" #phone="ngModel" required pattern="[6-9][0-9]{9}">
        <small>{{ msg(phone.control, 'Mobile number', f.submitted) }}</small></label>
      <label>Age
        <input type="number" name="age" [(ngModel)]="student.age" #age="ngModel" required [min]="17" [max]="60">
        <small>{{ msg(age.control, 'Age', f.submitted) }}</small></label>
      <label>Course
        <select name="course" [(ngModel)]="student.course" #course="ngModel" required>
          <option value="">Select a course</option>
          @for (c of courses; track c) { <option [value]="c">{{ c }}</option> }
        </select>
        <small>{{ msg(course.control, 'Course', f.submitted) }}</small></label>
    </div>
    <button [disabled]="busy">Register student</button>
    <p role="status" [class]="failed ? 'bad' : 'ok'">{{ status }}</p>
  </form>`
})
export class TemplateFormComponent {
  private api = inject(StudentService);
  courses = COURSES; msg = message;
  student = emptyStudent();
  status = ''; failed = false; busy = false;

  submit(f: NgForm) {
    this.status = '';
    if (f.invalid) return;
    this.busy = true;
    this.api.register(this.student).subscribe({
      next: s => { this.busy = this.failed = false; this.status = `${s.name} is registered.`; f.resetForm(emptyStudent()); },
      error: e => { this.busy = false; this.failed = true; this.status = errorText(e); }
    });
  }
}
