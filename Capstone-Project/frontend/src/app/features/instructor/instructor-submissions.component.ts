import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { extractPageContent, mapSubmissionDto, parseProblemDetail } from '../../core/mappers/api.mappers';
import { AssignmentSubmission } from '../../core/models/lms.models';
import { AssessmentApiService } from '../../core/services/api/assessment-api.service';
import { CourseApiService } from '../../core/services/api/course-api.service';
import { AuthService } from '../../core/services/auth.service';
import { LearnSphereStoreService } from '../../core/services/learnsphere-store.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon.component';

@Component({
  selector: 'ls-instructor-submissions',
  standalone: true,
  imports: [FormsModule, ReactiveFormsModule, IconComponent],
  template: `
    <div class="ls-page-header">
      <div>
        <h1 class="ls-page-title">Student Submissions</h1>
        <p class="ls-page-subtitle">Review learner work, assign marks, write feedback, and publish results.</p>
      </div>
      <div class="ls-tabs">
        <button type="button" class="ls-tab" [class.active]="statusFilter() === ''" (click)="statusFilter.set('')">All</button>
        <button type="button" class="ls-tab" [class.active]="statusFilter() === 'SUBMITTED'" (click)="statusFilter.set('SUBMITTED')">Pending Review</button>
        <button type="button" class="ls-tab" [class.active]="statusFilter() === 'GRADED'" (click)="statusFilter.set('GRADED')">Graded</button>
      </div>
    </div>

    <div class="ls-card">
      <div class="ls-table-wrap">
        <table class="ls-table">
          <thead>
            <tr>
              <th>Student</th>
              <th>Assignment</th>
              <th>File / Link</th>
              <th>Submitted</th>
              <th>Score</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            @for (sub of rows(); track sub.id) {
              <tr>
                <td class="ls-font-semibold ls-text-primary">{{ sub.studentName }}</td>
                <td>{{ assignmentTitle(sub.assignmentId) }}</td>
                <td class="ls-text-xs ls-text-muted">{{ sub.fileName }}</td>
                <td>{{ sub.submittedAt.slice(0, 10) }}</td>
                <td class="ls-font-bold">{{ sub.score !== undefined ? sub.score + ' / ' + sub.maxPoints : '—' }}</td>
                <td>
                  <span class="ls-badge" [class]="sub.status === 'GRADED' ? (sub.published ? 'ls-badge-success' : 'ls-badge-primary') : 'ls-badge-warning'">
                    {{ sub.status === 'GRADED' ? (sub.published ? 'Published' : 'Draft Grade') : 'Needs Review' }}
                  </span>
                </td>
                <td>
                  <button type="button" class="ls-btn ls-btn-primary ls-btn-sm" (click)="openGrade(sub)">
                    {{ sub.status === 'GRADED' ? 'Edit Grade' : 'Review & Grade' }}
                  </button>
                </td>
              </tr>
            } @empty {
              <tr><td colspan="7" style="text-align:center; padding:32px" class="ls-text-muted">No submissions match this filter.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>

    @if (active(); as sub) {
      <div class="ls-modal-backdrop" (click)="active.set(null)">
        <div class="ls-modal" (click)="$event.stopPropagation()">
          <div class="ls-modal-header">
            <div>
              <h3 class="ls-card-title">Evaluate Submission</h3>
              <p class="ls-card-subtitle">{{ sub.studentName }} · {{ sub.fileName }}</p>
            </div>
            <button type="button" class="ls-btn-icon" (click)="active.set(null)"><ls-icon name="x" [size]="19" /></button>
          </div>
          <form [formGroup]="form">
            <div class="ls-modal-body ls-flex-col ls-gap-4">
              <div class="ls-alert ls-alert-info">
                <ls-icon name="file-text" [size]="17" />
                <div><strong>Student Notes:</strong> {{ sub.notes }}</div>
              </div>
              <div class="ls-form-group" style="max-width:200px">
                <label class="ls-label">Score (out of {{ sub.maxPoints }})</label>
                <input type="number" class="ls-input" formControlName="score" [max]="sub.maxPoints" min="0" />
              </div>
              <div class="ls-form-group">
                <label class="ls-label">Feedback</label>
                <textarea class="ls-textarea" rows="4" formControlName="feedback" placeholder="Write constructive evaluation comments..."></textarea>
              </div>
            </div>
            <div class="ls-modal-footer">
              <button type="button" class="ls-btn ls-btn-secondary" (click)="saveGrade(false)">Save Draft Grade</button>
              <button type="button" class="ls-btn ls-btn-primary" (click)="saveGrade(true)">Publish Result to Student</button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
})
export class InstructorSubmissionsComponent implements OnInit {
  private readonly store = inject(LearnSphereStoreService);
  private readonly auth = inject(AuthService);
  private readonly courseApi = inject(CourseApiService);
  private readonly assessmentApi = inject(AssessmentApiService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);

  readonly statusFilter = signal('');
  readonly active = signal<AssignmentSubmission | null>(null);
  private readonly liveRows = signal<AssignmentSubmission[]>([]);
  private readonly liveAssignmentTitles = signal<Record<string, string>>({});

  readonly form = this.fb.nonNullable.group({
    score: [90, [Validators.required, Validators.min(0)]],
    feedback: ['', Validators.required],
  });

  readonly myCourseIds = computed(() => {
    const u = this.auth.currentUser();
    if (!u) return new Set<string>();
    return new Set(this.store.courses().filter((c) => c.instructorId === u.id).map((c) => c.id));
  });

  readonly rows = computed(() => {
    if (!this.auth.isMockMode()) {
      return this.liveRows().filter((s) => !this.statusFilter() || s.status === this.statusFilter());
    }
    const ids = this.myCourseIds();
    return this.store
      .submissions()
      .filter((s) => ids.has(s.courseId) && (!this.statusFilter() || s.status === this.statusFilter()));
  });

  ngOnInit(): void {
    if (!this.auth.isMockMode()) {
      this.reloadLive();
    }
  }

  private reloadLive(): void {
    this.courseApi.listMyCourses(0, 100).subscribe({
      next: (page) => {
        const courses = extractPageContent(page);
        if (!courses.length) {
          this.liveRows.set([]);
          return;
        }
        forkJoin(
          courses.map((c) => this.assessmentApi.listCourseAssignments(c.id).pipe(catchError(() => of([]))))
        ).subscribe((asgLists) => {
          const allAsgs = asgLists.flat();
          const titles: Record<string, string> = {};
          for (const a of allAsgs) titles[a.id] = a.title;
          this.liveAssignmentTitles.set(titles);
          if (!allAsgs.length) {
            this.liveRows.set([]);
            return;
          }
          forkJoin(
            allAsgs.map((a) => this.assessmentApi.listAssignmentSubmissions(a.id).pipe(catchError(() => of([]))))
          ).subscribe((subLists) => {
            const subs: AssignmentSubmission[] = [];
            allAsgs.forEach((a, idx) => {
              for (const s of subLists[idx]) {
                subs.push(mapSubmissionDto(s, a.maxMarks));
              }
            });
            this.liveRows.set(subs);
          });
        });
      },
      error: (err: unknown) => this.toast.error('Failed to load submissions', parseProblemDetail(err).detail),
    });
  }

  assignmentTitle(id: string): string {
    if (!this.auth.isMockMode()) return this.liveAssignmentTitles()[id] ?? 'Assignment';
    return this.store.assignments().find((a) => a.id === id)?.title ?? 'Assignment';
  }

  openGrade(sub: AssignmentSubmission): void {
    this.active.set(sub);
    this.form.reset({ score: sub.score ?? 88, feedback: sub.feedback ?? '' });
  }

  saveGrade(publish: boolean): void {
    const u = this.auth.currentUser();
    const sub = this.active();
    if (!u || !sub || this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { score, feedback } = this.form.getRawValue();
    const clampedScore = Math.min(sub.maxPoints, Number(score));
    if (!this.auth.isMockMode()) {
      this.assessmentApi
        .gradeSubmission(sub.id, { marks: clampedScore, feedback: feedback.trim(), published: publish })
        .subscribe({
          next: () => {
            this.toast.success(publish ? 'Result published!' : 'Draft grade saved', `${sub.studentName}: ${clampedScore}/${sub.maxPoints}`);
            this.active.set(null);
            this.reloadLive();
          },
          error: (err: unknown) => this.toast.error('Grading failed', parseProblemDetail(err).detail),
        });
      return;
    }
    this.store.gradeSubmission(u, sub.id, clampedScore, feedback.trim(), publish);
    this.toast.success(publish ? 'Result published!' : 'Draft grade saved', `${sub.studentName}: ${score}/${sub.maxPoints}`);
    this.active.set(null);
  }
}
