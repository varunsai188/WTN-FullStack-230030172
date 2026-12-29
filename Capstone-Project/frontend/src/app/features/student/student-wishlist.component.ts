import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { mapCourseDto, parseProblemDetail } from '../../core/mappers/api.mappers';
import { Course } from '../../core/models/lms.models';
import { CourseApiService } from '../../core/services/api/course-api.service';
import { EnrollmentApiService } from '../../core/services/api/enrollment-api.service';
import { AuthService } from '../../core/services/auth.service';
import { LearnSphereStoreService } from '../../core/services/learnsphere-store.service';
import { ToastService } from '../../core/services/toast.service';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { IconComponent } from '../../shared/components/icon.component';

@Component({
  selector: 'ls-student-wishlist',
  standalone: true,
  imports: [RouterLink, EmptyStateComponent, IconComponent],
  template: `
    <div class="ls-page-header">
      <div>
        <h1 class="ls-page-title">Saved Courses &amp; Wishlist</h1>
        <p class="ls-page-subtitle">Bookmark courses you want to enrol in next.</p>
      </div>
    </div>

    @if (savedCourses().length) {
      <div class="ls-grid ls-grid-3">
        @for (c of savedCourses(); track c.id) {
          <div class="ls-card" style="overflow:hidden; display:flex; flex-direction:column">
            <img [src]="c.thumbnail" [alt]="c.title" style="width:100%; aspect-ratio:16/9; object-fit:cover" />
            <div class="ls-card-pad ls-flex-col ls-gap-2" style="flex:1">
              <span class="ls-text-xs ls-font-bold" style="color:var(--ls-indigo-600)">{{ c.categoryName }}</span>
              <a [routerLink]="['/courses', c.id]" class="ls-font-bold ls-text-primary">{{ c.title }}</a>
              <span class="ls-text-xs ls-text-muted">{{ c.instructorName }} · {{ c.durationHours }}h · {{ c.level }}</span>
              <div class="ls-flex ls-gap-2 ls-mt-3" style="margin-top:auto; padding-top:12px">
                <button type="button" class="ls-btn ls-btn-primary ls-btn-sm" style="flex:1" (click)="enroll(c.id)">Enrol Now</button>
                <button type="button" class="ls-btn ls-btn-secondary ls-btn-sm" (click)="remove(c.id)" aria-label="Remove">
                  <ls-icon name="trash" [size]="15" />
                </button>
              </div>
            </div>
          </div>
        }
      </div>
    } @else {
      <div class="ls-card">
        <ls-empty-state
          icon="heart"
          title="Your wishlist is empty"
          description="Tap the heart icon on any course card to save it for later."
          actionLabel="Explore Courses"
          (action)="goCatalog()"
        />
      </div>
    }
  `,
})
export class StudentWishlistComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly store = inject(LearnSphereStoreService);
  private readonly enrollmentApi = inject(EnrollmentApiService);
  private readonly courseApi = inject(CourseApiService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  private readonly liveSaved = signal<Course[]>([]);

  readonly savedCourses = computed(() => {
    if (!this.auth.isMockMode()) return this.liveSaved();
    const u = this.auth.currentUser();
    if (!u) return [];
    return this.store
      .getWishlistIds(u.id)
      .map((id) => this.store.getCourseById(id))
      .filter((c): c is NonNullable<typeof c> => !!c);
  });

  ngOnInit(): void {
    if (!this.auth.isMockMode()) {
      this.reloadLive();
    }
  }

  private reloadLive(): void {
    this.enrollmentApi.listWishlist().subscribe({
      next: (items) => {
        if (!items.length) {
          this.liveSaved.set([]);
          return;
        }
        forkJoin(
          items.map((i) => this.courseApi.getCourseById(i.courseId).pipe(catchError(() => of(null))))
        ).subscribe((courses) => {
          this.liveSaved.set(courses.filter((c): c is NonNullable<typeof c> => !!c).map((c) => mapCourseDto(c)));
        });
      },
      error: (err: unknown) => this.toast.error('Failed to load wishlist', parseProblemDetail(err).detail),
    });
  }

  enroll(courseId: string): void {
    const u = this.auth.currentUser();
    if (!u) return;
    if (!this.auth.isMockMode()) {
      this.enrollmentApi.enroll(courseId).subscribe({
        next: () => {
          this.toast.success('Enrolled!', 'Course added to My Courses.');
          this.remove(courseId);
        },
        error: (err: unknown) => this.toast.error('Enrollment failed', parseProblemDetail(err).detail),
      });
      return;
    }
    const res = this.store.enrolInCourse(u, courseId);
    if (res.success) this.toast.success('Enrolled!', res.message);
    else this.toast.info('Notice', res.message);
  }

  remove(courseId: string): void {
    const u = this.auth.currentUser();
    if (!u) return;
    if (!this.auth.isMockMode()) {
      this.enrollmentApi.removeFromWishlist(courseId).subscribe({
        next: () => {
          this.liveSaved.update((list) => list.filter((c) => c.id !== courseId));
          this.toast.info('Removed from wishlist');
        },
        error: (err: unknown) => this.toast.error('Could not remove item', parseProblemDetail(err).detail),
      });
      return;
    }
    this.store.toggleWishlist(u.id, courseId);
    this.toast.info('Removed from wishlist');
  }

  goCatalog(): void {
    this.router.navigateByUrl('/courses');
  }
}
