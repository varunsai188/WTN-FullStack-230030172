import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Student } from './student.service';

@Component({
  selector: 'app-student-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatButtonModule],
  template: `
    <h2 mat-dialog-title>{{ data ? 'Edit student' : 'Add student' }}</h2>
    <form [formGroup]="form" (ngSubmit)="save()">
      <mat-dialog-content>
        <mat-form-field>
          <mat-label>Full name</mat-label>
          <input matInput formControlName="name">
          <mat-error>Enter the student's name</mat-error>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Email</mat-label>
          <input matInput type="email" formControlName="email">
          <mat-error>Enter a valid email address</mat-error>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Course</mat-label>
          <mat-select formControlName="course">
            @for (c of courses; track c) { <mat-option [value]="c">{{ c }}</mat-option> }
          </mat-select>
          <mat-error>Choose a course</mat-error>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Marks</mat-label>
          <input matInput type="number" formControlName="marks">
          <mat-error>Enter marks from 0 to 100</mat-error>
        </mat-form-field>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancel</button>
        <button mat-flat-button type="submit">Save student</button>
      </mat-dialog-actions>
    </form>`,
  styles: `mat-dialog-content { display: flex; flex-direction: column; gap: 4px; padding-top: 8px !important; }`
})
export class StudentDialogComponent {
  data = inject<Student | null>(MAT_DIALOG_DATA);
  private ref = inject(MatDialogRef<StudentDialogComponent>);
  courses = ['CSE', 'IT', 'ECE', 'EEE', 'MECH', 'CIVIL'];
  form = inject(FormBuilder).nonNullable.group({
    name: [this.data?.name ?? '', [Validators.required, Validators.pattern(/.*\S.*/)]],
    email: [this.data?.email ?? '', [Validators.required, Validators.email]],
    course: [this.data?.course ?? '', Validators.required],
    marks: [this.data?.marks ?? 0, [Validators.required, Validators.min(0), Validators.max(100)]]
  });

  save() {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.ref.close({ ...this.data, ...this.form.getRawValue() });
  }
}

@Component({
  selector: 'app-confirm-dialog',
  imports: [MatDialogModule, MatButtonModule],
  template: `
    <h2 mat-dialog-title>Delete student?</h2>
    <mat-dialog-content>{{ name }} will be removed permanently.</mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Cancel</button>
      <button mat-flat-button [mat-dialog-close]="true">Delete student</button>
    </mat-dialog-actions>`
})
export class ConfirmDialogComponent {
  name = inject<string>(MAT_DIALOG_DATA);
}
