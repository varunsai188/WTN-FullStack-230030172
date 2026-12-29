import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import {
  extractPageContent,
  mapCourseDto,
  mapEnrollmentDto,
  parseProblemDetail,
} from '../../core/mappers/api.mappers';
import type { Course, Enrolment } from '../../core/models/lms.models';
import { CourseApiService } from '../../core/services/api/course-api.service';
import { EnrollmentApiService } from '../../core/services/api/enrollment-api.service';
import { AuthService } from '../../core/services/auth.service';
import { LearnSphereStoreService } from '../../core/services/learnsphere-store.service';
import { ToastService } from '../../core/services/toast.service';
import { CourseCardComponent } from '../../shared/components/course-card.component';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { IconComponent } from '../../shared/components/icon.component';

@Component({
  selector: 'ls-student-courses',
  standalone: true,
  imports: [RouterLink, FormsModule, CourseCardComponent, EmptyStateComponent, IconComponent],
  template: `
    <div class="ls-page-header">
      <div>
        <h1 class="ls-page-title">My Courses</h1>
        <p class="ls-page-subtitle">Continue studying your enrolled programs and track completion progress.</p>
      </div>
      <a routerLink="/courses" class="ls-btn ls-btn-primary ls-btn-sm">
        <ls-icon name="plus" [size]="15" /> Browse More Courses
      </a>
    </div>

    <div class="ls-card ls-card-pad ls-mb-5">
      <div class="ls-flex ls-items-center ls-justify-between ls-gap-3 ls-flex-wrap">
        <div class="ls-tabs">
          <button type="button" class="ls-tab" [class.active]="tab() === 'all'" (click)="tab.set('all')">All ({{ items().length }})</button>
          <button type="button" class="ls-tab" [class.active]="tab() === 'active'" (click)="tab.set('active')">In Progress ({{ inProgressCount() }})</button>
          <button type="button" class="ls-tab" [class.active]="tab() === 'completed'" (click)="tab.set('completed')">Completed ({{ completedCount() }})</button>
        </div>

        <div class="ls-input-wrap ls-search-box">
          <span class="ls-input-icon"><ls-icon name="search" [size]="16" /></span>
          <input type="text" class="ls-input" [ngModel]="query()" (ngModelChange)="query.set($event)" placeholder="Search my courses..." />
        </div>
      </div>
    </div>

    @if (filtered().length) {
      <div class="ls-grid ls-grid-3">
        @for (item of filtered(); track item.enrolment.id) {
          <ls-course-card
            [course]="item.course"
            [progressPercent]="item.enrolment.progressPercent"
            [showWishlist]="false"
            [showFeaturedBadge]="false"
          />
        }
      </div>
    } @else {
      <div class="ls-card">
        <ls-empty-state
          icon="book-open"
          title="No courses in this view"
          description="Explore the catalogue to enrol in a course and start earning certificates."
          actionLabel="Browse Catalogue"
          (action)="goCatalog()"
        />
      </div>
    }
  `,
})
export class StudentCoursesComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly store = inject(LearnSphereStoreService);
  private readonly enrollmentApi = inject(EnrollmentApiService);
  private readonly courseApi = inject(CourseApiService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  readonly tab = signal<'all' | 'active' | 'completed'>('all');
  readonly query = signal('');
  readonly loading = signal(false);
  private readonly liveItems = signal<{ enrolment: Enrolment; course: Course }[]>([]);

  readonly items = computed(() => {
    if (!this.auth.isMockMode()) return this.liveItems();
    const u = this.auth.currentUser();
    if (!u) return [];
    return this.store
      .getStudentEnrolments(u.id)
      .map((e) => ({ enrolment: e, course: this.store.getCourseById(e.courseId) }))
      .filter((x): x is { enrolment: typeof x.enrolment; course: NonNullable<typeof x.course> } => !!x.course);
  });

  readonly inProgressCount = computed(() => this.items().filter((i) => i.enrolment.status === 'ACTIVE').length);
  readonly completedCount = computed(() => this.items().filter((i) => i.enrolment.status === 'COMPLETED').length);

  readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    return this.items().filter((item) => {
      if (this.tab() === 'active' && item.enrolment.status !== 'ACTIVE') return false;
      if (this.tab() === 'completed' && item.enrolment.status !== 'COMPLETED') return false;
      if (q && !item.course.title.toLowerCase().includes(q)) return false;
      return true;
    });
  });

  ngOnInit(): void {
    if (this.auth.isMockMode()) return;
    this.loading.set(true);
    this.enrollmentApi.listMyEnrollments(0, 100).subscribe({
      next: (page) => {
        const enrolments = extractPageContent(page).map((e) => mapEnrollmentDto(e));
        if (!enrolments.length) {
          this.liveItems.set([]);
          this.loading.set(false);
          return;
        }
        forkJoin(
          enrolments.map((enr) =>
            this.courseApi.getCourseById(enr.courseId).pipe(catchError(() => of(null)))
          )
        ).subscribe((courses) => {
          const pairs: { enrolment: Enrolment; course: Course }[] = [];
          enrolments.forEach((enr, idx) => {
            const c = courses[idx];
            if (c) pairs.push({ enrolment: enr, course: mapCourseDto(c) });
          });
          this.liveItems.set(pairs);
          this.loading.set(false);
        });
      },
      error: (err: unknown) => {
        this.toast.error('Failed to load courses', parseProblemDetail(err).detail);
        this.loading.set(false);
      },
    });
  }

  goCatalog(): void {
    this.router.navigateByUrl('/courses');
  }
}
