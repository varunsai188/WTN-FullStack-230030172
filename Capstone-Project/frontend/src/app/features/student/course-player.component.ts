import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import {
  mapCourseDto,
  mapCurriculumDto,
  mapEnrollmentDto,
  parseProblemDetail,
} from '../../core/mappers/api.mappers';
import { Course, Enrolment, Lesson } from '../../core/models/lms.models';
import { CertificateApiService } from '../../core/services/api/certificate-api.service';
import { ContentApiService } from '../../core/services/api/content-api.service';
import { CourseApiService } from '../../core/services/api/course-api.service';
import { EnrollmentApiService } from '../../core/services/api/enrollment-api.service';
import { AuthService } from '../../core/services/auth.service';
import { LearnSphereStoreService } from '../../core/services/learnsphere-store.service';
import { ToastService } from '../../core/services/toast.service';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { IconComponent } from '../../shared/components/icon.component';

@Component({
  selector: 'ls-course-player',
  standalone: true,
  imports: [RouterLink, FormsModule, IconComponent, EmptyStateComponent],
  template: `
    @if (course(); as c) {
      <div class="ls-page-header">
        <div>
          <a routerLink="/student/courses" class="ls-text-xs ls-font-semibold" style="color:var(--ls-indigo-700); display:inline-flex; align-items:center; gap:5px; margin-bottom:6px">
            <ls-icon name="arrow-left" [size]="14" /> Back to My Courses
          </a>
          <h1 class="ls-page-title">{{ c.title }}</h1>
          <p class="ls-page-subtitle">Instructor: {{ c.instructorName }} · {{ c.categoryName }}</p>
        </div>
        <div class="ls-player-prog-box ls-card">
          <div class="ls-flex ls-justify-between ls-text-xs ls-mb-1" style="margin-bottom:4px">
            <span class="ls-text-muted">Course Completion</span>
            <strong class="ls-text-primary">{{ progressPercent() }}%</strong>
          </div>
          <div class="ls-progress ls-progress-sm">
            <div class="ls-progress-fill" [class.success]="progressPercent() === 100" [style.width.%]="progressPercent()"></div>
          </div>
        </div>
      </div>

      <div class="ls-player-grid">
        <!-- Main Video & Content Column -->
        <div class="ls-flex-col ls-gap-5">
          @if (activeLesson(); as les) {
            <div class="ls-card ls-player-stage">
              <div class="ls-video-frame" [class.playing]="isPlaying()">
                <img [src]="c.thumbnail" [alt]="les.title" class="ls-video-bg" />
                <div class="ls-video-overlay">
                  <button type="button" class="ls-play-circle" (click)="isPlaying.set(!isPlaying())" [attr.aria-label]="isPlaying() ? 'Pause lesson' : 'Play lesson'">
                    <ls-icon [name]="isPlaying() ? 'pause' : 'play'" [size]="28" />
                  </button>
                  <div class="ls-video-caption">
                    <span class="ls-badge ls-badge-primary">{{ les.type }}</span>
                    <h3>{{ les.title }}</h3>
                    <span>{{ isPlaying() ? 'Playing preview stream (demo player)' : 'Click play to begin lesson preview' }} · {{ les.durationMinutes }} min</span>
                  </div>
                </div>
                <div class="ls-video-bar">
                  <div class="ls-video-bar-fill" [style.width.%]="isPlaying() ? 42 : 0"></div>
                </div>
              </div>

              <div class="ls-player-controls">
                <button type="button" class="ls-btn ls-btn-secondary ls-btn-sm" [disabled]="!prevLesson()" (click)="selectLesson(prevLesson()!)">
                  <ls-icon name="chevron-left" [size]="16" /> Previous Lesson
                </button>
                <button
                  type="button"
                  class="ls-btn ls-btn-sm"
                  [class]="isLessonCompleted(les.id) ? 'ls-btn-success' : 'ls-btn-primary'"
                  (click)="toggleComplete(les)"
                >
                  <ls-icon [name]="isLessonCompleted(les.id) ? 'check-circle' : 'check'" [size]="16" />
                  {{ isLessonCompleted(les.id) ? 'Completed' : 'Mark as Complete' }}
                </button>
                <button type="button" class="ls-btn ls-btn-secondary ls-btn-sm" [disabled]="!nextLesson()" (click)="selectLesson(nextLesson()!)">
                  Next Lesson <ls-icon name="chevron-right" [size]="16" />
                </button>
              </div>
            </div>

            <div class="ls-card">
              <div class="ls-card-header">
                <div class="ls-tabs">
                  <button type="button" class="ls-tab" [class.active]="activeTab() === 'overview'" (click)="activeTab.set('overview')">Overview</button>
                  <button type="button" class="ls-tab" [class.active]="activeTab() === 'resources'" (click)="activeTab.set('resources')">Resources ({{ les.resources.length }})</button>
                  <button type="button" class="ls-tab" [class.active]="activeTab() === 'notes'" (click)="activeTab.set('notes')">My Notes</button>
                </div>
              </div>
              <div class="ls-card-pad">
                @switch (activeTab()) {
                  @case ('overview') {
                    <h3 style="font-size:1.1rem">{{ les.title }}</h3>
                    <p class="ls-text-sm ls-text-muted ls-mt-2">{{ les.summary }}</p>
                    <hr class="ls-divider" />
                    <p style="line-height:1.7; font-size:0.93rem">{{ les.content }}</p>
                  }
                  @case ('resources') {
                    @if (les.resources.length) {
                      <div class="ls-flex-col ls-gap-3">
                        @for (res of les.resources; track res.id) {
                          <div class="ls-res-row">
                            <div class="ls-res-icon"><ls-icon name="file-text" [size]="17" /></div>
                            <div style="flex:1">
                              <div class="ls-font-semibold ls-text-sm ls-text-primary">{{ res.title }}</div>
                              <div class="ls-text-xs ls-text-muted">{{ res.type }}{{ res.size ? ' · ' + res.size : '' }}</div>
                            </div>
                            @if (!auth.isMockMode() && res.url) {
                              <a [href]="res.url" target="_blank" rel="noopener noreferrer" class="ls-btn ls-btn-soft ls-btn-sm">
                                <ls-icon name="download" [size]="14" /> Open
                              </a>
                            } @else {
                              <button type="button" class="ls-btn ls-btn-soft ls-btn-sm" (click)="toast.info('Demo resource', 'Connect the live backend to access stored course resources.')">
                                <ls-icon name="download" [size]="14" /> Download
                              </button>
                            }
                          </div>
                        }
                      </div>
                    } @else {
                      <p class="ls-text-sm ls-text-muted">No downloadable attachments for this lesson.</p>
                    }
                  }
                  @case ('notes') {
                    <label class="ls-label">Personal Study Notes</label>
                    <textarea
                      class="ls-textarea ls-mt-2"
                      rows="5"
                      [(ngModel)]="lessonNotes"
                      placeholder="Jot down key takeaways, timestamps, or questions..."
                    ></textarea>
                    <button type="button" class="ls-btn ls-btn-primary ls-btn-sm ls-mt-3" (click)="saveNote()">Save Note</button>
                  }
                }
              </div>
            </div>
          } @else {
            <div class="ls-card">
              <ls-empty-state icon="video" title="No lessons available yet" description="The instructor is still adding curriculum items to this course." />
            </div>
          }
        </div>

        <!-- Lesson Sidebar -->
        <aside class="ls-card ls-player-sidebar">
          <div class="ls-card-header">
            <div>
              <h2 class="ls-card-title">Course Content</h2>
              <p class="ls-card-subtitle">{{ completedCount() }} of {{ flatLessons().length }} lessons complete</p>
            </div>
          </div>
          <div class="ls-curr-scroll">
            @for (sec of c.sections; track sec.id) {
              <div class="ls-p-sec">
                <div class="ls-p-sec-title">Section {{ sec.order }}: {{ sec.title }}</div>
                @for (les of sec.lessons; track les.id) {
                  <button
                    type="button"
                    class="ls-p-les"
                    [class.active]="activeLesson()?.id === les.id"
                    (click)="selectLesson(les)"
                  >
                    <span class="ls-p-check" [class.done]="isLessonCompleted(les.id)">
                      <ls-icon [name]="isLessonCompleted(les.id) ? 'check' : (les.type === 'VIDEO' ? 'play' : 'file-text')" [size]="12" />
                    </span>
                    <div class="ls-p-les-info">
                      <span class="ls-p-les-title">{{ les.title }}</span>
                      <span class="ls-p-les-meta">{{ les.type }} · {{ les.durationMinutes }} min</span>
                    </div>
                  </button>
                }
              </div>
            }
          </div>
        </aside>
      </div>
    } @else {
      <div class="ls-card">
        <ls-empty-state icon="book-open" title="Course not found" description="Select a course from My Courses to begin learning." />
      </div>
    }
  `,
  styles: [
    `
      .ls-player-prog-box { padding: 12px 16px; min-width: 210px; }
      .ls-player-grid {
        display: grid;
        grid-template-columns: minmax(0, 1.85fr) minmax(290px, 360px);
        gap: 22px;
        align-items: start;
      }
      .ls-player-stage { overflow: hidden; }
      .ls-video-frame {
        position: relative; aspect-ratio: 16 / 9; background: #0f172a; overflow: hidden;
      }
      .ls-video-bg { width: 100%; height: 100%; object-fit: cover; opacity: 0.42; transition: opacity 250ms ease; }
      .ls-video-frame.playing .ls-video-bg { opacity: 0.62; }
      .ls-video-overlay {
        position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center;
        justify-content: center; text-align: center; padding: 24px; gap: 16px;
        background: linear-gradient(180deg, rgba(15, 23, 42, 0.35), rgba(15, 23, 42, 0.78));
      }
      .ls-play-circle {
        width: 72px; height: 72px; border-radius: 50%; border: 2px solid rgba(255, 255, 255, 0.4);
        background: rgba(55, 48, 163, 0.92); color: #ffffff; cursor: pointer;
        display: flex; align-items: center; justify-content: center;
        box-shadow: 0 12px 30px rgba(15, 23, 42, 0.45); transition: transform 160ms ease;
      }
      .ls-play-circle:hover { transform: scale(1.06); }
      .ls-video-caption { color: #e2e8f0; display: flex; flex-direction: column; align-items: center; gap: 6px; }
      .ls-video-caption h3 { color: #ffffff; font-size: 1.25rem; }
      .ls-video-caption span { font-size: 0.84rem; color: #cbd5e1; }
      .ls-video-bar { position: absolute; left: 0; right: 0; bottom: 0; height: 4px; background: rgba(255, 255, 255, 0.2); }
      .ls-video-bar-fill { height: 100%; background: #60a5fa; transition: width 400ms ease; }
      .ls-player-controls {
        padding: 14px 18px; display: flex; align-items: center; justify-content: space-between;
        gap: 10px; flex-wrap: wrap; background: #ffffff; border-top: 1px solid var(--ls-border);
      }
      .ls-res-row {
        display: flex; align-items: center; gap: 12px; padding: 12px;
        border: 1px solid var(--ls-border); border-radius: 10px;
      }
      .ls-res-icon {
        width: 38px; height: 38px; border-radius: 9px; background: var(--ls-indigo-50);
        color: var(--ls-indigo-700); display: flex; align-items: center; justify-content: center;
      }
      .ls-player-sidebar { position: sticky; top: 88px; overflow: hidden; }
      .ls-curr-scroll { max-height: 620px; overflow-y: auto; }
      .ls-p-sec-title {
        padding: 10px 16px; background: var(--ls-surface-muted); border-bottom: 1px solid var(--ls-border);
        border-top: 1px solid var(--ls-border); font-size: 0.78rem; font-weight: 700; color: var(--ls-text-muted);
        text-transform: uppercase; letter-spacing: 0.03em;
      }
      .ls-p-sec:first-child .ls-p-sec-title { border-top: none; }
      .ls-p-les {
        width: 100%; border: none; background: transparent; padding: 12px 16px;
        display: flex; align-items: flex-start; gap: 11px; text-align: left; cursor: pointer;
        border-bottom: 1px solid #f1f5f9; transition: background 140ms ease;
      }
      .ls-p-les:hover { background: #f8fafc; }
      .ls-p-les.active { background: var(--ls-indigo-50); }
      .ls-p-check {
        width: 22px; height: 22px; border-radius: 50%; border: 1.5px solid #cbd5e1;
        display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;
        color: #64748b; margin-top: 2px;
      }
      .ls-p-check.done { background: var(--ls-success); border-color: var(--ls-success); color: #ffffff; }
      .ls-p-les-info { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
      .ls-p-les-title { font-size: 0.85rem; font-weight: 600; color: var(--ls-text-primary); line-height: 1.35; }
      .ls-p-les-meta { font-size: 0.74rem; color: var(--ls-text-muted); }
      @media (max-width: 1040px) {
        .ls-player-grid { grid-template-columns: 1fr; }
        .ls-player-sidebar { position: static; }
      }
    `,
  ],
})
export class CoursePlayerComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly store = inject(LearnSphereStoreService);
  private readonly courseApi = inject(CourseApiService);
  private readonly contentApi = inject(ContentApiService);
  private readonly enrollmentApi = inject(EnrollmentApiService);
  private readonly certificateApi = inject(CertificateApiService);
  readonly auth = inject(AuthService);
  readonly toast = inject(ToastService);

  readonly courseId = signal('');
  readonly activeLessonId = signal('');
  readonly isPlaying = signal(false);
  readonly activeTab = signal<'overview' | 'resources' | 'notes'>('overview');
  readonly loading = signal(false);
  lessonNotes = '';

  private readonly liveCourse = signal<Course | undefined>(undefined);
  private readonly liveEnrolment = signal<Enrolment | undefined>(undefined);

  readonly course = computed(() =>
    this.auth.isMockMode() ? this.store.getCourseById(this.courseId()) : this.liveCourse()
  );
  readonly flatLessons = computed<Lesson[]>(() =>
    (this.course()?.sections ?? []).flatMap((s) => s.lessons)
  );
  readonly activeLesson = computed(() =>
    this.flatLessons().find((l) => l.id === this.activeLessonId()) ?? this.flatLessons()[0] ?? null
  );
  readonly activeIndex = computed(() => {
    const les = this.activeLesson();
    return les ? this.flatLessons().findIndex((l) => l.id === les.id) : -1;
  });
  readonly prevLesson = computed(() => {
    const idx = this.activeIndex();
    return idx > 0 ? this.flatLessons()[idx - 1] : null;
  });
  readonly nextLesson = computed(() => {
    const idx = this.activeIndex();
    return idx >= 0 && idx < this.flatLessons().length - 1 ? this.flatLessons()[idx + 1] : null;
  });
  readonly enrolment = computed(() => {
    if (!this.auth.isMockMode()) return this.liveEnrolment();
    const u = this.auth.currentUser();
    return u ? this.store.getEnrolment(u.id, this.courseId()) : undefined;
  });
  readonly progressPercent = computed(() => this.enrolment()?.progressPercent ?? 0);
  readonly completedCount = computed(() => this.enrolment()?.completedLessonIds.length ?? 0);

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const id = params.get('courseId') ?? '';
      this.courseId.set(id);
      if (this.auth.isMockMode()) {
        const first = this.flatLessons()[0];
        if (first) {
          this.activeLessonId.set(first.id);
          this.loadNote(first.id);
        }
        return;
      }
      this.loadLiveCourse(id);
    });
  }

  private loadLiveCourse(courseId: string): void {
    this.loading.set(true);
    forkJoin({
      course: this.courseApi.getCourseById(courseId),
      curriculum: this.contentApi.getCurriculum(courseId),
      status: this.enrollmentApi.getEnrollmentStatus(courseId).pipe(catchError(() => of(null))),
    }).subscribe({
      next: ({ course, curriculum, status }) => {
        const sections = mapCurriculumDto(curriculum);
        this.liveCourse.set(mapCourseDto(course, sections));
        if (status?.enrolled && status.enrollmentId) {
          this.liveEnrolment.set({
            id: status.enrollmentId,
            studentId: this.auth.currentUser()?.id ?? '',
            courseId,
            enrolledAt: '',
            lastAccessedAt: '',
            completedLessonIds: status.completedLessonIds ?? [],
            progressPercent: Number(status.progressPercent ?? 0),
            status: status.status ?? 'ACTIVE',
            hoursSpent: 0,
          });
        }
        const first = sections.flatMap((s) => s.lessons)[0];
        if (first) {
          this.activeLessonId.set(first.id);
          this.loadNote(first.id);
        }
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.toast.error('Failed to load course player', parseProblemDetail(err).detail);
        this.loading.set(false);
      },
    });
  }

  selectLesson(les: Lesson): void {
    this.activeLessonId.set(les.id);
    this.isPlaying.set(false);
    this.loadNote(les.id);
  }

  isLessonCompleted(lessonId: string): boolean {
    return this.enrolment()?.completedLessonIds.includes(lessonId) ?? false;
  }

  toggleComplete(les: Lesson): void {
    const user = this.auth.currentUser();
    if (!user) return;
    if (!this.auth.isMockMode()) {
      const enr = this.liveEnrolment();
      if (!enr) {
        this.toast.warning('Enrollment required', 'Enroll in this course to save lesson progress.');
        return;
      }
      this.enrollmentApi.toggleLessonCompletion(enr.id, les.id, Math.max(1, les.durationMinutes || 5)).subscribe({
        next: (updated) => {
          const mapped = mapEnrollmentDto(updated);
          this.liveEnrolment.set(mapped);
          if (mapped.completedLessonIds.includes(les.id)) {
            this.toast.success('Lesson marked complete', les.title);
          } else {
            this.toast.info('Marked incomplete', les.title);
          }
          if (mapped.progressPercent >= 100) {
            this.certificateApi.issueCertificate(this.courseId(), user.name).subscribe({
              next: () => this.toast.success('Certificate issued!', 'Visit Certificates to preview and download your credential.'),
              error: () => undefined,
            });
          }
        },
        error: (err: unknown) => this.toast.error('Could not update progress', parseProblemDetail(err).detail),
      });
      return;
    }
    if (!this.enrolment()) {
      this.store.enrolInCourse(user, this.courseId());
    }
    const res = this.store.toggleLessonCompletion(user, this.courseId(), les.id);
    if (res.certIssued) {
      this.toast.success('Course completed & Certificate issued!', 'Visit Certificates to preview and download your credential.');
    } else if (res.completed) {
      this.toast.success('Lesson marked complete', les.title);
    } else {
      this.toast.info('Marked incomplete', les.title);
    }
  }

  saveNote(): void {
    const les = this.activeLesson();
    if (!les) return;
    if (!this.auth.isMockMode()) {
      this.contentApi.saveLessonNote(les.id, this.lessonNotes).subscribe({
        next: () => this.toast.success('Study note saved', `Saved for "${les.title}".`),
        error: (err: unknown) => this.toast.error('Could not save note', parseProblemDetail(err).detail),
      });
      return;
    }
    try {
      localStorage.setItem(this.noteKey(les.id), this.lessonNotes);
    } catch {
      // ignore storage errors gracefully
    }
    this.toast.success('Study note saved', `Saved for "${les.title}".`);
  }

  private loadNote(lessonId: string): void {
    if (!this.auth.isMockMode()) {
      this.contentApi.getLessonNote(lessonId).subscribe({
        next: (note) => (this.lessonNotes = note.content ?? ''),
        error: () => (this.lessonNotes = ''),
      });
      return;
    }
    try {
      this.lessonNotes = localStorage.getItem(this.noteKey(lessonId)) ?? '';
    } catch {
      this.lessonNotes = '';
    }
  }

  private noteKey(lessonId: string): string {
    const uid = this.auth.currentUser()?.id ?? 'guest';
    return `learnsphere_note_${uid}_${this.courseId()}_${lessonId}`;
  }
}
