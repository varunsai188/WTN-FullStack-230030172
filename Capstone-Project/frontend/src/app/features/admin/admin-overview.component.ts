import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { extractPageContent, mapCategoryDto, mapCourseDto, parseProblemDetail } from '../../core/mappers/api.mappers';
import { Category, Course } from '../../core/models/lms.models';
import { CourseApiService } from '../../core/services/api/course-api.service';
import { EnrollmentApiService } from '../../core/services/api/enrollment-api.service';
import { UserApiService } from '../../core/services/api/user-api.service';
import { AuthService } from '../../core/services/auth.service';
import { LearnSphereStoreService } from '../../core/services/learnsphere-store.service';
import { ToastService } from '../../core/services/toast.service';
import { BarChartComponent, ChartDataPoint, DonutChartComponent, LineChartComponent } from '../../shared/components/charts.component';
import { IconComponent } from '../../shared/components/icon.component';
import { StatCardComponent } from '../../shared/components/stat-card.component';

@Component({
  selector: 'ls-admin-overview',
  standalone: true,
  imports: [RouterLink, StatCardComponent, LineChartComponent, BarChartComponent, DonutChartComponent, IconComponent],
  template: `
    <div class="ls-page-header">
      <div>
        <h1 class="ls-page-title">Administration Overview</h1>
        <p class="ls-page-subtitle">Platform health, enrolment analytics, course governance, and live activity logs.</p>
      </div>
      <div class="ls-header-actions">
        <a routerLink="/admin/approvals" class="ls-btn ls-btn-secondary ls-btn-sm">
          <ls-icon name="shield-check" [size]="15" /> Approvals ({{ pendingApprovals().length }})
        </a>
        <a routerLink="/admin/announcements" class="ls-btn ls-btn-primary ls-btn-sm">
          <ls-icon name="megaphone" [size]="15" /> Publish Announcement
        </a>
      </div>
    </div>

    <div class="ls-grid ls-grid-4 ls-mb-6">
      <ls-stat-card label="Registered Users" [value]="totalUsers()" icon="users" tone="indigo" [hint]="studentCount() + ' students · ' + instructorCount() + ' instructors'" />
      <ls-stat-card label="Total Courses" [value]="totalCourses()" icon="book-open" tone="blue" [hint]="publishedCount() + ' published'" />
      <ls-stat-card label="Total Enrolments" [value]="totalPlatformEnrolments().toLocaleString()" icon="trending-up" tone="success" [hint]="auth.isMockMode() ? 'vs last quarter' : 'From live analytics'" />
      <ls-stat-card label="Pending Approvals" [value]="pendingApprovals().length" icon="shield-check" tone="warning" hint="Awaiting review" />
    </div>

    <div class="ls-grid ls-grid-2-1 ls-mb-6">
      <div class="ls-card">
        <div class="ls-card-header">
          <div>
            <h2 class="ls-card-title">{{ auth.isMockMode() ? 'Monthly User Activity' : 'Category Distribution' }}</h2>
            <p class="ls-card-subtitle">{{ auth.isMockMode() ? 'Active learners engaging with lessons and assessments' : 'Live courses grouped by category' }}</p>
          </div>
          @if (auth.isMockMode()) {
            <span class="ls-badge ls-badge-success">+22.4% YoY</span>
          }
        </div>
        <div class="ls-card-pad">
          @if (auth.isMockMode()) {
            <ls-line-chart [data]="activityTrend" color="#3730a3" [height]="230" />
          } @else {
            <ls-bar-chart [data]="categoryEnrolments()" color="#3730a3" [height]="230" />
          }
        </div>
      </div>

      <div class="ls-card">
        <div class="ls-card-header">
          <h2 class="ls-card-title">Course Status Mix</h2>
        </div>
        <div class="ls-card-pad">
          <ls-donut-chart [data]="statusMix()" [centerValue]="'' + totalCourses()" centerLabel="Courses" />
        </div>
      </div>
    </div>

    <div class="ls-grid ls-grid-2">
      <div class="ls-card">
        <div class="ls-card-header">
          <h2 class="ls-card-title">Enrolments by Category</h2>
          <a routerLink="/admin/reports" class="ls-text-xs ls-font-bold" style="color:var(--ls-indigo-700)">Full Reports</a>
        </div>
        <div class="ls-card-pad">
          <ls-bar-chart [data]="categoryEnrolments()" color="#2563eb" [height]="220" />
        </div>
      </div>

      <div class="ls-card">
        <div class="ls-card-header">
          <h2 class="ls-card-title">Recent Platform Activity</h2>
          <span class="ls-badge ls-badge-neutral">{{ auth.isMockMode() ? 'Demo Audit' : 'Live Status' }}</span>
        </div>
        <div class="ls-card-pad ls-flex-col ls-gap-3">
          @if (auth.isMockMode()) {
            @for (log of store.activityLogs().slice(0, 6); track log.id) {
              <div class="ls-act-row">
                <span class="ls-act-dot"></span>
                <div style="flex:1; min-width:0">
                  <div class="ls-text-sm">
                    <strong class="ls-text-primary">{{ log.actor }}</strong>
                    <span class="ls-text-muted"> · {{ log.action }}</span>
                  </div>
                  <div class="ls-text-xs ls-text-muted ls-truncate">{{ log.target }} · {{ log.timestamp.slice(0, 10) }}</div>
                </div>
                <span class="ls-badge ls-badge-neutral">{{ log.category }}</span>
              </div>
            }
          } @else {
            <p class="ls-text-sm ls-text-muted">Administrative audit log endpoint (<code>/api/v1/admin/activity-logs</code>) is not yet implemented on the backend.</p>
          }
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .ls-act-row { display: flex; align-items: center; gap: 10px; padding-bottom: 10px; border-bottom: 1px solid #f1f5f9; }
      .ls-act-row:last-child { border-bottom: none; padding-bottom: 0; }
      .ls-act-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--ls-indigo-600); flex-shrink: 0; }
    `,
  ],
})
export class AdminOverviewComponent implements OnInit {
  readonly store = inject(LearnSphereStoreService);
  readonly auth = inject(AuthService);
  private readonly userApi = inject(UserApiService);
  private readonly courseApi = inject(CourseApiService);
  private readonly enrollmentApi = inject(EnrollmentApiService);
  private readonly toast = inject(ToastService);

