import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { extractPageContent, mapCourseDto, parseProblemDetail } from '../../core/mappers/api.mappers';
import { Course } from '../../core/models/lms.models';
import { CourseApiService } from '../../core/services/api/course-api.service';
import { EnrollmentApiService } from '../../core/services/api/enrollment-api.service';
import { AuthService } from '../../core/services/auth.service';
import { LearnSphereStoreService } from '../../core/services/learnsphere-store.service';
import { ToastService } from '../../core/services/toast.service';
import { BarChartComponent, ChartDataPoint, LineChartComponent } from '../../shared/components/charts.component';
import { IconComponent } from '../../shared/components/icon.component';
import { StatCardComponent } from '../../shared/components/stat-card.component';

@Component({
  selector: 'ls-instructor-overview',
  standalone: true,
  imports: [RouterLink, StatCardComponent, BarChartComponent, LineChartComponent, IconComponent],
  template: `
    <div class="ls-page-header">
      <div>
        <h1 class="ls-page-title">Instructor Studio — {{ auth.currentUser()?.name }}</h1>
        <p class="ls-page-subtitle">Monitor enrolments, course completion rates, pending submissions, and learner ratings.</p>
      </div>
      <div class="ls-header-actions">
        <a routerLink="/instructor/curriculum" class="ls-btn ls-btn-secondary ls-btn-sm">
          <ls-icon name="layers" [size]="15" /> Manage Lessons
        </a>
        <a routerLink="/instructor/courses/new" class="ls-btn ls-btn-primary ls-btn-sm">
          <ls-icon name="plus" [size]="15" /> Create Course
        </a>
      </div>
    </div>

    <div class="ls-grid ls-grid-4 ls-mb-6">
      <ls-stat-card label="Total Courses" [value]="myCourses().length" icon="book-open" tone="indigo" [hint]="publishedCount() + ' published'" />
      <ls-stat-card label="Total Students" [value]="totalStudents().toLocaleString()" icon="users" tone="blue" trend="+14%" hint="this month" />
      <ls-stat-card label="Avg Completion" [value]="avgCompletion() + '%'" icon="check-circle" tone="success" />
      <ls-stat-card label="Average Rating" [value]="avgRating()" icon="star" tone="warning" hint="Across active courses" />
    </div>

    <div class="ls-grid ls-grid-2 ls-mb-6">
      <div class="ls-card">
        <div class="ls-card-header">
          <div>
            <h2 class="ls-card-title">{{ auth.isMockMode() ? 'Monthly Enrolment Trend' : 'Enrolled Students per Course' }}</h2>
            <p class="ls-card-subtitle">{{ auth.isMockMode() ? 'Learner registrations across your published catalog' : 'Live student counts across your authored courses' }}</p>
          </div>
        </div>
        <div class="ls-card-pad">
          @if (auth.isMockMode()) {
            <ls-line-chart [data]="enrolmentTrend" color="#2563eb" [height]="225" />
          } @else if (studentCountChart().length) {
            <ls-bar-chart [data]="studentCountChart()" color="#2563eb" [height]="225" />
          } @else {
            <p class="ls-text-sm ls-text-muted">Create and publish a course to track enrollments.</p>
          }
        </div>
      </div>

      <div class="ls-card">
        <div class="ls-card-header">
          <div>
            <h2 class="ls-card-title">Course Completion Rates (%)</h2>
            <p class="ls-card-subtitle">Performance by published course</p>
          </div>
        </div>
        <div class="ls-card-pad">
          <ls-bar-chart [data]="completionChart()" suffix="%" color="#3730a3" [height]="225" />
        </div>
      </div>
    </div>

    <div class="ls-grid ls-grid-2-1">
      <div class="ls-card">
        <div class="ls-card-header">
          <h2 class="ls-card-title">Your Courses Snapshot</h2>
          <a routerLink="/instructor/courses" class="ls-text-xs ls-font-bold" style="color:var(--ls-indigo-700)">Manage All</a>
        </div>
        <div class="ls-table-wrap">
          <table class="ls-table">
            <thead>
              <tr>
                <th>Course</th>
                <th>Status</th>
                <th>Students</th>
                <th>Rating</th>
              </tr>
            </thead>
            <tbody>
              @for (c of myCourses().slice(0, 5); track c.id) {
                <tr>
                  <td class="ls-font-semibold ls-text-primary">{{ c.title }}</td>
                  <td>
                    <span class="ls-badge" [class]="statusBadge(c.status)">{{ formatStatus(c.status) }}</span>
                  </td>
                  <td>{{ c.enrolledCount.toLocaleString() }}</td>
                  <td>{{ c.rating > 0 ? '★ ' + c.rating.toFixed(1) : '—' }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <div class="ls-card">
        <div class="ls-card-header">
          <h2 class="ls-card-title">Submissions Queue</h2>
          <a routerLink="/instructor/submissions" class="ls-text-xs ls-font-bold" style="color:var(--ls-indigo-700)">Review</a>
        </div>
        <div class="ls-card-pad ls-flex-col ls-gap-3">
          @for (sub of pendingSubmissions(); track sub.id) {
            <div class="ls-sub-item">
              <div class="ls-font-semibold ls-text-sm ls-text-primary">{{ sub.studentName }}</div>
              <div class="ls-text-xs ls-text-muted">{{ sub.fileName }}</div>
              <div class="ls-flex ls-justify-between ls-items-center ls-mt-2">
                <span class="ls-badge ls-badge-warning">Awaiting Grade</span>
                <a routerLink="/instructor/submissions" class="ls-text-xs ls-font-bold" style="color:var(--ls-indigo-700)">Grade →</a>
              </div>
            </div>
          } @empty {
            <p class="ls-text-sm ls-text-muted">All submissions have been graded!</p>
          }
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .ls-sub-item {
        padding: 12px; border-radius: 10px; border: 1px solid var(--ls-border); background: var(--ls-surface-muted);
      }
    `,
  ],
})
export class InstructorOverviewComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly store = inject(LearnSphereStoreService);
  private readonly courseApi = inject(CourseApiService);
  private readonly enrollmentApi = inject(EnrollmentApiService);
  private readonly toast = inject(ToastService);

  private readonly liveCourses = signal<Course[]>([]);
  private readonly liveUniqueStudents = signal(0);
  private readonly liveAvgCompletion = signal(0);

  readonly enrolmentTrend: ChartDataPoint[] = [
    { label: 'Jul', value: 420 },
    { label: 'Aug', value: 580 },
    { label: 'Sep', value: 640 },
    { label: 'Oct', value: 790 },
    { label: 'Nov', value: 860 },
    { label: 'Dec', value: 1020 },
  ];

  readonly myCourses = computed(() => {
    if (!this.auth.isMockMode()) return this.liveCourses();
    const u = this.auth.currentUser();
    return u ? this.store.courses().filter((c) => c.instructorId === u.id) : [];
  });

  readonly publishedCount = computed(() => this.myCourses().filter((c) => c.status === 'PUBLISHED').length);
  readonly totalStudents = computed(() =>
    this.auth.isMockMode()
      ? this.myCourses().reduce((acc, c) => acc + c.enrolledCount, 0)
      : this.liveUniqueStudents()
  );

  readonly avgCompletion = computed(() => {
    if (!this.auth.isMockMode()) return Math.round(this.liveAvgCompletion());
    const pub = this.myCourses().filter((c) => c.status === 'PUBLISHED');
    if (!pub.length) return 0;
    return Math.round(pub.reduce((acc, c) => acc + c.completionRate, 0) / pub.length);
  });

  readonly avgRating = computed(() => {
    const rated = this.myCourses().filter((c) => c.rating > 0);
    if (!rated.length) return 'New';
    return (rated.reduce((acc, c) => acc + c.rating, 0) / rated.length).toFixed(1) + ' ★';
  });

  readonly studentCountChart = computed<ChartDataPoint[]>(() =>
    this.myCourses().slice(0, 8).map((c) => ({
      label: c.title.split(' ').slice(0, 2).join(' '),
      value: c.enrolledCount,
    }))
  );

  readonly completionChart = computed<ChartDataPoint[]>(() =>
    this.myCourses()
      .filter((c) => c.status === 'PUBLISHED')
      .map((c) => ({
        label: c.title.split(' ').slice(0, 2).join(' '),
        value: c.completionRate,
      }))
  );

  readonly pendingSubmissions = computed(() => {
    if (!this.auth.isMockMode()) return [];
    const ids = new Set(this.myCourses().map((c) => c.id));
    return this.store.submissions().filter((s) => ids.has(s.courseId) && s.status === 'SUBMITTED');
  });

  ngOnInit(): void {
    if (this.auth.isMockMode()) return;
    forkJoin({
      courses: this.courseApi.listMyCourses(0, 100),
      analytics: this.enrollmentApi.getInstructorAnalytics().pipe(catchError(() => of(null))),
    }).subscribe({
      next: ({ courses, analytics }) => {
        const mapped = extractPageContent(courses).map((c) => mapCourseDto(c));
        this.liveCourses.set(mapped);
        if (analytics) {
          this.liveUniqueStudents.set(analytics.uniqueStudents ?? 0);
          this.liveAvgCompletion.set(Number(analytics.averageProgressPercent ?? 0));
        } else {
          this.liveUniqueStudents.set(mapped.reduce((acc, c) => acc + c.enrolledCount, 0));
        }
      },
      error: (err: unknown) => this.toast.error('Failed to load instructor overview', parseProblemDetail(err).detail),
    });
  }

  statusBadge(status: string): string {
    switch (status) {
      case 'PUBLISHED': return 'ls-badge-success';
      case 'PENDING_APPROVAL': return 'ls-badge-warning';
      case 'REJECTED': return 'ls-badge-danger';
      default: return 'ls-badge-neutral';
    }
  }

  formatStatus(status: string): string {
    return status.replace('_', ' ');
  }
}
