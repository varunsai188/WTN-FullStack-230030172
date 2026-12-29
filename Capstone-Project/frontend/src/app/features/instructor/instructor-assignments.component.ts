import { Component, computed, effect, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import {
  extractPageContent,
  mapAssignmentDto,
  mapCourseDto,
  parseProblemDetail,
} from '../../core/mappers/api.mappers';
import { Assignment, Course } from '../../core/models/lms.models';
import { AssessmentApiService } from '../../core/services/api/assessment-api.service';
import { CourseApiService } from '../../core/services/api/course-api.service';
import { AuthService } from '../../core/services/auth.service';
import { LearnSphereStoreService } from '../../core/services/learnsphere-store.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon.component';

@Component({
  selector: 'ls-instructor-assignments',
  standalone: true,
  imports: [ReactiveFormsModule, IconComponent],
  template: `
    <div class="ls-page-header">
      <div>
        <h1 class="ls-page-title">Assignments Management</h1>
        <p class="ls-page-subtitle">Create graded coursework, rubrics, and due dates across your courses.</p>
      </div>
    </div>

    <div class="ls-grid ls-grid-1-2">
      <div class="ls-card ls-card-pad">
        <h2 style="font-size:1.05rem">Create Assignment</h2>
        <form [formGroup]="form" (ngSubmit)="create()" class="ls-flex-col ls-gap-3 ls-mt-4">
          <div class="ls-form-group">
            <label class="ls-label">Course</label>
            <select class="ls-select" formControlName="courseId">
              @if (!myCourses().length) {
                <option value="">No courses created yet</option>
              }
              @for (c of myCourses(); track c.id) {
                <option [value]="c.id">{{ c.title }}</option>
              }
            </select>
          </div>
          <div class="ls-form-group">
            <label class="ls-label">Assignment Title</label>
            <input type="text" class="ls-input" formControlName="title" placeholder="e.g. Build Circuit Breaker Lab" />
          </div>
          <div class="ls-form-group">
            <label class="ls-label">Instructions</label>
            <textarea class="ls-textarea" rows="3" formControlName="description"></textarea>
          </div>
          <div class="ls-form-row">
            <div class="ls-form-group">
              <label class="ls-label">Due Date</label>
              <input type="date" class="ls-input" formControlName="dueDate" />
            </div>
            <div class="ls-form-group">
              <label class="ls-label">Max Points</label>
              <input type="number" class="ls-input" formControlName="maxPoints" min="10" />
            </div>
          </div>
          <div class="ls-form-group">
            <label class="ls-label">Evaluation Rubric</label>
            <input type="text" class="ls-input" formControlName="rubric" placeholder="Criteria breakdown..." />
          </div>
          <button type="submit" class="ls-btn ls-btn-primary ls-btn-sm" [disabled]="form.invalid">
            <ls-icon name="plus" [size]="15" /> Publish Assignment
          </button>
        </form>
      </div>

      <div class="ls-flex-col ls-gap-4">
        @for (a of myAssignments(); track a.id) {
          <div class="ls-card ls-card-pad">
            <div class="ls-flex ls-items-center ls-justify-between ls-gap-2 ls-flex-wrap">
              <div>
                <div class="ls-text-xs ls-font-bold" style="color:var(--ls-indigo-600)">{{ courseTitle(a.courseId) }}</div>
                <h3 style="font-size:1.02rem">{{ a.title }}</h3>
              </div>
              <button type="button" class="ls-btn ls-btn-danger-soft ls-btn-sm" (click)="remove(a.id, a.title)" aria-label="Delete assignment">
                <ls-icon name="trash" [size]="14" />
              </button>
            </div>
            <p class="ls-text-sm ls-text-muted ls-mt-2">{{ a.description }}</p>
            <div class="ls-flex ls-gap-4 ls-mt-3 ls-text-xs ls-text-muted">
              <span>Due: <strong>{{ a.dueDate }}</strong></span>
              <span>Max Points: <strong>{{ a.maxPoints }}</strong></span>
            </div>
          </div>
        } @empty {
          <div class="ls-card ls-card-pad-lg" style="text-align:center">
            <p class="ls-text-muted">No assignments published yet for your courses.</p>
          </div>
        }
      </div>
    </div>
  `,
})
export class InstructorAssignmentsComponent implements OnInit {
  readonly store = inject(LearnSphereStoreService);
  private readonly auth = inject(AuthService);
  private readonly courseApi = inject(CourseApiService);
  private readonly assessmentApi = inject(AssessmentApiService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);

  private readonly liveCourses = signal<Course[]>([]);
  private readonly liveAssignments = signal<Assignment[]>([]);

  readonly myCourses = computed(() => {
    if (!this.auth.isMockMode()) return this.liveCourses();
    const u = this.auth.currentUser();
    return u ? this.store.courses().filter((c) => c.instructorId === u.id) : [];
  });

  readonly myAssignments = computed(() => {
    if (!this.auth.isMockMode()) return this.liveAssignments();
    const ids = new Set(this.myCourses().map((c) => c.id));
    return this.store.assignments().filter((a) => ids.has(a.courseId));
  });

  readonly form = this.fb.nonNullable.group({
    courseId: ['', Validators.required],
    title: ['', Validators.required],
    description: ['', Validators.required],
    dueDate: ['2027-01-20', Validators.required],
    maxPoints: [100, Validators.min(10)],
    rubric: [''],
  });

  constructor() {
    effect(() => {
      const courses = this.myCourses();
      const current = this.form.controls.courseId.value;
      if (courses.length && (!current || !courses.some((c) => c.id === current))) {
        this.form.controls.courseId.setValue(courses[0].id);
      } else if (!courses.length && current) {
        this.form.controls.courseId.setValue('');
      }
    });
  }

  ngOnInit(): void {
    if (!this.auth.isMockMode()) {
      this.reloadLive();
    }
  }

  private reloadLive(): void {
    this.courseApi.listMyCourses(0, 100).subscribe({
      next: (page) => {
        const courses = extractPageContent(page).map((c) => mapCourseDto(c));
        this.liveCourses.set(courses);
        if (!courses.length) {
          this.liveAssignments.set([]);
          return;
        }
        forkJoin(
          courses.map((c) => this.assessmentApi.listCourseAssignments(c.id).pipe(catchError(() => of([]))))
        ).subscribe((lists) => {
          this.liveAssignments.set(lists.flat().map((dto) => mapAssignmentDto(dto)));
        });
      },
      error: (err: unknown) => this.toast.error('Failed to load assignments', parseProblemDetail(err).detail),
    });
  }

  courseTitle(id: string): string {
    return this.myCourses().find((c) => c.id === id)?.title ?? 'Course';
  }

  remove(id: string, title: string): void {
    if (!this.auth.isMockMode()) {
      this.assessmentApi.deleteAssignment(id).subscribe({
        next: () => {
          this.toast.info('Assignment deleted', title);
          this.reloadLive();
        },
        error: (err: unknown) => this.toast.error('Delete failed', parseProblemDetail(err).detail),
      });
      return;
    }
    this.store.deleteAssignment(id);
    this.toast.info('Assignment deleted', title);
  }

  create(): void {
    const u = this.auth.currentUser();
    if (!u || this.form.invalid) return;
    const v = this.form.getRawValue();
    if (!this.auth.isMockMode()) {
      this.assessmentApi
        .createAssignment({
          courseId: v.courseId,
          title: v.title.trim(),
          description: v.description.trim(),
          dueDate: new Date(v.dueDate).toISOString(),
          maxMarks: Number(v.maxPoints) || 100,
          passingScore: Math.round((Number(v.maxPoints) || 100) * 0.6),
          mandatory: true,
        })
        .subscribe({
          next: () => {
            this.form.patchValue({ title: '', description: '', rubric: '' });
            this.toast.success('Assignment published');
            this.reloadLive();
          },
          error: (err: unknown) => this.toast.error('Failed to create assignment', parseProblemDetail(err).detail),
        });
      return;
    }
    this.store.createAssignment({ ...v, createdBy: u.id, rubric: v.rubric || 'Standard quality & completeness rubric.' });
    this.form.patchValue({ title: '', description: '', rubric: '' });
    this.toast.success('Assignment published');
  }
}
