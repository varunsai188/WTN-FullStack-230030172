import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { extractPageContent, mapFeedbackDto, parseProblemDetail } from '../../core/mappers/api.mappers';
import { CourseFeedback } from '../../core/models/lms.models';
import { CourseApiService } from '../../core/services/api/course-api.service';
import { FeedbackApiService } from '../../core/services/api/feedback-api.service';
import { AuthService } from '../../core/services/auth.service';
import { LearnSphereStoreService } from '../../core/services/learnsphere-store.service';
import { ToastService } from '../../core/services/toast.service';
import { BarChartComponent, ChartDataPoint } from '../../shared/components/charts.component';

@Component({
  selector: 'ls-instructor-feedback',
  standalone: true,
  imports: [FormsModule, BarChartComponent],
  template: `
    <div class="ls-page-header">
      <div>
        <h1 class="ls-page-title">Course Feedback &amp; Reviews</h1>
        <p class="ls-page-subtitle">Read learner ratings and reply directly to feedback on your courses.</p>
      </div>
    </div>

    <div class="ls-grid ls-grid-1-2">
      <div class="ls-card">
        <div class="ls-card-header"><h2 class="ls-card-title">Rating Distribution</h2></div>
        <div class="ls-card-pad">
          <ls-bar-chart [data]="ratingDist()" color="#d97706" [height]="210" />
        </div>
      </div>

      <div class="ls-flex-col ls-gap-4">
        @for (fb of myFeedback(); track fb.id) {
          <div class="ls-card ls-card-pad">
            <div class="ls-flex ls-justify-between ls-items-center ls-gap-2">
              <div>
                <strong class="ls-text-primary">{{ fb.studentName }}</strong>
                <span class="ls-text-xs ls-text-muted"> · {{ courseTitle(fb.courseId) }}</span>
              </div>
              <span style="color:#d97706; font-weight:700">{{ '★'.repeat(fb.rating) }}</span>
            </div>
            <p class="ls-text-sm ls-mt-2" style="line-height:1.6">{{ fb.comment }}</p>

            @if (fb.instructorReply) {
              <div class="ls-alert ls-alert-indigo ls-mt-3">
                <div class="ls-text-xs"><strong>Your Reply:</strong> {{ fb.instructorReply }}</div>
              </div>
            } @else {
              <div class="ls-flex ls-gap-2 ls-mt-3">
                <input
                  type="text"
                  class="ls-input"
                  [ngModel]="replies()[fb.id] || ''"
                  (ngModelChange)="setReply(fb.id, $event)"
                  placeholder="Write a helpful response..."
                />
                <button type="button" class="ls-btn ls-btn-primary ls-btn-sm" (click)="sendReply(fb.id)">Reply</button>
              </div>
            }
          </div>
        } @empty {
          <div class="ls-card ls-card-pad-lg" style="text-align:center">
            <p class="ls-text-muted">No course reviews received yet for your courses.</p>
          </div>
        }
      </div>
    </div>
  `,
})
export class InstructorFeedbackComponent implements OnInit {
  readonly store = inject(LearnSphereStoreService);
  private readonly auth = inject(AuthService);
  private readonly feedbackApi = inject(FeedbackApiService);
  private readonly courseApi = inject(CourseApiService);
  private readonly toast = inject(ToastService);
  readonly replies = signal<Record<string, string>>({});
  private readonly liveFeedback = signal<CourseFeedback[]>([]);
  private readonly liveCourseTitles = signal<Record<string, string>>({});

  readonly myFeedback = computed(() => {
    if (!this.auth.isMockMode()) return this.liveFeedback();
    const u = this.auth.currentUser();
    if (!u) return [];
    const myCourseIds = new Set(
      this.store.courses().filter((c) => c.instructorId === u.id).map((c) => c.id)
    );
    return this.store.feedback().filter((f) => myCourseIds.has(f.courseId) && f.status !== 'HIDDEN');
  });

  readonly ratingDist = computed<ChartDataPoint[]>(() => {
    const fbs = this.myFeedback();
    return [5, 4, 3, 2, 1].map((star) => ({
      label: `${star}★`,
      value: fbs.filter((f) => f.rating === star).length,
    }));
  });

  ngOnInit(): void {
    if (!this.auth.isMockMode()) {
      this.courseApi.listMyCourses(0, 100).subscribe({
        next: (page) => {
          const mapObj: Record<string, string> = {};
          for (const c of extractPageContent(page)) mapObj[c.id] = c.title;
          this.liveCourseTitles.set(mapObj);
        },
        error: () => undefined,
      });
      this.reloadLive();
    }
  }

  private reloadLive(): void {
    this.feedbackApi.listInstructorFeedback(0, 100).subscribe({
      next: (page) => this.liveFeedback.set(extractPageContent(page).map((f) => mapFeedbackDto(f))),
      error: (err: unknown) => this.toast.error('Failed to load feedback', parseProblemDetail(err).detail),
    });
  }

  courseTitle(id: string): string {
    if (!this.auth.isMockMode()) return this.liveCourseTitles()[id] ?? 'Course';
    return this.store.getCourseById(id)?.title ?? 'Course';
  }

  setReply(id: string, val: string): void {
    this.replies.update((m) => ({ ...m, [id]: val }));
  }

  sendReply(id: string): void {
    const text = (this.replies()[id] ?? '').trim();
    if (!text) return;
    if (!this.auth.isMockMode()) {
      this.feedbackApi.replyToFeedback(id, text).subscribe({
        next: () => {
          this.toast.success('Reply posted');
          this.reloadLive();
        },
        error: (err: unknown) => this.toast.error('Reply failed', parseProblemDetail(err).detail),
      });
      return;
    }
    this.store.replyToFeedback(id, text);
    this.toast.success('Reply posted');
  }
}
