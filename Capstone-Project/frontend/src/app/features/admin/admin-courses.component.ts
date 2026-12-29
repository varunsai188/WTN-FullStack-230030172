import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { extractPageContent, mapCategoryDto, mapCourseDto, parseProblemDetail } from '../../core/mappers/api.mappers';
import { Category, Course } from '../../core/models/lms.models';
import { CourseApiService } from '../../core/services/api/course-api.service';
import { AuthService } from '../../core/services/auth.service';
import { LearnSphereStoreService } from '../../core/services/learnsphere-store.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon.component';

@Component({
  selector: 'ls-admin-courses',
  standalone: true,
  imports: [FormsModule, RouterLink, IconComponent],
  template: `
    <div class="ls-page-header">
      <div>
        <h1 class="ls-page-title">Course Management</h1>
        <p class="ls-page-subtitle">Oversee the complete course catalog, featured placements, and archive states.</p>
      </div>
      <a routerLink="/admin/approvals" class="ls-btn ls-btn-primary ls-btn-sm">
        <ls-icon name="shield-check" [size]="15" /> Review Pending Queue
      </a>
    </div>

    <div class="ls-card">
      <div class="ls-toolbar">
        <div class="ls-input-wrap ls-search-box">
          <span class="ls-input-icon"><ls-icon name="search" [size]="16" /></span>
          <input type="text" class="ls-input" [ngModel]="query()" (ngModelChange)="query.set($event); page.set(1)" placeholder="Search courses or instructors..." />
        </div>
        <div class="ls-toolbar-filters">
          <select class="ls-select" style="width:auto" [ngModel]="categoryFilter()" (ngModelChange)="categoryFilter.set($event); page.set(1)">
            <option value="">All Categories</option>
            @for (cat of categories(); track cat.id) {
              <option [value]="cat.id">{{ cat.name }}</option>
            }
          </select>
          <select class="ls-select" style="width:auto" [ngModel]="statusFilter()" (ngModelChange)="statusFilter.set($event); page.set(1)">
            <option value="">All Statuses</option>
            <option value="PUBLISHED">Published</option>
            <option value="PENDING_APPROVAL">Pending Approval</option>
            <option value="DRAFT">Draft</option>
            <option value="REJECTED">Rejected</option>
            <option value="ARCHIVED">Archived</option>
          </select>
        </div>
      </div>

      <div class="ls-table-wrap">
        <table class="ls-table">
          <thead>
            <tr>
              <th>Course</th>
              <th>Instructor</th>
              <th>Category</th>
              <th>Enrolled</th>
              <th>Status</th>
              <th>Featured</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            @for (c of paged(); track c.id) {
              <tr>
                <td>
                  <div class="ls-font-semibold ls-text-primary">{{ c.title }}</div>
                  <div class="ls-text-xs ls-text-muted">{{ c.level }} · {{ c.durationHours }}h</div>
                </td>
                <td>{{ c.instructorName }}</td>
                <td>{{ c.categoryName }}</td>
                <td>{{ c.enrolledCount.toLocaleString() }}</td>
                <td><span class="ls-badge" [class]="statusClass(c.status)">{{ c.status.replace('_', ' ') }}</span></td>
                <td>
                  <button type="button" class="ls-btn ls-btn-sm" [class]="c.featured ? 'ls-btn-accent' : 'ls-btn-secondary'" (click)="toggleFeatured(c.id)">
                    {{ c.featured ? 'Featured' : 'Standard' }}
                  </button>
                </td>
                <td>
                  <button
                    type="button"
                    class="ls-btn ls-btn-sm"
                    [class]="c.status === 'ARCHIVED' ? 'ls-btn-soft' : 'ls-btn-danger-soft'"
                    (click)="toggleArchive(c.id, c.status)"
                  >
                    {{ c.status === 'ARCHIVED' ? 'Restore' : 'Archive' }}
                  </button>
                </td>
              </tr>
            } @empty {
              <tr><td colspan="7" style="text-align:center; padding:32px" class="ls-text-muted">No courses match your filters.</td></tr>
            }
          </tbody>
        </table>
      </div>

      <div class="ls-pagination">
        <span>Showing {{ paged().length }} of {{ filtered().length }} courses</span>
        <div class="ls-pagination-btns">
          <button type="button" class="ls-page-btn" [disabled]="page() <= 1" (click)="page.set(page() - 1)">Prev</button>
          <span class="ls-page-btn active">{{ page() }} / {{ totalPages() }}</span>
          <button type="button" class="ls-page-btn" [disabled]="page() >= totalPages()" (click)="page.set(page() + 1)">Next</button>
        </div>
      </div>
    </div>
  `,
})
export class AdminCoursesComponent implements OnInit {
  readonly store = inject(LearnSphereStoreService);
  private readonly auth = inject(AuthService);
  private readonly courseApi = inject(CourseApiService);
  private readonly toast = inject(ToastService);

