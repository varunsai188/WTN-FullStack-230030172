import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { extractPageContent, mapCourseDto, parseProblemDetail } from '../../core/mappers/api.mappers';
import { Course } from '../../core/models/lms.models';
import { CertificateApiService } from '../../core/services/api/certificate-api.service';
import { CourseApiService } from '../../core/services/api/course-api.service';
import { EnrollmentApiService } from '../../core/services/api/enrollment-api.service';
import { AuthService } from '../../core/services/auth.service';
import { LearnSphereStoreService } from '../../core/services/learnsphere-store.service';
import { ToastService } from '../../core/services/toast.service';
import { BarChartComponent, ChartDataPoint, DonutChartComponent, LineChartComponent } from '../../shared/components/charts.component';
import { IconComponent } from '../../shared/components/icon.component';
import { StatCardComponent } from '../../shared/components/stat-card.component';

@Component({
  selector: 'ls-admin-reports',
  standalone: true,
  imports: [StatCardComponent, LineChartComponent, BarChartComponent, DonutChartComponent, IconComponent],
  template: `
    <div class="ls-page-header">
      <div>
        <h1 class="ls-page-title">Reports &amp; Analytics</h1>
        <p class="ls-page-subtitle">Executive KPIs, enrolment velocity, completion performance, and category distribution.</p>
      </div>
      <button type="button" class="ls-btn ls-btn-primary ls-btn-sm" (click)="printReport()">
        <ls-icon name="printer" [size]="15" /> Print Summary
      </button>
    </div>

    <div class="ls-grid ls-grid-4 ls-mb-6">
      <ls-stat-card label="Platform Learners" [value]="totalLearners().toLocaleString()" icon="users" tone="indigo" />
      <ls-stat-card label="Avg Completion Rate" [value]="avgCompletion() + '%'" icon="check-circle" tone="success" />
      <ls-stat-card label="Avg Course Rating" [value]="avgRating() + ' ★'" icon="star" tone="warning" />
      <ls-stat-card label="Certificates Issued" [value]="certTotal()" icon="award" tone="violet" />
    </div>

    <div class="ls-grid ls-grid-2 ls-mb-6">
      <div class="ls-card">
        <div class="ls-card-header"><h2 class="ls-card-title">{{ auth.isMockMode() ? 'Monthly New Enrolments' : 'Enrolled Learners by Top Course' }}</h2></div>
        <div class="ls-card-pad">
          @if (auth.isMockMode()) {
            <ls-line-chart [data]="monthlyEnrolments" color="#3730a3" [height]="230" />
          } @else {
            <ls-bar-chart [data]="enrolledByCourse()" color="#3730a3" [height]="230" />
          }
        </div>
      </div>
      <div class="ls-card">
        <div class="ls-card-header"><h2 class="ls-card-title">Completion Rate by Top Course (%)</h2></div>
        <div class="ls-card-pad"><ls-bar-chart [data]="completionByCourse()" suffix="%" color="#059669" [height]="230" /></div>
      </div>
    </div>

    <div class="ls-grid ls-grid-2">
      <div class="ls-card">
        <div class="ls-card-header"><h2 class="ls-card-title">Catalog Distribution by Level</h2></div>
        <div class="ls-card-pad"><ls-donut-chart [data]="levelMix()" [centerValue]="'' + allCourses().length" centerLabel="Courses" /></div>
      </div>
      <div class="ls-card">
        <div class="ls-card-header"><h2 class="ls-card-title">Top Performing Courses</h2></div>
        <div class="ls-table-wrap">
          <table class="ls-table">
            <thead><tr><th>Course</th><th>Learners</th><th>Rating</th><th>Completion</th></tr></thead>
            <tbody>
              @for (c of topCourses(); track c.id) {
                <tr>
                  <td class="ls-font-semibold ls-text-primary">{{ c.title }}</td>
                  <td>{{ c.enrolledCount.toLocaleString() }}</td>
                  <td>★ {{ c.rating.toFixed(1) }}</td>
                  <td><span class="ls-badge ls-badge-success">{{ c.completionRate }}%</span></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `,
})
export class AdminReportsComponent implements OnInit {
  readonly store = inject(LearnSphereStoreService);
  readonly auth = inject(AuthService);
  private readonly courseApi = inject(CourseApiService);
  private readonly enrollmentApi = inject(EnrollmentApiService);
  private readonly certificateApi = inject(CertificateApiService);
  private readonly toast = inject(ToastService);

