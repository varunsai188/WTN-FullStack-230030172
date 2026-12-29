import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import {
  extractPageContent,
  mapAssignmentDto,
  mapSubmissionDto,
  parseProblemDetail,
} from '../../core/mappers/api.mappers';
import { Assignment, AssignmentSubmission } from '../../core/models/lms.models';
import { AssessmentApiService } from '../../core/services/api/assessment-api.service';
import { EnrollmentApiService } from '../../core/services/api/enrollment-api.service';
import { AuthService } from '../../core/services/auth.service';
import { LearnSphereStoreService } from '../../core/services/learnsphere-store.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon.component';

@Component({
  selector: 'ls-student-assignments',
  standalone: true,
  imports: [ReactiveFormsModule, IconComponent],
  template: `
    <div class="ls-page-header">
      <div>
        <h1 class="ls-page-title">Assignments</h1>
        <p class="ls-page-subtitle">Submit coursework, track review status, and read instructor feedback.</p>
      </div>
      <div class="ls-tabs">
        <button type="button" class="ls-tab" [class.active]="filter() === 'all'" (click)="filter.set('all')">All</button>
        <button type="button" class="ls-tab" [class.active]="filter() === 'pending'" (click)="filter.set('pending')">Pending</button>
        <button type="button" class="ls-tab" [class.active]="filter() === 'submitted'" (click)="filter.set('submitted')">Submitted</button>
        <button type="button" class="ls-tab" [class.active]="filter() === 'graded'" (click)="filter.set('graded')">Graded</button>
      </div>
    </div>

    <div class="ls-flex-col ls-gap-4">
      @for (row of rows(); track row.assignment.id) {
        <div class="ls-card ls-card-pad">
          <div class="ls-flex ls-items-center ls-justify-between ls-gap-3 ls-flex-wrap">
            <div>
              <div class="ls-text-xs ls-font-bold" style="color:var(--ls-indigo-600)">{{ row.courseTitle }}</div>
              <h3 class="ls-mt-1" style="font-size:1.05rem">{{ row.assignment.title }}</h3>
            </div>
            <span
              class="ls-badge"
              [class]="
                row.submission?.status === 'GRADED' && row.submission?.published
                  ? 'ls-badge-success'
                  : row.submission
                    ? 'ls-badge-blue'
                    : 'ls-badge-warning'
              "
            >
              {{
                row.submission?.status === 'GRADED' && row.submission?.published
                  ? 'Graded: ' + row.submission?.score + '/' + row.assignment.maxPoints
                  : row.submission
                    ? 'Submitted'
                    : 'Due ' + row.assignment.dueDate
              }}
            </span>
          </div>

          <p class="ls-text-sm ls-text-muted ls-mt-2" style="line-height:1.6">{{ row.assignment.description }}</p>
          <div class="ls-text-xs ls-text-muted ls-mt-2"><strong>Rubric:</strong> {{ row.assignment.rubric }}</div>

          @if (row.submission?.feedback && row.submission?.published) {
            <div class="ls-alert ls-alert-success ls-mt-3">
              <ls-icon name="check-circle" [size]="17" />
              <div><strong>Instructor Feedback:</strong> {{ row.submission?.feedback }}</div>
            </div>
          }

          <div class="ls-flex ls-items-center ls-justify-between ls-mt-4 ls-flex-wrap ls-gap-2" style="padding-top:12px; border-top:1px solid var(--ls-border)">
            <span class="ls-text-xs ls-text-muted">Max Points: <strong>{{ row.assignment.maxPoints }}</strong> · Due {{ row.assignment.dueDate }}</span>
            <button type="button" class="ls-btn ls-btn-primary ls-btn-sm" (click)="openSubmit(row.assignment)">
              <ls-icon name="upload" [size]="15" />
              {{ row.submission ? 'Resubmit Work' : 'Submit Assignment' }}
            </button>
          </div>
        </div>
      }
    </div>

    @if (selected(); as asg) {
      <div class="ls-modal-backdrop" (click)="selected.set(null)">
        <div class="ls-modal" (click)="$event.stopPropagation()">
          <div class="ls-modal-header">
            <div>
              <h3 class="ls-card-title">Submit Assignment</h3>
              <p class="ls-card-subtitle">{{ asg.title }}</p>
            </div>
            <button type="button" class="ls-btn-icon" (click)="selected.set(null)"><ls-icon name="x" [size]="19" /></button>
          </div>
          <form [formGroup]="form" (ngSubmit)="submitWork()">
            <div class="ls-modal-body ls-flex-col ls-gap-4">
              <div class="ls-form-group">
                <label class="ls-label">Submission File Name or Repo Link</label>
                <input type="text" class="ls-input" formControlName="fileName" placeholder="e.g. architecture-topology-v1.pdf" />
                @if (form.controls.fileName.touched && form.controls.fileName.invalid) {
                  <span class="ls-field-error">Provide a file name or URL for your submission.</span>
                }
              </div>
              <div class="ls-form-group">
                <label class="ls-label">Notes for Instructor</label>
                <textarea class="ls-textarea" formControlName="notes" placeholder="Summarize your approach, highlights, or questions..."></textarea>
                @if (form.controls.notes.touched && form.controls.notes.invalid) {
                  <span class="ls-field-error">Add at least a brief note (min 10 characters).</span>
                }
              </div>
            </div>
            <div class="ls-modal-footer">
              <button type="button" class="ls-btn ls-btn-secondary" (click)="selected.set(null)">Cancel</button>
              <button type="submit" class="ls-btn ls-btn-primary">Confirm Submission</button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
})
export class StudentAssignmentsComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly store = inject(LearnSphereStoreService);
  private readonly enrollmentApi = inject(EnrollmentApiService);
  private readonly assessmentApi = inject(AssessmentApiService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);

  readonly filter = signal<'all' | 'pending' | 'submitted' | 'graded'>('all');
  readonly selected = signal<Assignment | null>(null);
  private readonly liveRows = signal<{ assignment: Assignment; courseTitle: string; submission?: AssignmentSubmission }[]>([]);

  readonly form = this.fb.nonNullable.group({
    fileName: ['', Validators.required],
    notes: ['', [Validators.required, Validators.minLength(10)]],
  });

  readonly rows = computed(() => {
    const source = this.auth.isMockMode() ? this.demoRows() : this.liveRows();
    return source.filter((row) => {
      if (this.filter() === 'pending') return !row.submission;
      if (this.filter() === 'submitted') return row.submission?.status === 'SUBMITTED';
      if (this.filter() === 'graded') return row.submission?.status === 'GRADED' && row.submission.published;
      return true;
    });
  });

  private demoRows() {
    const u = this.auth.currentUser();
    if (!u) return [];
    const enrolledIds = new Set(this.store.getStudentEnrolments(u.id).map((e) => e.courseId));
    return this.store
      .assignments()
      .filter((a) => enrolledIds.has(a.courseId))
      .map((a) => ({
        assignment: a,
        courseTitle: this.store.getCourseById(a.courseId)?.title ?? 'Course',
        submission: this.store.submissions().find((s) => s.assignmentId === a.id && s.studentId === u.id),
      }));
  }

  ngOnInit(): void {
    if (!this.auth.isMockMode()) {
      this.reloadLive();
    }
  }

  private reloadLive(): void {
    forkJoin({
      enrollments: this.enrollmentApi.listMyEnrollments(0, 100),
      submissions: this.assessmentApi.listMySubmissions().pipe(catchError(() => of([]))),
    }).subscribe({
      next: ({ enrollments, submissions }) => {
        const list = extractPageContent(enrollments);
        if (!list.length) {
          this.liveRows.set([]);
          return;
        }
        forkJoin(
          list.map((enr) =>
            this.assessmentApi.listCourseAssignments(enr.courseId).pipe(catchError(() => of([])))
          )
        ).subscribe((assignmentLists) => {
          const rows: { assignment: Assignment; courseTitle: string; submission?: AssignmentSubmission }[] = [];
          list.forEach((enr, idx) => {
            for (const dto of assignmentLists[idx]) {
              const subDto = submissions.find((s) => s.assignmentId === dto.id);
              rows.push({
                assignment: mapAssignmentDto(dto),
                courseTitle: enr.courseTitle,
                submission: subDto ? mapSubmissionDto(subDto, dto.maxMarks) : undefined,
              });
            }
          });
          this.liveRows.set(rows);
        });
      },
      error: (err: unknown) => this.toast.error('Failed to load assignments', parseProblemDetail(err).detail),
    });
  }

  openSubmit(asg: Assignment): void {
    this.selected.set(asg);
    this.form.reset({ fileName: '', notes: '' });
  }

  submitWork(): void {
    const u = this.auth.currentUser();
    const asg = this.selected();
    if (!u || !asg || this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { fileName, notes } = this.form.getRawValue();
    if (!this.auth.isMockMode()) {
      this.assessmentApi
        .submitAssignment(asg.id, { contentUrl: fileName.trim(), contentText: notes.trim(), studentName: u.name })
        .subscribe({
          next: () => {
            this.toast.success('Assignment submitted!', 'Your instructor has been notified.');
            this.selected.set(null);
            this.reloadLive();
          },
          error: (err: unknown) => this.toast.error('Submission failed', parseProblemDetail(err).detail),
        });
      return;
    }
    this.store.submitAssignment(u, asg, fileName.trim(), notes.trim());
    this.toast.success('Assignment submitted!', 'Your instructor has been notified.');
    this.selected.set(null);
  }
}
