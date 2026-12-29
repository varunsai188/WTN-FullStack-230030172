import { Component, computed, inject, OnInit, signal } from '@angular/core';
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
  selector: 'ls-instructor-marks',
  standalone: true,
  imports: [IconComponent],
  template: `
    <div class="ls-page-header">
      <div>
        <h1 class="ls-page-title">Marks Management</h1>
        <p class="ls-page-subtitle">Control grade visibility and export evaluation records as CSV.</p>
      </div>
      <button type="button" class="ls-btn ls-btn-secondary ls-btn-sm" (click)="exportCsv()">
        <ls-icon name="download" [size]="15" /> Export CSV
      </button>
    </div>

    <div class="ls-card">
      <div class="ls-table-wrap">
        <table class="ls-table">
          <thead>
            <tr>
              <th>Student</th>
              <th>Course</th>
              <th>Assessment</th>
              <th>Score</th>
              <th>Visibility</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            @for (sub of graded(); track sub.id) {
              <tr>
                <td class="ls-font-semibold ls-text-primary">{{ sub.studentName }}</td>
                <td>{{ courseTitle(sub.courseId) }}</td>
                <td>{{ assignmentTitle(sub.assignmentId) }}</td>
                <td class="ls-font-bold">{{ sub.score !== undefined ? sub.score + ' / ' + sub.maxPoints : 'Pending' }}</td>
                <td>
                  <span class="ls-badge" [class]="sub.published ? 'ls-badge-success' : 'ls-badge-neutral'">
                    {{ sub.published ? 'Published' : 'Hidden' }}
                  </span>
                </td>
                <td>
                  <button type="button" class="ls-btn ls-btn-soft ls-btn-sm" (click)="toggle(sub.id)">
                    {{ sub.published ? 'Unpublish' : 'Publish' }}
                  </button>
                </td>
              </tr>
            } @empty {
              <tr><td colspan="6" style="text-align:center; padding:32px" class="ls-text-muted">No submissions recorded for your courses yet.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
})
export class InstructorMarksComponent implements OnInit {
  private readonly store = inject(LearnSphereStoreService);
  private readonly auth = inject(AuthService);
  private readonly courseApi = inject(CourseApiService);
  private readonly assessmentApi = inject(AssessmentApiService);
  private readonly toast = inject(ToastService);

  private readonly liveSubmissions = signal<AssignmentSubmission[]>([]);
  private readonly liveCourseTitles = signal<Record<string, string>>({});
  private readonly liveAsgTitles = signal<Record<string, string>>({});

  readonly graded = computed(() => {
    if (!this.auth.isMockMode()) return this.liveSubmissions();
    const u = this.auth.currentUser();
    if (!u) return [];
    const myCourseIds = new Set(
      this.store.courses().filter((c) => c.instructorId === u.id).map((c) => c.id)
    );
    return this.store.submissions().filter((s) => myCourseIds.has(s.courseId));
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
        const cTitles: Record<string, string> = {};
        for (const c of courses) cTitles[c.id] = c.title;
        this.liveCourseTitles.set(cTitles);
        if (!courses.length) {
          this.liveSubmissions.set([]);
          return;
        }
        forkJoin(
          courses.map((c) => this.assessmentApi.listCourseAssignments(c.id).pipe(catchError(() => of([]))))
        ).subscribe((asgLists) => {
          const allAsgs = asgLists.flat();
          const aTitles: Record<string, string> = {};
          for (const a of allAsgs) aTitles[a.id] = a.title;
          this.liveAsgTitles.set(aTitles);
          if (!allAsgs.length) {
            this.liveSubmissions.set([]);
            return;
          }
          forkJoin(
            allAsgs.map((a) => this.assessmentApi.listAssignmentSubmissions(a.id).pipe(catchError(() => of([]))))
          ).subscribe((subLists) => {
            const subs: AssignmentSubmission[] = [];
            allAsgs.forEach((a, idx) => {
              for (const s of subLists[idx]) subs.push(mapSubmissionDto(s, a.maxMarks));
            });
            this.liveSubmissions.set(subs);
          });
        });
      },
      error: (err: unknown) => this.toast.error('Failed to load marks', parseProblemDetail(err).detail),
    });
  }

  courseTitle(id: string): string {
    if (!this.auth.isMockMode()) return this.liveCourseTitles()[id] ?? 'Course';
    return this.store.getCourseById(id)?.title ?? 'Course';
  }

  assignmentTitle(id: string): string {
    if (!this.auth.isMockMode()) return this.liveAsgTitles()[id] ?? 'Assignment';
    return this.store.assignments().find((a) => a.id === id)?.title ?? 'Assignment';
  }

  toggle(id: string): void {
    if (!this.auth.isMockMode()) {
      const sub = this.liveSubmissions().find((s) => s.id === id);
      if (!sub || sub.score === undefined) {
        this.toast.warning('Grade required', 'Assign a numeric score before publishing.');
        return;
      }
      this.assessmentApi
        .gradeSubmission(sub.id, { marks: sub.score, feedback: sub.feedback, published: !sub.published })
        .subscribe({
          next: () => {
            this.toast.success('Result visibility updated');
            this.reloadLive();
          },
          error: (err: unknown) => this.toast.error('Update failed', parseProblemDetail(err).detail),
        });
      return;
    }
    this.store.toggleSubmissionPublish(id);
    this.toast.success('Result visibility updated');
  }

  exportCsv(): void {
    if (!this.auth.isMockMode()) {
      const firstCourseId = Object.keys(this.liveCourseTitles())[0];
      if (!firstCourseId) return;
      this.assessmentApi.exportGradesCsv(firstCourseId).subscribe({
        next: (blob) => {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `grades-${firstCourseId}.csv`;
          a.click();
          URL.revokeObjectURL(url);
          this.toast.success('Exported grades CSV');
        },
        error: (err: unknown) => this.toast.error('CSV export failed', parseProblemDetail(err).detail),
      });
      return;
    }
    const header = 'Student,Course,Assessment,Score,MaxPoints,Published\n';
    const body = this.graded()
      .map((s) => `"${s.studentName}","${this.courseTitle(s.courseId)}","${this.assignmentTitle(s.assignmentId)}",${s.score ?? ''},${s.maxPoints},${s.published}`)
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'learnsphere-marks.csv';
    a.click();
    URL.revokeObjectURL(url);
    this.toast.success('Exported learnsphere-marks.csv');
  }
}
