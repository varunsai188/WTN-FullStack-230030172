import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { extractPageContent, mapCourseDto, mapUserProfileToUser, parseProblemDetail } from '../../core/mappers/api.mappers';
import { Course, User } from '../../core/models/lms.models';
import { CourseApiService } from '../../core/services/api/course-api.service';
import { UserApiService } from '../../core/services/api/user-api.service';
import { AuthService } from '../../core/services/auth.service';
import { LearnSphereStoreService } from '../../core/services/learnsphere-store.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon.component';

@Component({
  selector: 'ls-admin-instructors',
  standalone: true,
  imports: [IconComponent],
  template: `
    <div class="ls-page-header">
      <div>
        <h1 class="ls-page-title">Instructor Management</h1>
        <p class="ls-page-subtitle">Verify faculty credentials and inspect teaching reach across LearnSphere.</p>
      </div>
    </div>

    <div class="ls-card">
      <div class="ls-table-wrap">
        <table class="ls-table">
          <thead>
            <tr>
              <th>Instructor</th>
              <th>Courses</th>
              <th>Learners</th>
              <th>Avg Rating</th>
              <th>Verification</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            @for (ins of instructors(); track ins.id) {
              <tr>
                <td>
                  <div class="ls-flex ls-items-center ls-gap-3">
                    <span class="ls-avatar ls-avatar-sm" [style.background]="ins.avatarColor">{{ ins.avatarInitials }}</span>
                    <div>
                      <div class="ls-font-semibold ls-text-primary">{{ ins.name }}</div>
                      <div class="ls-text-xs ls-text-muted">{{ ins.headline }}</div>
                    </div>
                  </div>
                </td>
                <td>{{ courseCount(ins.id) }}</td>
                <td>{{ (ins.totalStudents ?? 0).toLocaleString() }}</td>
                <td>★ {{ ins.rating?.toFixed(1) ?? 'New' }}</td>
                <td>
                  <span class="ls-badge" [class]="ins.verified ? 'ls-badge-success' : 'ls-badge-warning'">
                    <ls-icon [name]="ins.verified ? 'shield-check' : 'alert-circle'" [size]="12" />
                    {{ ins.verified ? 'Verified' : 'Unverified' }}
                  </span>
                </td>
                <td>
                  <button type="button" class="ls-btn ls-btn-soft ls-btn-sm" (click)="toggleVerify(ins.id)">
                    {{ ins.verified ? 'Remove Badge' : 'Verify Faculty' }}
                  </button>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
})
export class AdminInstructorsComponent implements OnInit {
  private readonly store = inject(LearnSphereStoreService);
  private readonly auth = inject(AuthService);
  private readonly userApi = inject(UserApiService);
  private readonly courseApi = inject(CourseApiService);
  private readonly toast = inject(ToastService);

  private readonly liveInstructors = signal<User[]>([]);
  private readonly liveCourses = signal<Course[]>([]);

  readonly instructors = computed(() =>
    this.auth.isMockMode() ? this.store.instructors() : this.liveInstructors()
  );

  ngOnInit(): void {
    if (this.auth.isMockMode()) return;
    forkJoin({
      users: this.userApi.listUsers({ role: 'INSTRUCTOR', page: 0, size: 100 }),
      courses: this.courseApi.listAdminCourses({ page: 0, size: 100 }).pipe(catchError(() => of(null))),
    }).subscribe({
      next: ({ users, courses }) => {
        this.liveInstructors.set(extractPageContent(users).map((u) => mapUserProfileToUser(u)));
        if (courses) {
          this.liveCourses.set(extractPageContent(courses).map((c) => mapCourseDto(c)));
        }
      },
      error: (err: unknown) => this.toast.error('Failed to load instructors', parseProblemDetail(err).detail),
    });
  }

  courseCount(id: string): number {
    const cs = this.auth.isMockMode() ? this.store.courses() : this.liveCourses();
    return cs.filter((c) => c.instructorId === id).length;
  }

  toggleVerify(id: string): void {
    if (!this.auth.isMockMode()) {
      this.toast.info('Not available', 'Instructor verification toggle is not exposed by user-service yet.');
      return;
    }
    this.store.toggleInstructorVerified(id);
    this.toast.success('Instructor verification updated');
  }
}
