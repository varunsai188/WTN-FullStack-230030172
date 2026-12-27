import { Component, inject } from '@angular/core';
import { StudentService } from './student.service';
import { TemplateFormComponent } from './template-form.component';
import { ReactiveFormComponent } from './reactive-form.component';

@Component({
  selector: 'app-root',
  imports: [TemplateFormComponent, ReactiveFormComponent],
  template: `
  <header><h1>Student Registration</h1><div>Enrol a student for the new academic year.</div></header>
  <main>
    <nav>
      <button type="button" [class.active]="!reactive" (click)="reactive = false">Template-driven</button>
      <button type="button" [class.active]="reactive" (click)="reactive = true">Reactive</button>
    </nav>
    @if (reactive) { <app-reactive-form /> } @else { <app-template-form /> }
    <section class="card scroll">
      <h2>Registered students</h2>
      <table>
        <tr><th>ID</th><th>Name</th><th>Email</th><th>Mobile</th><th>Age</th><th>Course</th></tr>
        @for (s of api.students(); track s.id) {
          <tr><td>{{ s.id }}</td><td>{{ s.name }}</td><td>{{ s.email }}</td><td>{{ s.phone }}</td><td>{{ s.age }}</td><td>{{ s.course }}</td></tr>
        } @empty { <tr><td colspan="6">No students yet. Register one using the form above.</td></tr> }
      </table>
    </section>
  </main>`
})
export class AppComponent {
  api = inject(StudentService);
  reactive = false;
  constructor() { this.api.load(); }
}
