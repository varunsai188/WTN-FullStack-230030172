import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { extractPageContent, mapEnrollmentDto, parseProblemDetail } from '../../core/mappers/api.mappers';
import { Enrolment } from '../../core/models/lms.models';
import { EnrollmentApiService } from '../../core/services/api/enrollment-api.service';
import { AuthService } from '../../core/services/auth.service';
import { LearnSphereStoreService } from '../../core/services/learnsphere-store.service';
import { ToastService } from '../../core/services/toast.service';
import { BarChartComponent, ChartDataPoint, DonutChartComponent } from '../../shared/components/charts.component';
import { StatCardComponent } from '../../shared/components/stat-card.component';

@Component({
  selector: 'ls-student-progress',
  standalone: true,
  imports: [StatCardComponent, BarChartComponent, DonutChartComponent],
  template: `
    <div class="ls-page-header">
      <div>
        <h1 class="ls-page-title">Learning Progress</h1>
        <p class="ls-page-subtitle">Track consistency, study velocity, and mastery across enrolled tracks.</p>
      </div>
    </div>

    <div class="ls-grid ls-grid-4 ls-mb-6">
      <ls-stat-card [label]="auth.isMockMode() ? 'Current Streak' : '7-Day Study Time'" [value]="auth.isMockMode() ? '12 days' : (studyMinutes7d() + ' min')" icon="zap" tone="warning" [hint]="auth.isMockMode() ? 'Best: 19 days' : 'From live analytics'" />
      <ls-stat-card label="Lessons Completed" [value]="completedLessons()" icon="check-circle" tone="success" />
      <ls-stat-card label="Total Hours" [value]="totalHours() + 'h'" icon="clock" tone="indigo" />
      <ls-stat-card label="Avg Completion" [value]="avgPct() + '%'" icon="target" tone="violet" />
    </div>

    <div class="ls-grid ls-grid-2 ls-mb-6">
      <div class="ls-card">
        <div class="ls-card-header">
          <h2 class="ls-card-title">{{ auth.isMockMode() ? 'Daily Study Minutes (This Week)' : 'Course Completion (%)' }}</h2>
        </div>
        <div class="ls-card-pad">
          @if (auth.isMockMode()) {
            <ls-bar-chart [data]="dailyMinutes" suffix="m" color="#3730a3" [height]="230" />
          } @else if (liveCourseChart().length) {
            <ls-bar-chart [data]="liveCourseChart()" suffix="%" color="#3730a3" [height]="230" />
          } @else {
            <p class="ls-text-sm ls-text-muted">Enroll in a course to see completion analytics.</p>
          }
        </div>
      </div>

      <div class="ls-card">
        <div class="ls-card-header">
          <h2 class="ls-card-title">Course Status Breakdown</h2>
        </div>
        <div class="ls-card-pad">
          <ls-donut-chart [data]="statusData()" [centerValue]="'' + enrolments().length" centerLabel="Courses" />
        </div>
      </div>
    </div>

    <div class="ls-card">
      <div class="ls-card-header">
        <h2 class="ls-card-title">Progress by Enrolled Course</h2>
      </div>
      <div class="ls-card-pad ls-flex-col ls-gap-4">
        @for (item of courseProgress(); track item.id) {
          <div>
            <div class="ls-flex ls-justify-between ls-text-sm ls-mb-1" style="margin-bottom:6px">
              <span class="ls-font-semibold ls-text-primary">{{ item.title }}</span>
              <span class="ls-text-muted">{{ item.done }} / {{ item.total }} lessons · <strong>{{ item.pct }}%</strong></span>
            </div>
            <div class="ls-progress">
              <div class="ls-progress-fill" [class.success]="item.pct === 100" [style.width.%]="item.pct"></div>
            </div>
          </div>
        }
      </div>
    </div>
  `,
})
export class StudentProgressComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly store = inject(LearnSphereStoreService);
  private readonly enrollmentApi = inject(EnrollmentApiService);
  private readonly toast = inject(ToastService);

  private readonly liveEnrolments = signal<{ enr: Enrolment; title: string }[]>([]);
  readonly studyMinutes7d = signal(0);

  readonly dailyMinutes: ChartDataPoint[] = [
    { label: 'Mon', value: 45 },
    { label: 'Tue', value: 60 },
    { label: 'Wed', value: 35 },
    { label: 'Thu', value: 75 },
    { label: 'Fri', value: 50 },
    { label: 'Sat', value: 90 },
    { label: 'Sun', value: 65 },
  ];

  readonly enrolments = computed(() => {
    if (!this.auth.isMockMode()) return this.liveEnrolments().map((x) => x.enr);
    const u = this.auth.currentUser();
    return u ? this.store.getStudentEnrolments(u.id) : [];
  });

  readonly completedLessons = computed(() =>
    this.enrolments().reduce((acc, e) => acc + e.completedLessonIds.length, 0)
  );

  readonly totalHours = computed(() =>
    Math.round(this.enrolments().reduce((acc, e) => acc + e.hoursSpent, 0))
  );

  readonly avgPct = computed(() => {
    const list = this.enrolments();
    return list.length ? Math.round(list.reduce((acc, e) => acc + e.progressPercent, 0) / list.length) : 0;
  });

  readonly statusData = computed<ChartDataPoint[]>(() => [
    { label: 'Completed', value: this.enrolments().filter((e) => e.status === 'COMPLETED').length, color: '#059669' },
    { label: 'In Progress', value: this.enrolments().filter((e) => e.status === 'ACTIVE').length, color: '#3730a3' },
  ]);

  readonly liveCourseChart = computed<ChartDataPoint[]>(() =>
    this.liveEnrolments().slice(0, 8).map((x) => ({
      label: x.title.length > 12 ? x.title.slice(0, 11) + '…' : x.title,
      value: x.enr.progressPercent,
      color: x.enr.progressPercent === 100 ? '#059669' : '#3730a3',
    }))
  );

  readonly courseProgress = computed(() => {
    if (!this.auth.isMockMode()) {
      return this.liveEnrolments().map((x) => ({
        id: x.enr.id,
        title: x.title,
        done: x.enr.completedLessonIds.length,
        total: x.enr.progressPercent > 0 ? Math.max(x.enr.completedLessonIds.length, Math.round(x.enr.completedLessonIds.length / (x.enr.progressPercent / 100))) : x.enr.completedLessonIds.length,
        pct: x.enr.progressPercent,
      }));
    }
    return this.enrolments().map((e) => {
      const c = this.store.getCourseById(e.courseId);
      const total = c ? this.store.getTotalLessons(c) : 0;
      return {
        id: e.id,
        title: c?.title ?? 'Course',
        done: e.completedLessonIds.length,
        total,
        pct: e.progressPercent,
      };
    });
  });

  ngOnInit(): void {
    if (this.auth.isMockMode()) return;
    forkJoin({
      enrolments: this.enrollmentApi.listMyEnrollments(0, 100),
      analytics: this.enrollmentApi.getStudentAnalytics().pipe(catchError(() => of(null))),
    }).subscribe({
      next: ({ enrolments, analytics }) => {
        this.liveEnrolments.set(
          extractPageContent(enrolments).map((e) => ({ enr: mapEnrollmentDto(e), title: e.courseTitle }))
        );
        this.studyMinutes7d.set(analytics?.studyMinutesLast7Days ?? 0);
      },
      error: (err: unknown) => this.toast.error('Failed to load progress', parseProblemDetail(err).detail),
    });
  }
}
