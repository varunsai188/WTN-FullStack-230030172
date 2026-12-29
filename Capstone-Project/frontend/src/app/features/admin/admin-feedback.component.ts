import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { extractPageContent, mapFeedbackDto, parseProblemDetail } from '../../core/mappers/api.mappers';
import { CourseFeedback } from '../../core/models/lms.models';
import { CourseApiService } from '../../core/services/api/course-api.service';
import { FeedbackApiService } from '../../core/services/api/feedback-api.service';
import { AuthService } from '../../core/services/auth.service';
import { LearnSphereStoreService } from '../../core/services/learnsphere-store.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon.component';

@Component({
  selector: 'ls-admin-feedback',
  standalone: true,
  imports: [IconComponent],
  template: `
    <div class="ls-page-header">
      <div>
        <h1 class="ls-page-title">Feedback Moderation</h1>
        <p class="ls-page-subtitle">Ensure course reviews remain constructive, authentic, and helpful.</p>
      </div>
    </div>

    <div class="ls-card">
      <div class="ls-table-wrap">
        <table class="ls-table">
          <thead>
            <tr>
              <th>Learner</th>
              <th>Course</th>
              <th>Rating</th>
              <th>Comment</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            @for (fb of feedbackItems(); track fb.id) {
              <tr>
                <td class="ls-font-semibold ls-text-primary">{{ fb.studentName }}</td>
                <td>{{ courseTitle(fb.courseId) }}</td>
                <td style="color:#d97706; font-weight:700">{{ fb.rating }} ★</td>
                <td style="max-width:300px" class="ls-text-sm">{{ fb.comment }}</td>
                <td>
                  <span class="ls-badge" [class]="fb.status === 'VISIBLE' ? 'ls-badge-success' : fb.status === 'FLAGGED' ? 'ls-badge-warning' : 'ls-badge-neutral'">
                    {{ fb.status }}
                  </span>
                </td>
                <td>
                  <div class="ls-flex ls-gap-2">
                    <button type="button" class="ls-btn ls-btn-soft ls-btn-sm" (click)="moderate(fb.id, fb.status === 'VISIBLE' ? 'HIDDEN' : 'VISIBLE')">
                      {{ fb.status === 'VISIBLE' ? 'Hide' : 'Approve' }}
                    </button>
                    <button type="button" class="ls-btn ls-btn-danger-soft ls-btn-sm" (click)="remove(fb.id)">
                      <ls-icon name="trash" [size]="14" />
                    </button>
                  </div>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
})
export class AdminFeedbackComponent implements OnInit {
  readonly store = inject(LearnSphereStoreService);
  private readonly auth = inject(AuthService);
  private readonly feedbackApi = inject(FeedbackApiService);
  private readonly courseApi = inject(CourseApiService);
  private readonly toast = inject(ToastService);

  private readonly liveFeedback = signal<CourseFeedback[]>([]);
  private readonly liveCourseTitles = signal<Record<string, string>>({});

  readonly feedbackItems = computed(() =>
    this.auth.isMockMode() ? this.store.feedback() : this.liveFeedback()
  );

  ngOnInit(): void {
    if (this.auth.isMockMode()) return;
    this.courseApi.listAdminCourses({ page: 0, size: 100 }).subscribe({
      next: (res) => {
        const titles: Record<string, string> = {};
        for (const c of extractPageContent(res)) titles[c.id] = c.title;
        this.liveCourseTitles.set(titles);
      },
      error: () => undefined,
    });
    this.reloadLive();
  }

  private reloadLive(): void {
    this.feedbackApi.listAllFeedback(0, 100).subscribe({
      next: (res) => this.liveFeedback.set(extractPageContent(res).map((f) => mapFeedbackDto(f))),
      error: (err: unknown) => this.toast.error('Failed to load feedback', parseProblemDetail(err).detail),
    });
  }

  courseTitle(id: string): string {
    if (!this.auth.isMockMode()) return this.liveCourseTitles()[id] ?? 'Course';
    return this.store.getCourseById(id)?.title ?? 'Course';
  }

  moderate(id: string, status: 'VISIBLE' | 'HIDDEN'): void {
    if (!this.auth.isMockMode()) {
      this.feedbackApi.moderateFeedback(id, status).subscribe({
        next: () => {
          this.toast.success(`Review marked ${status.toLowerCase()}`);
          this.reloadLive();
        },
        error: (err: unknown) => this.toast.error('Moderation failed', parseProblemDetail(err).detail),
      });
      return;
    }
    this.store.moderateFeedback(id, status);
    this.toast.success(`Review marked ${status.toLowerCase()}`);
  }

  remove(id: string): void {
    if (!this.auth.isMockMode()) {
      this.feedbackApi.deleteFeedback(id).subscribe({
        next: () => {
          this.toast.info('Review deleted');
          this.reloadLive();
        },
        error: (err: unknown) => this.toast.error('Delete failed', parseProblemDetail(err).detail),
      });
      return;
    }
    this.store.deleteFeedback(id);
  }
}