  private readonly liveUsersTotal = signal(0);
  private readonly liveStudentCount = signal(0);
  private readonly liveInstructorCount = signal(0);
  private readonly liveCourses = signal<Course[]>([]);
  private readonly liveCategories = signal<Category[]>([]);
  private readonly liveEnrollmentsTotal = signal(0);

  readonly activityTrend: ChartDataPoint[] = [
    { label: 'Jul', value: 4200 },
    { label: 'Aug', value: 4850 },
    { label: 'Sep', value: 5300 },
    { label: 'Oct', value: 6150 },
    { label: 'Nov', value: 6900 },
    { label: 'Dec', value: 7820 },
  ];

  readonly allCourses = computed(() =>
    this.auth.isMockMode() ? this.store.courses() : this.liveCourses()
  );
  readonly totalUsers = computed(() =>
    this.auth.isMockMode() ? this.store.users().length : this.liveUsersTotal()
  );
  readonly studentCount = computed(() =>
    this.auth.isMockMode() ? this.store.students().length : this.liveStudentCount()
  );
  readonly instructorCount = computed(() =>
    this.auth.isMockMode() ? this.store.instructors().length : this.liveInstructorCount()
  );
  readonly totalCourses = computed(() => this.allCourses().length);
  readonly publishedCount = computed(() =>
    this.allCourses().filter((c) => c.status === 'PUBLISHED').length
  );

  readonly pendingApprovals = computed(() =>
    this.allCourses().filter((c) => c.status === 'PENDING_APPROVAL')
  );

  readonly totalPlatformEnrolments = computed(() =>
    this.auth.isMockMode()
      ? this.store.courses().reduce((acc, c) => acc + c.enrolledCount, 0)
      : this.liveEnrollmentsTotal()
  );

  readonly statusMix = computed<ChartDataPoint[]>(() => {
    const cs = this.allCourses();
    return [
      { label: 'Published', value: cs.filter((c) => c.status === 'PUBLISHED').length, color: '#059669' },
      { label: 'Pending', value: cs.filter((c) => c.status === 'PENDING_APPROVAL').length, color: '#d97706' },
      { label: 'Draft', value: cs.filter((c) => c.status === 'DRAFT').length, color: '#64748b' },
      { label: 'Rejected', value: cs.filter((c) => c.status === 'REJECTED').length, color: '#dc2626' },
    ].filter((x) => x.value > 0);
  });

  readonly categoryEnrolments = computed<ChartDataPoint[]>(() => {
    const cats = this.auth.isMockMode() ? this.store.categories() : this.liveCategories();
    const cs = this.allCourses();
    return cats.slice(0, 6).map((cat) => ({
      label: cat.name.split(' ')[0],
      value: cs
        .filter((c) => c.categoryId === cat.id)
        .reduce((acc, c) => acc + c.enrolledCount, 0),
    }));
  });

  ngOnInit(): void {
    if (this.auth.isMockMode()) return;
    forkJoin({
      users: this.userApi.listUsers({ page: 0, size: 100 }).pipe(catchError(() => of(null))),
      courses: this.courseApi.listAdminCourses({ page: 0, size: 100 }).pipe(catchError(() => of(null))),
      categories: this.courseApi.listCategories().pipe(catchError(() => of([]))),
      analytics: this.enrollmentApi.getAdminAnalytics().pipe(catchError(() => of(null))),
    }).subscribe({
      next: ({ users, courses, categories, analytics }) => {
        if (users) {
          const list = extractPageContent(users);
          this.liveUsersTotal.set(users.totalElements ?? list.length);
          this.liveStudentCount.set(list.filter((u) => u.role === 'STUDENT').length);
          this.liveInstructorCount.set(list.filter((u) => u.role === 'INSTRUCTOR').length);
        }
        if (courses) {
          this.liveCourses.set(extractPageContent(courses).map((c) => mapCourseDto(c)));
        }
        this.liveCategories.set(categories.map((c) => mapCategoryDto(c)));
        this.liveEnrollmentsTotal.set(analytics?.totalEnrollments ?? 0);
      },
      error: (err: unknown) => this.toast.error('Failed to load overview', parseProblemDetail(err).detail),
    });
  }
}
