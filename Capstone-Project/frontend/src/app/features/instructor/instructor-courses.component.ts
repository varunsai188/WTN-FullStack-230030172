import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { extractPageContent, mapCourseDto, parseProblemDetail } from '../../core/mappers/api.mappers';
import { Course } from '../../core/models/lms.models';
import { CourseApiService } from '../../core/services/api/course-api.service';
import { AuthService } from '../../core/services/auth.service';
import { LearnSphereStoreService } from '../../core/services/learnsphere-store.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon.component';

@Component({
  selector: 'ls-instructor-courses',
  standalone: true,
  imports: [RouterLink, FormsModule, IconComponent],
  template: `
    <div class="ls-page-header">
      <div>
        <h1 class="ls-page-title">My Courses</h1>
        <p class="ls-page-subtitle">Manage drafts, submit courses for administrator approval, and update published content.</p>
      </div>
      <a routerLink="/instructor/courses/new" class="ls-btn ls-btn-primary ls-btn-sm">
        <ls-icon name="plus" [size]="15" /> Create Course
      </a>
    </div>

    <div class="ls-card">
      <div class="ls-toolbar">
        <div class="ls-input-wrap ls-search-box">
          <span class="ls-input-icon"><ls-icon name="search" [size]="16" /></span>
          <input type="text" class="ls-input" [ngModel]="query()" (ngModelChange)="query.set($event)" placeholder="Search my courses..." />
        </div>
        <select class="ls-select" style="width:auto; min-width:170px" [ngModel]="statusFilter()" (ngModelChange)="statusFilter.set($event)">
          <option value="">All Statuses</option>
          <option value="DRAFT">Draft</option>
          <option value="PENDING_APPROVAL">Pending Approval</option>
          <option value="PUBLISHED">Published</option>
          <option value="REJECTED">Rejected</option>
        </select>
      </div>

      <div class="ls-table-wrap">
        <table class="ls-table">
          <thead>
            <tr>
              <th>Course</th>
              <th>Category</th>
              <th>Level</th>
              <th>Lessons</th>
              <th>Students</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            @for (c of filtered(); track c.id) {
              <tr>
                <td>
                  <div class="ls-flex ls-items-center ls-gap-3">
                    <img [src]="c.thumbnail" [alt]="c.title" style="width:56px; height:36px; border-radius:6px; object-fit:cover" />
                    <div>
                      <div class="ls-font-semibold ls-text-primary">{{ c.title }}</div>
                      <div class="ls-text-xs ls-text-muted">{{ c.price === 0 ? 'Free' : '$' + c.price }} · {{ c.durationHours }}h</div>
                    </div>
                  </div>
                </td>
                <td>{{ c.categoryName }}</td>
                <td><span class="ls-badge ls-badge-neutral">{{ c.level }}</span></td>
                <td>{{ auth.isMockMode() ? store.getTotalLessons(c) : '—' }}</td>
                <td>{{ c.enrolledCount.toLocaleString() }}</td>
                <td>
                  <span class="ls-badge" [class]="statusBadge(c.status)">{{ c.status.replace('_', ' ') }}</span>
                  @if (c.rejectionReason) {
                    <div class="ls-text-xs" style="color:var(--ls-danger); margin-top:4px; max-width:200px">{{ c.rejectionReason }}</div>
                  }
                </td>
                <td>
                  <div class="ls-flex ls-gap-2 ls-flex-wrap">
                    <a [routerLink]="['/instructor/courses', c.id, 'edit']" class="ls-btn ls-btn-secondary ls-btn-sm">Edit</a>
                    @if (c.status === 'DRAFT' || c.status === 'REJECTED') {
                      <button type="button" class="ls-btn ls-btn-soft ls-btn-sm" (click)="submitApproval(c.id)">Submit</button>
                    }
                    <button type="button" class="ls-btn ls-btn-danger-soft ls-btn-sm" (click)="remove(c.id, c.title)">
                      <ls-icon name="trash" [size]="14" />
                    </button>
                  </div>
                </td>
              </tr>
            } @empty {
              <tr><td colspan="7" style="text-align:center; padding:32px" class="ls-text-muted">No courses found. Create your first course!</td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
})
export class InstructorCoursesComponent implements OnInit {
  readonly store = inject(LearnSphereStoreService);
  readonly auth = inject(AuthService);
  private readonly courseApi = inject(CourseApiService);
  private readonly toast = inject(ToastService);

  readonly query = signal('');
  readonly statusFilter = signal('');
  private readonly liveCourses = signal<Course[]>([]);

  readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    const st = this.statusFilter();
    const list = this.auth.isMockMode()
      ? this.store.courses().filter((c) => c.instructorId === this.auth.currentUser()?.id)
      : this.liveCourses();
    return list.filter((c) => {
      if (st && c.status !== st) return false;
      if (q && !c.title.toLowerCase().includes(q)) return false;
      return true;
    });
  });

  ngOnInit(): void {
    if (!this.auth.isMockMode()) {
      this.reloadLive();
    }
  }

  private reloadLive(): void {
    this.courseApi.listMyCourses(0, 100).subscribe({
      next: (page) => this.liveCourses.set(extractPageContent(page).map((c) => mapCourseDto(c))),
      error: (err: unknown) => this.toast.error('Failed to load courses', parseProblemDetail(err).detail),
    });
  }

  submitApproval(id: string): void {
    const u = this.auth.currentUser();
    if (!u) return;
    if (!this.auth.isMockMode()) {
      this.courseApi.submitForApproval(id).subscribe({
        next: () => {
          this.toast.success('Submitted for approval', 'An administrator will review your course shortly.');
          this.reloadLive();
        },
        error: (err: unknown) => this.toast.error('Submission failed', parseProblemDetail(err).detail),
      });
      return;
    }
    this.store.submitCourseForApproval(u, id);
    this.toast.success('Submitted for approval', 'An administrator will review your course shortly.');
  }

  remove(id: string, title: string): void {
    if (!this.auth.isMockMode()) {
      this.courseApi.deleteCourse(id).subscribe({
        next: () => {
          this.toast.info('Course removed', title);
          this.reloadLive();
        },
        error: (err: unknown) => this.toast.error('Could not delete course', parseProblemDetail(err).detail),
      });
      return;
    }
    this.store.deleteCourse(id);
    this.toast.info('Course removed', title);
  }

  statusBadge(s: string): string {
    switch (s) {
      case 'PUBLISHED': return 'ls-badge-success';
      case 'PENDING_APPROVAL': return 'ls-badge-warning';
      case 'REJECTED': return 'ls-badge-danger';
      default: return 'ls-badge-neutral';
    }
  }
}
