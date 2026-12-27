import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';

export interface Student { id?: number; name: string; email: string; course: string; age: number | null; }

@Injectable({ providedIn: 'root' })
export class StudentService {
  private http = inject(HttpClient);
  private url = 'http://localhost:8080/api/students';
  getAll() { return this.http.get<Student[]>(this.url); }
  getOne(id: string) { return this.http.get<Student>(`${this.url}/${id}`); }
  add(s: Student) { return this.http.post<Student>(this.url, s); }
}
