import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { extractPageContent, mapCourseDto, parseProblemDetail } from '../../core/mappers/api.mappers';
import { Course } from '../../core/models/lms.models';
import { CourseApiService } from '../../core/services/api/course-api.service';
import { AuthService } from '../../core/services/auth.service';
import { LearnSphereStoreService } from '../../core/services/learnsphere-store.service';
import { ToastService } from '../../core/services/toast.service';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { IconComponent } from '../../shared/components/icon.component';

@Component({
  selector: 'ls-admin-approvals',
  standalone: true,
  imports: [FormsModule, EmptyStateComponent, IconComponent],
  template: `
    <div class="ls-page-header">
      <div>
        <h1 class="ls-page-title">Course Approval Queue</h1>
        <p class="ls-page-subtitle">Review instructor submissions for quality standards before publishing to the live catalogue.</p>
      </div>
    </div>

    @if (pending().length) {
      <div class="ls-flex-col ls-gap-4">
        @for (c of pending(); track c.id) {
          <div class="ls-card ls-card-pad-lg">
            <div class="ls-flex ls-gap-5 ls-flex-wrap" style="align-items:flex-start">
              <img [src]="c.thumbnail" [alt]="c.title" style="width:220px; aspect-ratio:16/9; object-fit:cover; border-radius:12px" />
              <div style="flex:1; min-width:260px">
                <div class="ls-flex ls-items-center ls-gap-2 ls-flex-wrap">
                  <span class="ls-badge ls-badge-warning">Pending Review</span>
                  <span class="ls-badge ls-badge-primary">{{ c.categoryName }}</span>
                  <span class="ls-badge ls-badge-neutral">{{ c.level }}</span>
                </div>
                <h2 class="ls-mt-2" style="font-size:1.25rem">{{ c.title }}</h2>
                <p class="ls-text-sm ls-text-muted ls-mt-1">by <strong>{{ c.instructorName }}</strong> · {{ c.durationHours }}h · {{ store.getTotalLessons(c) }} lessons</p>
                <p class="ls-text-sm ls-mt-3" style="line-height:1.6">{{ c.description }}</p>

                <div class="ls-flex ls-gap-3 ls-mt-4 ls-flex-wrap">
                  <button type="button" class="ls-btn ls-btn-success ls-btn-sm" (click)="approve(c)">
                    <ls-icon name="check" [size]="15" /> Approve &amp; Publish
                  </button>
                  <button type="button" class="ls-btn ls-btn-danger-soft ls-btn-sm" (click)="rejectTarget.set(c); rejectReason = ''">
                    <ls-icon name="x" [size]="15" /> Request Revisions / Reject
                  </button>
                </div>
              </div>
            </div>
          </div>
        }
      </div>
    } @else {
      <div class="ls-card">
        <ls-empty-state
          icon="shield-check"
          title="All caught up!"
          description="No courses are currently awaiting approval. Newly submitted instructor courses will appear here automatically."
        />
      </div>
    }

    @if (rejectTarget(); as c) {
      <div class="ls-modal-backdrop" (click)="rejectTarget.set(null)">
        <div class="ls-modal" (click)="$event.stopPropagation()">
          <div class="ls-modal-header">
            <h3 class="ls-card-title">Return Course with Feedback</h3>
            <button type="button" class="ls-btn-icon" (click)="rejectTarget.set(null)"><ls-icon name="x" [size]="19" /></button>
          </div>
          <div class="ls-modal-body">
            <p class="ls-text-sm ls-text-muted ls-mb-3">Provide clear guidance for <strong>{{ c.instructorName }}</strong> on <strong>{{ c.title }}</strong>.</p>
            <textarea class="ls-textarea" rows="4" [(ngModel)]="rejectReason" placeholder="e.g. Please add at least two downloadable labs and expand section summaries."></textarea>
          </div>
          <div class="ls-modal-footer">
            <button type="button" class="ls-btn ls-btn-secondary" (click)="rejectTarget.set(null)">Cancel</button>
            <button type="button" class="ls-btn ls-btn-danger" [disabled]="!rejectReason.trim()" (click)="confirmReject(c)">Send Revision Request</button>
          </div>
        </div>
      </div>
    }
  `,
})
export class AdminApprovalsComponent implements OnInit {
  readonly store = inject(LearnSphereStoreService);
  private readonly auth = inject(AuthService);
  private readonly courseApi = inject(CourseApiService);
  private readonly toast = inject(ToastService);

  readonly rejectTarget = signal<Course | null>(null);
  rejectReason = '';
  private readonly livePending = signal<Course[]>([]);

  readonly pending = computed(() =>
    this.auth.isMockMode()
      ? this.store.courses().filter((c) => c.status === 'PENDING_APPROVAL')
      : this.livePending()
  );

  ngOnInit(): void {
    if (!this.auth.isMockMode()) {
      this.reloadLive();
    }
  }

  private reloadLive(): void {
    this.courseApi.listAdminCourses({ status: 'PENDING_APPROVAL', page: 0, size: 100 }).subscribe({
      next: (res) => this.livePending.set(extractPageContent(res).map((c) => mapCourseDto(c))),
      error: (err: unknown) => this.toast.error('Failed to load approvals', parseProblemDetail(err).detail),
    });
  }

  approve(course: Course): void {
    const admin = this.auth.currentUser();
    if (!admin) return;
    if (!this.auth.isMockMode()) {
      this.courseApi.approveCourse(course.id).subscribe({
        next: () => {
          this.toast.success('Course published!', `"${course.title}" is now live in the public catalogue.`);
          this.reloadLive();
        },
        error: (err: unknown) => this.toast.error('Approval failed', parseProblemDetail(err).detail),
      });
      return;
    }
    this.store.approveCourse(admin, course.id);
    this.toast.success('Course published!', `"${course.title}" is now live in the public catalogue.`);
  }

  confirmReject(course: Course): void {
    const admin = this.auth.currentUser();
    if (!admin || !this.rejectReason.trim()) return;
    if (!this.auth.isMockMode()) {
      this.courseApi.rejectCourse(course.id, this.rejectReason.trim()).subscribe({
        next: () => {
          this.rejectTarget.set(null);
          this.toast.warning('Course returned for revisions', course.title);
          this.reloadLive();
        },
        error: (err: unknown) => this.toast.error('Rejection failed', parseProblemDetail(err).detail),
      });
      return;
    }
    this.store.rejectCourse(admin, course.id, this.rejectReason.trim());
    this.rejectTarget.set(null);
    this.toast.warning('Course returned for revisions', course.title);
  }
}
