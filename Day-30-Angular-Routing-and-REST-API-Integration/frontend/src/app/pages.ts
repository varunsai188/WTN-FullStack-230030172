import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Student, StudentService } from './student.service';

@Component({
  imports: [RouterLink],
  template: `<h1>Student register</h1>
    <p>View student records or add a new one.</p>
    <p class="actions"><a class="btn" routerLink="/students">View students</a> <a routerLink="/add-student">Add a student</a></p>`
})
export class Home {}

@Component({
  imports: [RouterLink],
  template: `<h1>Students</h1>
    @if (loading()) { <p role="status">Loading students…</p> }
    @else if (error()) {
      <p class="error" role="alert">{{ error() }}</p><button (click)="load()">Try again</button>
    } @else {
      <label>Search by name or course
        <input type="search" [value]="query()" (input)="query.set($any($event.target).value)"></label>
      <p>{{ shown().length }} of {{ students().length }} students</p>
      <div class="scroll"><table>
        <tr><th>Name</th><th>Course</th><th>Email</th></tr>
        @for (s of shown(); track s.id) {
          <tr><td><a [routerLink]="['/students', s.id]">{{ s.name }}</a></td><td>{{ s.course }}</td><td>{{ s.email }}</td></tr>
        } @empty { <tr><td colspan="3">{{ students().length ? 'No match. Try another name or course.' : 'No students yet. Add one to get started.' }}</td></tr> }
      </table></div>
    }`
})
export class StudentList implements OnInit {
  private api = inject(StudentService);
  students = signal<Student[]>([]);
  loading = signal(true);
  error = signal('');
  query = signal('');
  shown = computed(() => {
    const q = this.query().trim().toLowerCase();
    return this.students().filter(s => `${s.name} ${s.course}`.toLowerCase().includes(q));
  });
  ngOnInit() { this.load(); }
  load() {
    this.loading.set(true);
    this.error.set('');
    this.api.getAll().subscribe({
      next: list => { this.students.set(list); this.loading.set(false); },
      error: () => { this.error.set('Could not load students. Check that the backend is running.'); this.loading.set(false); }
    });
  }
}

@Component({
  imports: [RouterLink],
  template: `
    @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
    @else if (student(); as s) {
      <h1>{{ s.name }}</h1>
      <dl><dt>ID</dt><dd>{{ s.id }}</dd><dt>Email</dt><dd>{{ s.email }}</dd><dt>Course</dt><dd>{{ s.course }}</dd><dt>Age</dt><dd>{{ s.age }}</dd></dl>
    } @else { <p role="status">Loading student…</p> }
    <a routerLink="/students">Back to students</a>`
})
export class StudentDetail implements OnInit {
  private api = inject(StudentService);
  id = input.required<string>();
  student = signal<Student | null>(null);
  error = signal('');
  ngOnInit() {
    this.api.getOne(this.id()).subscribe({
      next: s => this.student.set(s),
      error: e => this.error.set(e.status === 404 ? 'No student has this ID.' : 'Could not load this student. Check the backend and reload.')
    });
  }
}

@Component({
  imports: [FormsModule],
  template: `<h1>Add student</h1>
    <form #f="ngForm" (ngSubmit)="save()">
      <label>Name <input name="name" [(ngModel)]="student.name" required></label>
      <label>Email <input name="email" type="email" [(ngModel)]="student.email" required email></label>
      <label>Course <input name="course" [(ngModel)]="student.course" required></label>
      <label>Age (16 to 100) <input name="age" type="number" min="16" max="100" [(ngModel)]="student.age" required></label>
      @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
      <button [disabled]="f.invalid || saving()">{{ saving() ? 'Adding student…' : 'Add student' }}</button>
    </form>`
})
export class AddStudent {
  private api = inject(StudentService);
  private router = inject(Router);
  student: Student = { name: '', email: '', course: '', age: null };
  saving = signal(false);
  error = signal('');
  save() {
    this.saving.set(true);
    this.error.set('');
    this.api.add(this.student).subscribe({
      next: () => this.router.navigate(['/students']),
      error: e => {
        this.saving.set(false);
        this.error.set(e.status === 409 ? 'That email is already registered. Use another one.'
          : e.status === 400 ? 'Check the fields and try again.' : 'Could not save. Check that the backend is running.');
      }
    });
  }
}
