import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { AbstractControl } from '@angular/forms';
import { tap } from 'rxjs';

export interface Student { id?: number; name: string; email: string; phone: string; age: number | null; course: string; }

export const COURSES = ['B.Tech', 'BCA', 'MCA', 'MBA'];
export const emptyStudent = (): Student => ({ name: '', email: '', phone: '', age: null, course: '' });

/** Validation message shared by both forms. */
export function message(c: AbstractControl | null | undefined, label: string, submitted: boolean): string {
  const e = c?.errors;
  if (!c || !e || !(c.touched || submitted)) return '';
  if (e['required']) return `${label} is required.`;
  if (e['minlength']) return `${label} needs at least ${e['minlength'].requiredLength} characters.`;
  if (e['email']) return 'Enter a valid email address.';
  if (e['pattern']) return 'Enter a 10-digit mobile number starting with 6 to 9.';
  if (e['min']) return `${label} must be at least ${e['min'].min}.`;
  if (e['max']) return `${label} must be at most ${e['max'].max}.`;
  return `${label} is invalid.`;
}

export const errorText = (e: HttpErrorResponse) =>
  e.status === 0 ? 'Cannot reach the server. Start Spring Boot on port 8080.' : 'Registration failed. Check the details and try again.';

@Injectable({ providedIn: 'root' })
export class StudentService {
  private http = inject(HttpClient);
  private url = 'http://localhost:8080/api/students';
  students = signal<Student[]>([]);

  load() {
    this.http.get<Student[]>(this.url).subscribe({ next: s => this.students.set(s), error: () => {} });
  }
  register(student: Student) {
    return this.http.post<Student>(this.url, student).pipe(tap(s => this.students.update(list => [...list, s])));
  }
}
