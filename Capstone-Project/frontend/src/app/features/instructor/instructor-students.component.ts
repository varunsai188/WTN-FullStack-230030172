import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { extractPageContent, parseProblemDetail } from '../../core/mappers/api.mappers';
import { CourseApiService } from '../../core/services/api/course-api.service';
import { EnrollmentApiService } from '../../core/services/api/enrollment-api.service';
import { AuthService } from '../../core/services/auth.service';
import { LearnSphereStoreService } from '../../core/services/learnsphere-store.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon.component';

@Component({
  selector: 'ls-instructor-students',
  standalone: true,
  imports: [FormsModule, IconComponent],
  template: `
    <div class="ls-page-header">
      <div>
        <h1 class="ls-page-title">Student Progress Monitor</h1>
        <p class="ls-page-subtitle">Track enrolment progress, study hours, and completion status across learners.</p>
      </div>
    </div>

    <div class="ls-card">
      <div class="ls-toolbar">
        <div class="ls-input-wrap ls-search-box">
          <span class="ls-input-icon"><ls-icon name="search" [size]="16" /></span>
          <input type="text" class="ls-input" [ngModel]="query()" (ngModelChange)="query.set($event)" placeholder="Search student or course..." />
        </div>
      </div>

      <div class="ls-table-wrap">
        <table class="ls-table">
          <thead>
            <tr>
              <th>Student</th>
              <th>Course</th>
              <th>Enrolled</th>
              <th>Hours</th>
              <th style="min-width:180px">Progress</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            @for (row of rows(); track row.id) {
              <tr>
                <td>
                  <div class="ls-font-semibold ls-text-primary">{{ row.studentName }}</div>
                  <div class="ls-text-xs ls-text-muted">{{ row.studentEmail }}</div>
                </td>
                <td>{{ row.courseTitle }}</td>
                <td>{{ row.enrolledAt }}</td>
                <td>{{ row.hours }}h</td>
                <td>
                  <div class="ls-flex ls-items-center ls-gap-2">
                    <div class="ls-progress ls-progress-sm" style="flex:1">
                      <div class="ls-progress-fill" [class.success]="row.pct === 100" [style.width.%]="row.pct"></div>
                    </div>
                    <span class="ls-text-xs ls-font-bold">{{ row.pct }}%</span>
                  </div>
                </td>
                <td>
                  <span class="ls-badge" [class]="row.status === 'COMPLETED' ? 'ls-badge-success' : 'ls-badge-primary'">
                    {{ row.status }}
                  </span>
                </td>
              </tr>
            } @empty {
              <tr><td colspan="6" style="text-align:center; padding:32px" class="ls-text-muted">No enrolled students match your courses or search.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
})
export class InstructorStudentsComponent implements OnInit {
  private readonly store = inject(LearnSphereStoreService);
  private readonly auth = inject(AuthService);
  private readonly courseApi = inject(CourseApiService);
  private readonly enrollmentApi = inject(EnrollmentApiService);
  private readonly toast = inject(ToastService);
  readonly query = signal('');
  private readonly liveRows = signal<{ id: string; studentName: string; studentEmail: string; courseTitle: string; enrolledAt: string; hours: number; pct: number; status: string }[]>([]);

  readonly rows = computed(() => {
    const q = this.query().trim().toLowerCase();
    if (!this.auth.isMockMode()) {
      return this.liveRows().filter((r) => !q || `${r.studentName} ${r.courseTitle}`.toLowerCase().includes(q));
    }
    const u = this.auth.currentUser();
    if (!u) return [];
    const myCourseIds = new Set(
      this.store.courses().filter((c) => c.instructorId === u.id).map((c) => c.id)
    );
    return this.store
      .enrolments()
      .filter((e) => myCourseIds.has(e.courseId))
      .map((e) => {
        const student = this.store.getUserById(e.studentId);
        const course = this.store.getCourseById(e.courseId);
        return {
          id: e.id,
          studentName: student?.name ?? 'Student',
          studentEmail: student?.email ?? '',
          courseTitle: course?.title ?? 'Course',
          enrolledAt: e.enrolledAt,
          hours: e.hoursSpent,
          pct: e.progressPercent,
          status: e.status,
        };
      })
      .filter((r) => !q || `${r.studentName} ${r.courseTitle}`.toLowerCase().includes(q));
  });

  ngOnInit(): void {
    if (this.auth.isMockMode()) return;
    this.courseApi.listMyCourses(0, 100).subscribe({
      next: (page) => {
        const courses = extractPageContent(page);
        if (!courses.length) {
          this.liveRows.set([]);
          return;
        }
        forkJoin(
          courses.map((c) => this.enrollmentApi.listByCourse(c.id, 0, 100).pipe(catchError(() => of(null))))
        ).subscribe((enrPages) => {
          const all: { id: string; studentName: string; studentEmail: string; courseTitle: string; enrolledAt: string; hours: number; pct: number; status: string }[] = [];
          for (const p of enrPages) {
            if (!p) continue;
            for (const e of extractPageContent(p)) {
              all.push({
                id: e.id,
                studentName: e.studentId,
                studentEmail: '',
                courseTitle: e.courseTitle,
                enrolledAt: e.enrolledAt.slice(0, 10),
                hours: Number(e.hoursSpent ?? 0),
                pct: Number(e.progressPercent ?? 0),
                status: e.status,
              });
            }
          }
          this.liveRows.set(all);
        });
      },
      error: (err: unknown) => this.toast.error('Failed to load enrollments', parseProblemDetail(err).detail),
    });
  }
}
