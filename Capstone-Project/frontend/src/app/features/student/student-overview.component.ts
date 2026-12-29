import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import {
  extractPageContent,
  mapCourseDto,
  mapEnrollmentDto,
  mapNotificationInboxDto,
  parseProblemDetail,
} from '../../core/mappers/api.mappers';
import type { Course, Enrolment, NotificationItem } from '../../core/models/lms.models';
import { CertificateApiService } from '../../core/services/api/certificate-api.service';
import { CourseApiService } from '../../core/services/api/course-api.service';
import { EnrollmentApiService } from '../../core/services/api/enrollment-api.service';
import { NotificationApiService } from '../../core/services/api/notification-api.service';
import { AuthService } from '../../core/services/auth.service';
import { LearnSphereStoreService } from '../../core/services/learnsphere-store.service';
import { BarChartComponent, ChartDataPoint, LineChartComponent } from '../../shared/components/charts.component';
import { IconComponent } from '../../shared/components/icon.component';
import { StatCardComponent } from '../../shared/components/stat-card.component';

@Component({
  selector: 'ls-student-overview',
  standalone: true,
  imports: [RouterLink, StatCardComponent, LineChartComponent, BarChartComponent, IconComponent],
  template: `
    <div class="ls-page-header">
      <div>
        <h1 class="ls-page-title">Welcome back, {{ firstName() }}</h1>
        <p class="ls-page-subtitle">Here is a snapshot of your learning momentum, upcoming deadlines, and achievements.</p>
      </div>
      <div class="ls-header-actions">
        <a routerLink="/courses" class="ls-btn ls-btn-secondary ls-btn-sm">
          <ls-icon name="compass" [size]="15" /> Explore Courses
        </a>
        @if (activeCourses().length) {
          <a [routerLink]="['/student/learn', activeCourses()[0].course.id]" class="ls-btn ls-btn-primary ls-btn-sm">
            <ls-icon name="play-circle" [size]="15" /> Resume Learning
          </a>
        }
      </div>
    </div>

    <div class="ls-grid ls-grid-4 ls-mb-6">
      <ls-stat-card label="Enrolled Courses" [value]="enrolments().length" icon="book-open" tone="indigo" hint="Active & completed" />
      <ls-stat-card label="Completed Courses" [value]="completedCount()" icon="check-circle" tone="success" [hint]="avgProgress() + '% avg progress'" />
      <ls-stat-card label="Learning Hours" [value]="totalHours() + 'h'" icon="clock" tone="blue" trend="+6.5h" hint="vs last week" />
      <ls-stat-card label="Certificates Earned" [value]="certCount()" icon="award" tone="violet" hint="Verified credentials" />
    </div>

    <div class="ls-grid ls-grid-2-1 ls-mb-6">
      <div class="ls-card">
        <div class="ls-card-header">
          <div>
            <h2 class="ls-card-title">Overall Learning Progress</h2>
            <p class="ls-card-subtitle">
              {{ auth.isMockMode() ? 'Weekly study hours logged across enrolled courses' : 'Completion percentage across your enrolled courses' }}
            </p>
          </div>
          <span class="ls-badge ls-badge-primary">{{ auth.isMockMode() ? 'Last 7 weeks' : 'Live Progress' }}</span>
        </div>
        <div class="ls-card-pad">
          @if (auth.isMockMode()) {
            <ls-line-chart [data]="weeklyProgressData" color="#3730a3" [height]="230" />
          } @else if (liveCourseChartData().length) {
            <ls-bar-chart [data]="liveCourseChartData()" suffix="%" color="#3730a3" [height]="230" />
          } @else {
            <p class="ls-text-sm ls-text-muted">Enroll in a course to track your live progress chart.</p>
          }
        </div>
      </div>

      <div class="ls-card">
        <div class="ls-card-header">
          <div>
            <h2 class="ls-card-title">Upcoming Deadlines</h2>
            <p class="ls-card-subtitle">Assignments requiring attention</p>
          </div>
          <a routerLink="/student/assignments" class="ls-text-xs ls-font-bold" style="color:var(--ls-indigo-700)">View all</a>
        </div>
        <div class="ls-card-pad ls-flex-col ls-gap-3">
          @for (item of upcomingAssignments(); track item.id) {
            <div class="ls-deadline-item">
              <div class="ls-deadline-icon"><ls-icon name="calendar" [size]="16" /></div>
              <div style="flex:1; min-width:0">
                <div class="ls-font-semibold ls-text-sm ls-text-primary ls-truncate">{{ item.title }}</div>
                <div class="ls-text-xs ls-text-muted">Due {{ item.dueDate }} · {{ item.maxPoints }} pts</div>
              </div>
              <span class="ls-badge ls-badge-warning">Pending</span>
            </div>
          } @empty {
            <p class="ls-text-sm ls-text-muted">You are all caught up on assignments!</p>
          }
        </div>
      </div>
    </div>

    <div class="ls-grid ls-grid-2-1">
      <div class="ls-card">
        <div class="ls-card-header">
          <div>
            <h2 class="ls-card-title">Continue Learning</h2>
            <p class="ls-card-subtitle">Pick up right where you left off</p>
          </div>
          <a routerLink="/student/courses" class="ls-text-xs ls-font-bold" style="color:var(--ls-indigo-700)">My Courses</a>
        </div>
        <div class="ls-card-pad ls-flex-col ls-gap-4">
          @for (item of activeCourses(); track item.enrolment.id) {
            <div class="ls-continue-row">
              <img [src]="item.course.thumbnail" [alt]="item.course.title" class="ls-cont-thumb" />
              <div style="flex:1; min-width:0">
                <div class="ls-text-xs ls-font-bold" style="color:var(--ls-indigo-600)">{{ item.course.categoryName }}</div>
                <div class="ls-font-bold ls-text-primary ls-truncate">{{ item.course.title }}</div>
                <div class="ls-flex ls-items-center ls-gap-3 ls-mt-2">
                  <div class="ls-progress ls-progress-sm" style="flex:1">
                    <div class="ls-progress-fill" [style.width.%]="item.enrolment.progressPercent"></div>
                  </div>
                  <span class="ls-text-xs ls-font-bold">{{ item.enrolment.progressPercent }}%</span>
                </div>
              </div>
              <a [routerLink]="['/student/learn', item.course.id]" class="ls-btn ls-btn-soft ls-btn-sm">
                Continue
              </a>
            </div>
          } @empty {
            <p class="ls-text-sm ls-text-muted">No courses in progress yet. Visit the catalogue to enrol!</p>
          }
        </div>
      </div>

      <div class="ls-flex-col ls-gap-5">
        <div class="ls-card">
          <div class="ls-card-header">
            <h2 class="ls-card-title">Recent Quiz Results</h2>
            <a routerLink="/student/results" class="ls-text-xs ls-font-bold" style="color:var(--ls-indigo-700)">All Marks</a>
          </div>
          <div class="ls-card-pad ls-flex-col ls-gap-3">
            @for (att of recentQuizzes(); track att.id) {
              <div class="ls-flex ls-items-center ls-justify-between ls-gap-2">
                <div style="min-width:0">
                  <div class="ls-text-sm ls-font-semibold ls-text-primary ls-truncate">{{ getQuizTitle(att.quizId) }}</div>
                  <div class="ls-text-xs ls-text-muted">{{ att.completedAt.slice(0, 10) }}</div>
                </div>
                <span class="ls-badge" [class]="att.passed ? 'ls-badge-success' : 'ls-badge-danger'">
                  {{ att.scorePercent }}%
                </span>
              </div>
            } @empty {
              <p class="ls-text-sm ls-text-muted">No quiz attempts yet.</p>
            }
          </div>
        </div>

        <div class="ls-card">
          <div class="ls-card-header">
            <h2 class="ls-card-title">Recent Notifications</h2>
            <a routerLink="/student/notifications" class="ls-text-xs ls-font-bold" style="color:var(--ls-indigo-700)">View all</a>
          </div>
          <div class="ls-card-pad ls-flex-col ls-gap-3">
            @for (n of recentNotifs(); track n.id) {
              <div class="ls-notif-row">
                <span class="ls-notif-dot" [class.unread]="!n.read"></span>
                <div>
                  <div class="ls-text-sm ls-font-semibold ls-text-primary">{{ n.title }}</div>
                  <div class="ls-text-xs ls-text-muted">{{ n.message }}</div>
                </div>
              </div>
            }
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .ls-deadline-item {
        display: flex; align-items: center; gap: 11px; padding: 10px 12px;
        border-radius: 10px; background: var(--ls-surface-muted); border: 1px solid var(--ls-border);
      }
      .ls-deadline-icon {
        width: 34px; height: 34px; border-radius: 8px; background: var(--ls-warning-bg);
        color: var(--ls-warning); display: flex; align-items: center; justify-content: center; flex-shrink: 0;
      }
      .ls-continue-row {
        display: flex; align-items: center; gap: 14px; padding: 12px;
        border-radius: 12px; border: 1px solid var(--ls-border); background: #ffffff;
      }
      .ls-cont-thumb { width: 108px; height: 64px; border-radius: 8px; object-fit: cover; flex-shrink: 0; }
      .ls-notif-row { display: flex; gap: 10px; align-items: flex-start; }
      .ls-notif-dot { width: 8px; height: 8px; border-radius: 50%; background: #cbd5e1; margin-top: 6px; flex-shrink: 0; }
      .ls-notif-dot.unread { background: var(--ls-blue-600); }
      @media (max-width: 560px) {
        .ls-continue-row { flex-direction: column; align-items: flex-start; }
        .ls-cont-thumb { width: 100%; height: 140px; }
      }
    `,
  ],
})
export class StudentOverviewComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly store = inject(LearnSphereStoreService);
  private readonly enrollmentApi = inject(EnrollmentApiService);
  private readonly courseApi = inject(CourseApiService);
  private readonly certificateApi = inject(CertificateApiService);
  private readonly notificationApi = inject(NotificationApiService);

  readonly loading = signal(false);
  readonly errorMsg = signal('');

  private readonly liveEnrolments = signal<Enrolment[]>([]);
  private readonly liveCoursesMap = signal<Record<string, Course>>({});
  private readonly liveCertCount = signal(0);
  private readonly liveNotifs = signal<NotificationItem[]>([]);
  private readonly liveStudyHours = signal(0);
  private readonly liveAvgProgress = signal(0);
  private readonly liveCompletedCount = signal(0);

  readonly weeklyProgressData: ChartDataPoint[] = [
    { label: 'Wk 1', value: 4.5 },
    { label: 'Wk 2', value: 6.2 },
    { label: 'Wk 3', value: 5.8 },
    { label: 'Wk 4', value: 8.4 },
    { label: 'Wk 5', value: 7.9 },
    { label: 'Wk 6', value: 9.6 },
    { label: 'Wk 7', value: 11.2 },
  ];

  readonly firstName = computed(() => this.auth.currentUser()?.name.split(' ')[0] ?? 'Learner');

  readonly enrolments = computed(() => {
    if (!this.auth.isMockMode()) return this.liveEnrolments();
    const u = this.auth.currentUser();
    return u ? this.store.getStudentEnrolments(u.id) : [];
  });

  readonly completedCount = computed(() =>
    this.auth.isMockMode()
      ? this.enrolments().filter((e) => e.status === 'COMPLETED').length
      : this.liveCompletedCount()
  );

  readonly totalHours = computed(() =>
    this.auth.isMockMode()
      ? Math.round(this.enrolments().reduce((acc, e) => acc + e.hoursSpent, 0))
      : Math.round(this.liveStudyHours())
  );

  readonly avgProgress = computed(() => {
    if (!this.auth.isMockMode()) return Math.round(this.liveAvgProgress());
    const list = this.enrolments();
    if (!list.length) return 0;
    return Math.round(list.reduce((acc, e) => acc + e.progressPercent, 0) / list.length);
  });

  readonly certCount = computed(() => {
    if (!this.auth.isMockMode()) return this.liveCertCount();
    const u = this.auth.currentUser();
    return u ? this.store.certificates().filter((c) => c.studentId === u.id && c.status === 'VALID').length : 0;
  });

  readonly activeCourses = computed(() =>
    this.enrolments()
      .map((e) => ({
        enrolment: e,
        course: this.auth.isMockMode()
          ? this.store.getCourseById(e.courseId)
          : this.liveCoursesMap()[e.courseId],
      }))
      .filter((x): x is { enrolment: typeof x.enrolment; course: NonNullable<typeof x.course> } => !!x.course)
      .slice(0, 4)
  );

  readonly liveCourseChartData = computed<ChartDataPoint[]>(() =>
    this.activeCourses().map((item) => ({
      label: item.course.title.length > 14 ? item.course.title.slice(0, 13) + '…' : item.course.title,
      value: item.enrolment.progressPercent,
      color: item.enrolment.progressPercent === 100 ? '#059669' : '#3730a3',
    }))
  );

  readonly upcomingAssignments = computed(() => {
    if (!this.auth.isMockMode()) return [];
    const u = this.auth.currentUser();
    if (!u) return [];
    const enrolledIds = new Set(this.enrolments().map((e) => e.courseId));
    const submittedIds = new Set(
      this.store.submissions().filter((s) => s.studentId === u.id).map((s) => s.assignmentId)
    );
    return this.store
      .assignments()
      .filter((a) => enrolledIds.has(a.courseId) && !submittedIds.has(a.id))
      .slice(0, 4);
  });

  readonly recentQuizzes = computed(() => {
    if (!this.auth.isMockMode()) return [];
    const u = this.auth.currentUser();
    return u ? this.store.quizAttempts().filter((a) => a.studentId === u.id).slice(0, 4) : [];
  });

  readonly recentNotifs = computed(() => {
    if (!this.auth.isMockMode()) return this.liveNotifs().slice(0, 3);
    const u = this.auth.currentUser();
    return u ? this.store.getNotificationsForUser(u).slice(0, 3) : [];
  });

  ngOnInit(): void {
    if (this.auth.isMockMode()) return;
    this.loading.set(true);
    forkJoin({
      enrolments: this.enrollmentApi.listMyEnrollments(0, 50),
      analytics: this.enrollmentApi.getStudentAnalytics().pipe(catchError(() => of(null))),
      certs: this.certificateApi.listMyCertificates().pipe(catchError(() => of([]))),
      inbox: this.notificationApi.getMyInbox().pipe(catchError(() => of({ unreadCount: 0, items: [] }))),
    }).subscribe({
      next: ({ enrolments, analytics, certs, inbox }) => {
        const mapped = extractPageContent(enrolments).map((e) => mapEnrollmentDto(e));
        this.liveEnrolments.set(mapped);
        this.liveCertCount.set(certs.filter((c) => c.status === 'VALID').length);
        this.liveNotifs.set(mapNotificationInboxDto(inbox).items);
        if (analytics) {
          this.liveStudyHours.set(Number(analytics.totalHoursSpent ?? 0));
          this.liveAvgProgress.set(Number(analytics.averageProgressPercent ?? 0));
          this.liveCompletedCount.set(analytics.completedCourses ?? 0);
        } else {
          this.liveCompletedCount.set(mapped.filter((e) => e.status === 'COMPLETED').length);
          this.liveStudyHours.set(mapped.reduce((acc, e) => acc + e.hoursSpent, 0));
          this.liveAvgProgress.set(
            mapped.length ? mapped.reduce((acc, e) => acc + e.progressPercent, 0) / mapped.length : 0
          );
        }
        const uniqueCourseIds = [...new Set(mapped.map((e) => e.courseId))];
        if (uniqueCourseIds.length) {
          forkJoin(
            uniqueCourseIds.map((id) => this.courseApi.getCourseById(id).pipe(catchError(() => of(null))))
          ).subscribe((courses) => {
            const mapObj: Record<string, Course> = {};
            for (const c of courses) {
              if (c) mapObj[c.id] = mapCourseDto(c);
            }
            this.liveCoursesMap.set(mapObj);
            this.loading.set(false);
          });
        } else {
          this.loading.set(false);
        }
      },
      error: (err: unknown) => {
        this.errorMsg.set(parseProblemDetail(err).detail);
        this.loading.set(false);
      },
    });
  }

  getQuizTitle(id: string): string {
    return this.store.quizzes().find((q) => q.id === id)?.title ?? 'Quiz';
  }
}
