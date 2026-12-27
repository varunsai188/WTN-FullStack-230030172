import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

export interface Student {
  id?: number;
  name: string;
  email: string;
  course: string;
  marks: number;
}

@Injectable({ providedIn: 'root' })
export class StudentService {
  private http = inject(HttpClient);
  private url = 'http://localhost:3000/students';

  getAll() { return this.http.get<Student[]>(this.url); }                       // READ
  create(s: Student) { return this.http.post<Student>(this.url, s); }           // CREATE
  update(s: Student) { return this.http.put<Student>(`${this.url}/${s.id}`, s); } // UPDATE
  delete(id: number) { return this.http.delete(`${this.url}/${id}`); }          // DELETE
}
