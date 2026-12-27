import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators, FormGroupDirective } from '@angular/forms';
import { COURSES, Student, StudentService, errorText, message } from './student.service';

@Component({
  selector: 'app-reactive-form',
  imports: [ReactiveFormsModule],
  template: `
  <form class="card" [formGroup]="form" #f="ngForm" (ngSubmit)="submit(f)" novalidate>
    <h2>Reactive form</h2>
    <div class="grid">
      <label>Full name
        <input formControlName="name">
        <small>{{ msg(form.controls.name, 'Name', f.submitted) }}</small></label>
      <label>Email
        <input type="email" formControlName="email">
        <small>{{ msg(form.controls.email, 'Email', f.submitted) }}</small></label>
      <label>Mobile number
        <input formControlName="phone">
        <small>{{ msg(form.controls.phone, 'Mobile number', f.submitted) }}</small></label>
      <label>Age
        <input type="number" formControlName="age">
        <small>{{ msg(form.controls.age, 'Age', f.submitted) }}</small></label>
      <label>Course
        <select formControlName="course">
          <option value="">Select a course</option>
          @for (c of courses; track c) { <option [value]="c">{{ c }}</option> }
        </select>
        <small>{{ msg(form.controls.course, 'Course', f.submitted) }}</small></label>
    </div>
    <button [disabled]="busy">Register student</button>
    <p role="status" [class]="failed ? 'bad' : 'ok'">{{ status }}</p>
  </form>`
})
export class ReactiveFormComponent {
  private api = inject(StudentService);
  courses = COURSES; msg = message;
  form = inject(FormBuilder).group({
    name: ['', [Validators.required, Validators.minLength(3)]],
    email: ['', [Validators.required, Validators.email]],
    phone: ['', [Validators.required, Validators.pattern(/^[6-9][0-9]{9}$/)]],
    age: [null as number | null, [Validators.required, Validators.min(17), Validators.max(60)]],
    course: ['', Validators.required]
  });
  status = ''; failed = false; busy = false;

  submit(f: FormGroupDirective) {
    this.status = '';
    if (f.invalid) return;
    this.busy = true;
    this.api.register(this.form.getRawValue() as Student).subscribe({
      next: s => { this.busy = this.failed = false; this.status = `${s.name} is registered.`; f.resetForm(); },
      error: e => { this.busy = false; this.failed = true; this.status = errorText(e); }
    });
  }
}