  private readonly liveCourses = signal<Course[]>([]);
  private readonly liveUniqueStudents = signal(0);
  private readonly liveCertTotal = signal(0);

  readonly monthlyEnrolments: ChartDataPoint[] = [
    { label: 'Jul', value: 1840 },
    { label: 'Aug', value: 2190 },
    { label: 'Sep', value: 2640 },
    { label: 'Oct', value: 3020 },
    { label: 'Nov', value: 3310 },
    { label: 'Dec', value: 3790 },
  ];

  readonly allCourses = computed(() =>
    this.auth.isMockMode() ? this.store.courses() : this.liveCourses()
  );
  readonly publishedCourses = computed(() =>
    this.allCourses().filter((c) => c.status === 'PUBLISHED')
  );
  readonly certTotal = computed(() =>
    this.auth.isMockMode() ? this.store.certificates().length : this.liveCertTotal()
  );

  readonly totalLearners = computed(() =>
    this.auth.isMockMode()
      ? this.store.publishedCourses().reduce((acc, c) => acc + c.enrolledCount, 0)
      : this.liveUniqueStudents()
  );

  readonly avgCompletion = computed(() => {
    const pub = this.publishedCourses();
    return pub.length ? Math.round(pub.reduce((acc, c) => acc + c.completionRate, 0) / pub.length) : 0;
  });

  readonly avgRating = computed(() => {
    const pub = this.publishedCourses().filter((c) => c.rating > 0);
    return pub.length ? (pub.reduce((acc, c) => acc + c.rating, 0) / pub.length).toFixed(2) : '0.0';
  });

  readonly topCourses = computed(() =>
    [...this.publishedCourses()].sort((a, b) => b.enrolledCount - a.enrolledCount).slice(0, 5)
  );

  readonly enrolledByCourse = computed<ChartDataPoint[]>(() =>
    this.topCourses().map((c) => ({ label: c.title.split(' ').slice(0, 2).join(' '), value: c.enrolledCount }))
  );

  readonly completionByCourse = computed<ChartDataPoint[]>(() =>
    this.topCourses().map((c) => ({ label: c.title.split(' ').slice(0, 2).join(' '), value: c.completionRate }))
  );

  readonly levelMix = computed<ChartDataPoint[]>(() => [
    { label: 'Beginner', value: this.allCourses().filter((c) => c.level === 'Beginner').length, color: '#059669' },
    { label: 'Intermediate', value: this.allCourses().filter((c) => c.level === 'Intermediate').length, color: '#2563eb' },
    { label: 'Advanced', value: this.allCourses().filter((c) => c.level === 'Advanced').length, color: '#6d28d9' },
  ]);

  ngOnInit(): void {
    if (this.auth.isMockMode()) return;
    forkJoin({
      courses: this.courseApi.listAdminCourses({ page: 0, size: 100 }).pipe(catchError(() => of(null))),
      analytics: this.enrollmentApi.getAdminAnalytics().pipe(catchError(() => of(null))),
      certs: this.certificateApi.listAllCertificates(0, 1).pipe(catchError(() => of(null))),
    }).subscribe({
      next: ({ courses, analytics, certs }) => {
        if (courses) this.liveCourses.set(extractPageContent(courses).map((c) => mapCourseDto(c)));
        this.liveUniqueStudents.set(analytics?.uniqueStudents ?? 0);
        this.liveCertTotal.set(certs?.totalElements ?? 0);
      },
      error: (err: unknown) => this.toast.error('Failed to load reports', parseProblemDetail(err).detail),
    });
  }

  printReport(): void {
    this.toast.info('Opening print dialog...');
    window.print();
  }
}