  readonly query = signal('');
  readonly categoryFilter = signal('');
  readonly statusFilter = signal('');
  readonly page = signal(1);
  readonly pageSize = 6;
  private readonly liveCourses = signal<Course[]>([]);
  private readonly liveCategories = signal<Category[]>([]);

  readonly categories = computed(() =>
    this.auth.isMockMode() ? this.store.categories() : this.liveCategories()
  );

  readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    const list = this.auth.isMockMode() ? this.store.courses() : this.liveCourses();
    return list.filter((c) => {
      if (this.categoryFilter() && c.categoryId !== this.categoryFilter()) return false;
      if (this.statusFilter() && c.status !== this.statusFilter()) return false;
      if (q && !`${c.title} ${c.instructorName}`.toLowerCase().includes(q)) return false;
      return true;
    });
  });

  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.filtered().length / this.pageSize)));
  readonly paged = computed(() => {
    const start = (this.page() - 1) * this.pageSize;
    return this.filtered().slice(start, start + this.pageSize);
  });

  ngOnInit(): void {
    if (this.auth.isMockMode()) return;
    this.courseApi.listCategories().subscribe({
      next: (cats) => this.liveCategories.set(cats.map((c) => mapCategoryDto(c))),
      error: () => undefined,
    });
    this.reloadLive();
  }

  private reloadLive(): void {
    this.courseApi.listAdminCourses({ page: 0, size: 100 }).subscribe({
      next: (res) => this.liveCourses.set(extractPageContent(res).map((c) => mapCourseDto(c))),
      error: (err: unknown) => this.toast.error('Failed to load courses', parseProblemDetail(err).detail),
    });
  }

  toggleFeatured(id: string): void {
    if (!this.auth.isMockMode()) {
      const target = this.liveCourses().find((c) => c.id === id);
      if (!target) return;
      this.courseApi.setFeatured(id, !target.featured).subscribe({
        next: () => {
          this.toast.success('Featured placement updated');
          this.reloadLive();
        },
        error: (err: unknown) => this.toast.error('Update failed', parseProblemDetail(err).detail),
      });
      return;
    }
    this.store.toggleCourseFeatured(id);
    this.toast.success('Featured placement updated');
  }

  toggleArchive(id: string, status: string): void {
    const next = status === 'ARCHIVED' ? 'PUBLISHED' : 'ARCHIVED';
    if (!this.auth.isMockMode()) {
      this.courseApi.setStatus(id, next).subscribe({
        next: () => {
          this.toast.info(next === 'PUBLISHED' ? 'Course restored' : 'Course archived');
          this.reloadLive();
        },
        error: (err: unknown) => this.toast.error('Status update failed', parseProblemDetail(err).detail),
      });
      return;
    }
    this.store.setCourseStatus(id, next);
    this.toast.info(status === 'ARCHIVED' ? 'Course restored' : 'Course archived');
  }

  statusClass(s: string): string {
    switch (s) {
      case 'PUBLISHED': return 'ls-badge-success';
      case 'PENDING_APPROVAL': return 'ls-badge-warning';
      case 'REJECTED': return 'ls-badge-danger';
      default: return 'ls-badge-neutral';
    }
  }
}
