import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { extractPageContent, parseProblemDetail } from '../../core/mappers/api.mappers';
import { EnrollmentApiService } from '../../core/services/api/enrollment-api.service';
import { AuthService } from '../../core/services/auth.service';
import { LearnSphereStoreService } from '../../core/services/learnsphere-store.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon.component';

@Component({
  selector: 'ls-admin-enrolments',
  standalone: true,
  imports: [FormsModule, IconComponent],
  template: `
    <div class="ls-page-header">
      <div>
        <h1 class="ls-page-title">Enrolment Management</h1>
        <p class="ls-page-subtitle">Monitor active and completed learner enrolments across all courses.</p>
      </div>
      <button type="button" class="ls-btn ls-btn-secondary ls-btn-sm" (click)="exportCsv()">
        <ls-icon name="download" [size]="15" /> Export CSV
      </button>
    </div>

    <div class="ls-card">
      <div class="ls-toolbar">
        <div class="ls-input-wrap ls-search-box">
          <span class="ls-input-icon"><ls-icon name="search" [size]="16" /></span>
          <input type="text" class="ls-input" [ngModel]="query()" (ngModelChange)="query.set($event); page.set(1)" placeholder="Search learner or course..." />
        </div>
        <select class="ls-select" style="width:auto" [ngModel]="status()" (ngModelChange)="status.set($event); page.set(1)">
          <option value="">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="COMPLETED">Completed</option>
        </select>
      </div>

      <div class="ls-table-wrap">
        <table class="ls-table">
          <thead>
            <tr>
              <th>Student</th>
              <th>Course</th>
              <th>Enrolled On</th>
              <th>Hours</th>
              <th style="min-width:170px">Progress</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            @for (row of paged(); track row.id) {
              <tr>
                <td class="ls-font-semibold ls-text-primary">{{ row.studentName }}</td>
                <td>{{ row.courseTitle }}</td>
                <td>{{ row.enrolledAt }}</td>
                <td>{{ row.hours }}h</td>
                <td>
                  <div class="ls-flex ls-items-center ls-gap-2">
                    <div class="ls-progress ls-progress-sm" style="flex:1"><div class="ls-progress-fill" [class.success]="row.pct === 100" [style.width.%]="row.pct"></div></div>
                    <span class="ls-text-xs ls-font-bold">{{ row.pct }}%</span>
                  </div>
                </td>
                <td><span class="ls-badge" [class]="row.status === 'COMPLETED' ? 'ls-badge-success' : 'ls-badge-primary'">{{ row.status }}</span></td>
              </tr>
            } @empty {
              <tr><td colspan="6" style="text-align:center; padding:32px" class="ls-text-muted">No enrolments match your filters.</td></tr>
            }
          </tbody>
        </table>
      </div>

      <div class="ls-pagination">
        <span>Showing {{ paged().length }} of {{ rows().length }} enrolments</span>
        <div class="ls-pagination-btns">
          <button type="button" class="ls-page-btn" [disabled]="page() <= 1" (click)="page.set(page() - 1)">Prev</button>
          <span class="ls-page-btn active">{{ page() }} / {{ totalPages() }}</span>
          <button type="button" class="ls-page-btn" [disabled]="page() >= totalPages()" (click)="page.set(page() + 1)">Next</button>
        </div>
      </div>
    </div>
  `,
})
export class AdminEnrolmentsComponent implements OnInit {
  private readonly store = inject(LearnSphereStoreService);
  private readonly auth = inject(AuthService);
  private readonly enrollmentApi = inject(EnrollmentApiService);
  private readonly toast = inject(ToastService);

  readonly query = signal('');
  readonly status = signal('');
  readonly page = signal(1);
  readonly pageSize = 6;
  private readonly liveRows = signal<{ id: string; studentName: string; courseTitle: string; enrolledAt: string; hours: number; pct: number; status: string }[]>([]);

  readonly rows = computed(() => {
    const q = this.query().trim().toLowerCase();
    const source = this.auth.isMockMode()
      ? this.store.enrolments().map((e) => ({
          id: e.id,
          studentName: this.store.getUserById(e.studentId)?.name ?? 'Student',
          courseTitle: this.store.getCourseById(e.courseId)?.title ?? 'Course',
          enrolledAt: e.enrolledAt,
          hours: e.hoursSpent,
          pct: e.progressPercent,
          status: e.status,
        }))
      : this.liveRows();
    return source.filter((r) => {
      if (this.status() && r.status !== this.status()) return false;
      if (q && !`${r.studentName} ${r.courseTitle}`.toLowerCase().includes(q)) return false;
      return true;
    });
  });

  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.rows().length / this.pageSize)));
  readonly paged = computed(() => {
    const start = (this.page() - 1) * this.pageSize;
    return this.rows().slice(start, start + this.pageSize);
  });

  ngOnInit(): void {
    if (this.auth.isMockMode()) return;
    this.enrollmentApi.listAll(0, 100).subscribe({
      next: (res) => {
        this.liveRows.set(
          extractPageContent(res).map((e) => ({
            id: e.id,
            studentName: e.studentId,
            courseTitle: e.courseTitle,
            enrolledAt: e.enrolledAt.slice(0, 10),
            hours: Number(e.hoursSpent ?? 0),
            pct: Number(e.progressPercent ?? 0),
            status: e.status,
          }))
        );
      },
      error: (err: unknown) => this.toast.error('Failed to load enrollments', parseProblemDetail(err).detail),
    });
  }

  exportCsv(): void {
    if (!this.auth.isMockMode()) {
      this.enrollmentApi.exportEnrollmentsCsv().subscribe({
        next: (blob) => {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = 'learnsphere-enrollments.csv';
          a.click();
          URL.revokeObjectURL(url);
          this.toast.success('Exported learnsphere-enrollments.csv');
        },
        error: (err: unknown) => this.toast.error('CSV export failed', parseProblemDetail(err).detail),
      });
      return;
    }
    const header = 'Student,Course,EnrolledOn,Hours,Progress,Status\n';
    const body = this.rows()
      .map((r) => `"${r.studentName}","${r.courseTitle}",${r.enrolledAt},${r.hours},${r.pct}%,${r.status}`)
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'learnsphere-enrolments.csv';
    a.click();
    URL.revokeObjectURL(url);
    this.toast.success('Exported learnsphere-enrolments.csv');
  }
}
