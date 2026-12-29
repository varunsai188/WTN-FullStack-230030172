import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { isCapabilityAvailable } from '../../core/config/api.config';
import {
  mapCourseDto,
  mapCurriculumDto,
  mapFeedbackDto,
  parseProblemDetail,
} from '../../core/mappers/api.mappers';
import type { Course, CourseFeedback, Enrolment } from '../../core/models/lms.models';
import { ContentApiService } from '../../core/services/api/content-api.service';
import { CourseApiService } from '../../core/services/api/course-api.service';
import { EnrollmentApiService } from '../../core/services/api/enrollment-api.service';
import { FeedbackApiService } from '../../core/services/api/feedback-api.service';
import { AuthService } from '../../core/services/auth.service';
import { LearnSphereStoreService } from '../../core/services/learnsphere-store.service';
import { ToastService } from '../../core/services/toast.service';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { IconComponent } from '../../shared/components/icon.component';

@Component({
  selector: 'ls-course-details-page',
  standalone: true,
  imports: [RouterLink, ReactiveFormsModule, IconComponent, EmptyStateComponent],
  template: `
    @if (course(); as c) {
      <section class="ls-cd-hero">
        <div class="ls-container ls-cd-hero-grid">
          <div>
            <div class="ls-cd-crumbs">
              <a routerLink="/courses">Courses</a>
              <ls-icon name="chevron-right" [size]="14" />
              <span>{{ c.categoryName }}</span>
            </div>
            <h1>{{ c.title }}</h1>
            <p class="ls-cd-sub">{{ c.subtitle }}</p>
            <div class="ls-cd-meta">
              <span class="ls-cd-rating">
                <ls-icon name="star" [size]="15" />
                <strong>{{ c.rating > 0 ? c.rating.toFixed(1) : 'New' }}</strong>
                <span>({{ c.reviewCount }} ratings)</span>
              </span>
              <span><ls-icon name="users" [size]="15" /> {{ c.enrolledCount.toLocaleString() }} learners</span>
              <span><ls-icon name="clock" [size]="15" /> {{ c.durationHours }} hours</span>
              <span class="ls-badge ls-badge-primary">{{ c.level }}</span>
              <span><ls-icon name="globe" [size]="15" /> {{ c.language }}</span>
            </div>
            <div class="ls-cd-inst-inline">
              <span>Created by</span>
              @if (showInstructorLink) {
                <a [routerLink]="['/instructors', c.instructorId]"><strong>{{ c.instructorName }}</strong></a>
              } @else {
                <strong>{{ c.instructorName }}</strong>
              }
              <span>· Updated {{ c.updatedAt }}</span>
            </div>
          </div>

          <aside class="ls-card ls-cd-enroll-card">
            <img [src]="c.thumbnail" [alt]="c.title" class="ls-cd-thumb" />
            <div class="ls-cd-enroll-body">
              <div class="ls-cd-price-row">
                @if (auth.isMockMode() && store.settings().pricingEnabled) {
                  <span class="ls-cd-price" [class.free]="c.price === 0">
                    {{ c.price === 0 ? 'Free Access' : '$' + c.price }}
                  </span>
                } @else {
                  <span class="ls-cd-price free">Free Enrolment</span>
                }
                <span class="ls-badge ls-badge-success">Certificate Included</span>
              </div>

              @if (enrolment(); as enr) {
                <div class="ls-cd-enrolled-box">
                  <div class="ls-flex ls-justify-between ls-text-sm ls-mb-3">
                    <span>Your progress</span>
                    <strong>{{ enr.progressPercent }}%</strong>
                  </div>
                  <div class="ls-progress ls-mb-3">
                    <div class="ls-progress-fill" [style.width.%]="enr.progressPercent"></div>
                  </div>
                  <a [routerLink]="['/student/learn', c.id]" class="ls-btn ls-btn-primary ls-btn-block">
                    <ls-icon name="play-circle" [size]="17" />
                    {{ enr.progressPercent > 0 ? 'Continue Learning' : 'Start Course' }}
                  </a>
                </div>
              } @else {
                <button type="button" class="ls-btn ls-btn-primary ls-btn-block ls-btn-lg" (click)="enroll()">
                  Enrol Now
                  <ls-icon name="arrow-right" [size]="17" />
                </button>
                <button type="button" class="ls-btn ls-btn-secondary ls-btn-block" (click)="toggleWish()">
                  <ls-icon name="heart" [size]="16" />
                  {{ isSaved() ? 'Saved in Wishlist' : 'Save to Wishlist' }}
                </button>
              }

              <ul class="ls-cd-includes">
                <li><ls-icon name="video" [size]="15" /> {{ totalLessons() }} structured lessons</li>
                <li><ls-icon name="clock" [size]="15" /> {{ c.durationHours }} hours self-paced study</li>
                <li><ls-icon name="file-text" [size]="15" /> Downloadable resources &amp; labs</li>
                <li><ls-icon name="award" [size]="15" /> Verified completion certificate</li>
              </ul>
            </div>
          </aside>
        </div>
      </section>

      <section class="ls-section" style="padding-top: 40px;">
        <div class="ls-container ls-cd-body-grid">
          <div class="ls-flex-col ls-gap-6">
            <!-- Outcomes -->
            <div class="ls-card ls-card-pad-lg">
              <h2>What You'll Learn</h2>
              <ul class="ls-outcomes-grid ls-mt-4">
                @for (outcome of c.outcomes; track outcome) {
                  <li>
                    <span class="ls-check-dot"><ls-icon name="check" [size]="14" /></span>
                    <span>{{ outcome }}</span>
                  </li>
                }
              </ul>
            </div>

            <!-- Description & Skills -->
            <div class="ls-card ls-card-pad-lg">
              <h2>Course Overview</h2>
              <p class="ls-text-muted ls-mt-3" style="line-height:1.7">{{ c.description }}</p>
              <h3 class="ls-mt-5" style="font-size:1rem">Skills You'll Gain</h3>
              <div class="ls-flex ls-gap-2 ls-flex-wrap ls-mt-3">
                @for (skill of c.skills; track skill) {
                  <span class="ls-badge ls-badge-primary">{{ skill }}</span>
                }
              </div>
              @if (c.requirements.length) {
                <h3 class="ls-mt-5" style="font-size:1rem">Prerequisites</h3>
                <ul class="ls-req-list ls-mt-2">
                  @for (req of c.requirements; track req) {
                    <li>{{ req }}</li>
                  }
                </ul>
              }
            </div>

            <!-- Curriculum Accordion -->
            <div class="ls-card">
              <div class="ls-card-header">
                <div>
                  <h2 class="ls-card-title" style="font-size:1.18rem">Course Curriculum</h2>
                  <p class="ls-card-subtitle">{{ c.sections.length }} sections · {{ totalLessons() }} lessons · {{ c.durationHours }}h total</p>
                </div>
              </div>
              @if (c.sections.length) {
                <div class="ls-curr-list">
                  @for (sec of c.sections; track sec.id) {
                    <div class="ls-curr-sec">
                      <button
                        type="button"
                        class="ls-curr-head"
                        (click)="toggleSection(sec.id)"
                      >
                        <div class="ls-flex ls-items-center ls-gap-3">
                          <ls-icon [name]="expandedSections().has(sec.id) ? 'chevron-down' : 'chevron-right'" [size]="17" />
                          <div style="text-align:left">
                            <strong>Section {{ sec.order }}: {{ sec.title }}</strong>
                            <span>{{ sec.description }}</span>
                          </div>
                        </div>
                        <span class="ls-badge ls-badge-neutral">{{ sec.lessons.length }} lessons</span>
                      </button>
                      @if (expandedSections().has(sec.id)) {
                        <div class="ls-curr-lessons">
                          @for (les of sec.lessons; track les.id) {
                            <div class="ls-curr-lesson">
                              <div class="ls-flex ls-items-center ls-gap-3">
                                <ls-icon [name]="les.type === 'VIDEO' ? 'play-circle' : les.type === 'LAB' ? 'code' : 'file-text'" [size]="16" />
                                <span>{{ les.title }}</span>
                                @if (les.freePreview) {
                                  <span class="ls-badge ls-badge-blue">Preview</span>
                                }
                              </div>
                              <span class="ls-text-xs ls-text-muted">{{ les.durationMinutes }} min</span>
                            </div>
                          }
                        </div>
                      }
                    </div>
                  }
                </div>
              } @else {
                <p class="ls-card-pad ls-text-muted ls-text-sm">Curriculum lessons are being finalized by the instructor.</p>
              }
            </div>

            <!-- Instructor Card -->
            @if (instructor(); as ins) {
              <div class="ls-card ls-card-pad-lg">
                <h2>About the Instructor</h2>
                <div class="ls-cd-ins-profile ls-mt-4">
                  <div class="ls-avatar ls-avatar-xl" [style.background]="ins.avatarColor">{{ ins.avatarInitials }}</div>
                  <div>
                    <a [routerLink]="['/instructors', ins.id]" class="ls-font-bold ls-text-primary" style="font-size:1.1rem">{{ ins.name }}</a>
                    <p class="ls-text-sm ls-text-muted">{{ ins.headline }}</p>
                    <p class="ls-text-sm ls-mt-2" style="line-height:1.6">{{ ins.bio }}</p>
                    <div class="ls-flex ls-gap-4 ls-mt-3 ls-text-sm ls-font-semibold">
                      <span style="color:#d97706">★ {{ ins.rating?.toFixed(1) }} rating</span>
                      <span class="ls-text-muted">{{ (ins.totalStudents ?? 0).toLocaleString() }} learners</span>
                    </div>
                  </div>
                </div>
              </div>
            }

            <!-- Reviews & Submit Feedback -->
            <div class="ls-card ls-card-pad-lg">
              <h2>Student Reviews</h2>
              <div class="ls-flex-col ls-gap-4 ls-mt-4">
                @for (fb of reviews(); track fb.id) {
                  <div class="ls-review-item">
                    <div class="ls-flex ls-justify-between ls-items-center">
                      <strong>{{ fb.studentName }}</strong>
                      <span class="ls-text-xs ls-text-muted">{{ fb.createdAt }}</span>
                    </div>
                    <div class="ls-stars ls-mt-1">{{ '★'.repeat(fb.rating) }}{{ '☆'.repeat(5 - fb.rating) }}</div>
                    <p class="ls-text-sm ls-mt-2">{{ fb.comment }}</p>
                    @if (fb.instructorReply) {
                      <div class="ls-reply-box">
                        <strong>Instructor reply:</strong> {{ fb.instructorReply }}
                      </div>
                    }
                  </div>
                } @empty {
                  <p class="ls-text-muted ls-text-sm">No reviews yet. Be the first learner to share feedback!</p>
                }
              </div>

              @if (auth.currentUser()?.role === 'STUDENT' && enrolment()) {
                <hr class="ls-divider" />
                <h3 style="font-size:1rem">Leave a Course Review</h3>
                <form [formGroup]="reviewForm" (ngSubmit)="submitReview()" class="ls-flex-col ls-gap-3 ls-mt-3">
                  <div class="ls-form-group" style="max-width:180px">
                    <label class="ls-label">Rating</label>
                    <select class="ls-select" formControlName="rating">
                      <option [ngValue]="5">5 Stars — Excellent</option>
                      <option [ngValue]="4">4 Stars — Very Good</option>
                      <option [ngValue]="3">3 Stars — Good</option>
                      <option [ngValue]="2">2 Stars — Fair</option>
                      <option [ngValue]="1">1 Star — Needs Work</option>
                    </select>
                  </div>
                  <div class="ls-form-group">
                    <label class="ls-label">Your Review</label>
                    <textarea class="ls-textarea" formControlName="comment" placeholder="Share what stood out in this course..."></textarea>
                    @if (reviewForm.controls.comment.touched && reviewForm.controls.comment.invalid) {
                      <span class="ls-field-error">Please write at least 10 characters for your review.</span>
                    }
                  </div>
                  <div>
                    <button type="submit" class="ls-btn ls-btn-primary ls-btn-sm">
                      Submit Review
                    </button>
                  </div>
                </form>
              }
            </div>
          </div>
          <aside class="ls-cd-side-sticky">
            <div class="ls-card ls-card-pad">
              <h3 style="font-size:1rem">Course Summary</h3>
              <dl class="ls-cd-dl ls-mt-3">
                <div><dt>Level</dt><dd>{{ c.level }}</dd></div>
                <div><dt>Duration</dt><dd>{{ c.durationHours }} hours</dd></div>
                <div><dt>Sections</dt><dd>{{ c.sections.length }}</dd></div>
                <div><dt>Lessons</dt><dd>{{ totalLessons() }}</dd></div>
                <div><dt>Language</dt><dd>{{ c.language }}</dd></div>
                <div><dt>Certificate</dt><dd>Included</dd></div>
              </dl>
              <a routerLink="/courses" class="ls-btn ls-btn-secondary ls-btn-sm ls-btn-block ls-mt-4">
                <ls-icon name="arrow-left" [size]="14" /> Back to Catalogue
              </a>
            </div>
          </aside>
        </div>
      </section>
    } @else if (loading()) {
      <div class="ls-container ls-section">
        <div class="ls-card ls-card-pad-lg ls-text-center ls-text-muted">Loading course details...</div>
      </div>
    } @else {
      <div class="ls-container ls-section">
        <div class="ls-card">
          <ls-empty-state
            icon="book-open"
            title="Course not found"
            [description]="loadError() || 'The course you requested may have been archived or moved.'"
            actionLabel="Browse Catalogue"
            (action)="goCatalogue()"
          />
        </div>
      </div>
    }
  `,
  styles: [
    `
      .ls-cd-hero {
        background: linear-gradient(120deg, #0f172a 0%, #1e1b4b 70%, #2e2a6e 100%);
        color: #ffffff;
        padding: 46px 0;
      }
      .ls-cd-hero-grid {
        display: grid;
        grid-template-columns: minmax(0, 1.55fr) minmax(300px, 380px);
        gap: 40px;
        align-items: start;
      }
      .ls-cd-crumbs {
        display: flex; align-items: center; gap: 6px; font-size: 0.82rem; color: #c7d2fe; margin-bottom: 14px;
      }
      .ls-cd-hero h1 { color: #ffffff; font-size: clamp(1.75rem, 3vw, 2.35rem); line-height: 1.2; }
      .ls-cd-sub { margin-top: 12px; color: #e2e8f0; font-size: 1.02rem; line-height: 1.6; }
      .ls-cd-meta {
        margin-top: 20px; display: flex; align-items: center; gap: 16px; flex-wrap: wrap;
        font-size: 0.86rem; color: #cbd5e1;
      }
      .ls-cd-meta span { display: inline-flex; align-items: center; gap: 5px; }
      .ls-cd-rating { color: #fcd34d !important; }
      .ls-cd-rating strong { color: #ffffff; }
      .ls-cd-inst-inline { margin-top: 16px; font-size: 0.88rem; color: #cbd5e1; display: flex; gap: 6px; flex-wrap: wrap; }
      .ls-cd-inst-inline a { color: #93c5fd; text-decoration: underline; }
      .ls-cd-enroll-card { overflow: hidden; color: var(--ls-text-secondary); box-shadow: var(--ls-shadow-lg); }
      .ls-cd-thumb { width: 100%; aspect-ratio: 16/9; object-fit: cover; }
      .ls-cd-enroll-body { padding: 20px; display: flex; flex-direction: column; gap: 12px; }
      .ls-cd-price-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
      .ls-cd-price { font-family: var(--ls-font-display); font-size: 1.8rem; font-weight: 800; color: var(--ls-text-primary); }
      .ls-cd-price.free { color: var(--ls-success); font-size: 1.35rem; }
      .ls-cd-enrolled-box { padding: 14px; border-radius: 10px; background: var(--ls-indigo-50); border: 1px solid var(--ls-indigo-100); }
      .ls-cd-includes {
        list-style: none; padding: 10px 0 0; margin: 4px 0 0; border-top: 1px solid var(--ls-border);
        display: flex; flex-direction: column; gap: 9px; font-size: 0.85rem; color: var(--ls-text-secondary);
      }
      .ls-cd-includes li { display: flex; align-items: center; gap: 9px; }
      .ls-cd-body-grid { display: grid; grid-template-columns: minmax(0, 1.55fr) minmax(260px, 340px); gap: 36px; align-items: start; }
      .ls-cd-side-sticky { position: sticky; top: 96px; }
      .ls-cd-dl { margin: 0; display: flex; flex-direction: column; gap: 10px; }
      .ls-cd-dl div { display: flex; justify-content: space-between; font-size: 0.87rem; padding-bottom: 8px; border-bottom: 1px solid #f1f5f9; }
      .ls-cd-dl div:last-child { border-bottom: none; padding-bottom: 0; }
      .ls-cd-dl dt { color: var(--ls-text-muted); }
      .ls-cd-dl dd { margin: 0; font-weight: 700; color: var(--ls-text-primary); }
      .ls-outcomes-grid {
        list-style: none; padding: 0; margin: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px;
      }
      .ls-outcomes-grid li { display: flex; gap: 10px; font-size: 0.9rem; align-items: flex-start; }
      .ls-check-dot {
        width: 22px; height: 22px; border-radius: 50%; background: var(--ls-success-bg); color: var(--ls-success);
        display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; margin-top: 1px;
      }
      .ls-req-list { margin: 0; padding-left: 18px; color: var(--ls-text-muted); font-size: 0.9rem; display: flex; flex-direction: column; gap: 6px; }
      .ls-curr-sec { border-bottom: 1px solid var(--ls-border); }
      .ls-curr-sec:last-child { border-bottom: none; }
      .ls-curr-head {
        width: 100%; border: none; background: var(--ls-surface-muted); padding: 15px 20px;
        display: flex; align-items: center; justify-content: space-between; gap: 12px; cursor: pointer;
      }
      .ls-curr-head strong { display: block; font-size: 0.93rem; color: var(--ls-text-primary); }
      .ls-curr-head span { display: block; font-size: 0.8rem; color: var(--ls-text-muted); }
      .ls-curr-lessons { background: #ffffff; }
      .ls-curr-lesson {
        padding: 12px 24px 12px 46px; display: flex; align-items: center; justify-content: space-between; gap: 12px;
        border-top: 1px solid #f1f5f9; font-size: 0.88rem; color: var(--ls-text-secondary);
      }
      .ls-cd-ins-profile { display: flex; gap: 18px; align-items: flex-start; }
      .ls-review-item { padding-bottom: 16px; border-bottom: 1px solid var(--ls-border); }
      .ls-review-item:last-child { border-bottom: none; padding-bottom: 0; }
      .ls-stars { color: #d97706; letter-spacing: 2px; font-size: 0.85rem; }
      .ls-reply-box {
        margin-top: 10px; padding: 10px 14px; background: var(--ls-indigo-50); border-left: 3px solid var(--ls-indigo-600);
        border-radius: 6px; font-size: 0.84rem;
      }
      @media (max-width: 980px) {
        .ls-cd-hero-grid, .ls-cd-body-grid { grid-template-columns: 1fr; }
        .ls-outcomes-grid { grid-template-columns: 1fr; }
      }
      @media (max-width: 560px) {
        .ls-cd-ins-profile { flex-direction: column; }
      }
    `,
  ],
})
export class CourseDetailsPageComponent implements OnInit {
  readonly store = inject(LearnSphereStoreService);
  readonly auth = inject(AuthService);
  private readonly courseApi = inject(CourseApiService);
  private readonly contentApi = inject(ContentApiService);
  private readonly enrollmentApi = inject(EnrollmentApiService);
  private readonly feedbackApi = inject(FeedbackApiService);
  private readonly toast = inject(ToastService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);

  readonly showInstructorLink = isCapabilityAvailable('publicInstructorDirectory', this.auth.isMockMode());
  private readonly courseId = signal('');
  readonly expandedSections = signal<Set<string>>(new Set());
  readonly loading = signal(false);
  readonly loadError = signal('');

  private readonly liveCourse = signal<Course | undefined>(undefined);
  private readonly liveEnrolment = signal<Enrolment | undefined>(undefined);
  private readonly liveReviews = signal<CourseFeedback[]>([]);
  private readonly liveSaved = signal(false);

  readonly course = computed(() =>
    this.auth.isMockMode() ? this.store.getCourseById(this.courseId()) : this.liveCourse()
  );
  readonly instructor = computed(() => {
    if (!this.auth.isMockMode()) return undefined;
    const c = this.course();
    return c ? this.store.getUserById(c.instructorId) : undefined;
  });
  readonly totalLessons = computed(() => {
    const c = this.course();
    if (!c) return 0;
    return c.sections.reduce((acc, s) => acc + s.lessons.length, 0);
  });
  readonly enrolment = computed(() => {
    if (!this.auth.isMockMode()) return this.liveEnrolment();
    const u = this.auth.currentUser();
    const c = this.course();
    return u && c ? this.store.getEnrolment(u.id, c.id) : undefined;
  });
  readonly isSaved = computed(() => {
    if (!this.auth.isMockMode()) return this.liveSaved();
    const u = this.auth.currentUser();
    const c = this.course();
    return u && c ? this.store.isInWishlist(u.id, c.id) : false;
  });
  readonly reviews = computed(() =>
    this.auth.isMockMode()
      ? this.store.feedback().filter((f) => f.courseId === this.courseId() && f.status === 'VISIBLE')
      : this.liveReviews()
  );

  readonly reviewForm = this.fb.nonNullable.group({
    rating: [5, [Validators.required, Validators.min(1), Validators.max(5)]],
    comment: ['', [Validators.required, Validators.minLength(10)]],
  });

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const id = params.get('id') ?? '';
      this.courseId.set(id);
      if (this.auth.isMockMode()) {
        const c = this.store.getCourseById(id);
        if (c?.sections.length) {
          this.expandedSections.set(new Set([c.sections[0].id]));
        }
        return;
      }
      this.loadLiveCourse(id);
    });
  }

  private loadLiveCourse(id: string): void {
    this.loading.set(true);
    this.loadError.set('');
    forkJoin({
      course: this.courseApi.getCourseById(id),
      curriculum: this.contentApi.getCurriculum(id),
      feedback: this.feedbackApi.getCourseFeedback(id),
    }).subscribe({
      next: ({ course, curriculum, feedback }) => {
        const sections = mapCurriculumDto(curriculum);
        this.liveCourse.set(mapCourseDto(course, sections));
        if (sections.length) {
          this.expandedSections.set(new Set([sections[0].id]));
        }
        this.liveReviews.set((feedback.reviews ?? []).map((f) => mapFeedbackDto(f)));
        this.loading.set(false);
        if (this.auth.currentUser()?.role === 'STUDENT') {
          this.enrollmentApi.getEnrollmentStatus(id).subscribe({
            next: (st) => {
              if (st.enrolled && st.enrollmentId) {
                this.liveEnrolment.set({
                  id: st.enrollmentId,
                  studentId: this.auth.currentUser()!.id,
                  courseId: id,
                  enrolledAt: '',
                  lastAccessedAt: '',
                  completedLessonIds: st.completedLessonIds ?? [],
                  progressPercent: Number(st.progressPercent ?? 0),
                  status: st.status ?? 'ACTIVE',
                  hoursSpent: 0,
                });
              } else {
                this.liveEnrolment.set(undefined);
              }
            },
            error: () => undefined,
          });
          this.enrollmentApi.listWishlist().subscribe({
            next: (items) => this.liveSaved.set(items.some((i) => i.courseId === id)),
            error: () => undefined,
          });
        }
      },
      error: (err: unknown) => {
        this.liveCourse.set(undefined);
        this.loadError.set(parseProblemDetail(err).detail);
        this.loading.set(false);
      },
    });
  }

  toggleSection(id: string): void {
    this.expandedSections.update((set) => {
      const next = new Set(set);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  enroll(): void {
    const user = this.auth.currentUser();
    if (!user) {
      this.toast.info('Sign in to enrol', 'Sign in or register as a Student to enrol in courses.');
      this.router.navigateByUrl('/login');
      return;
    }
    if (user.role !== 'STUDENT') {
      this.toast.info('Student account required', 'Only Student accounts can enrol in courses.');
      return;
    }
    const c = this.course();
    if (!c) return;

    if (!this.auth.isMockMode()) {
      this.enrollmentApi.enroll(c.id).subscribe({
        next: (enr) => {
          this.liveEnrolment.set({
            id: enr.id,
            studentId: enr.studentId,
            courseId: enr.courseId,
            enrolledAt: enr.enrolledAt,
            lastAccessedAt: enr.updatedAt ?? enr.enrolledAt,
            completedLessonIds: enr.completedLessonIds ?? [],
            progressPercent: Number(enr.progressPercent ?? 0),
            status: enr.status,
            hoursSpent: Number(enr.hoursSpent ?? 0),
          });
          this.toast.success('Enrolled successfully!', `You can now start ${c.title}.`);
        },
        error: (err: unknown) => this.toast.error('Enrollment failed', parseProblemDetail(err).detail),
      });
      return;
    }

    const res = this.store.enrolInCourse(user, c.id);
    if (res.success) {
      this.toast.success('Enrolled successfully!', res.message);
    } else {
      this.toast.warning('Notice', res.message);
    }
  }

  toggleWish(): void {
    const user = this.auth.currentUser();
    const c = this.course();
    if (!user || !c) {
      this.toast.info('Sign in required', 'Sign in to save courses to your wishlist.');
      return;
    }
    if (user.role !== 'STUDENT') {
      this.toast.info('Student feature', 'Only Student accounts have a saved wishlist.');
      return;
    }
    if (!this.auth.isMockMode()) {
      const next = !this.liveSaved();
      if (next) {
        this.enrollmentApi.addToWishlist(c.id).subscribe({
          next: () => {
            this.liveSaved.set(true);
            this.toast.success('Saved to wishlist', c.title);
          },
          error: (err: unknown) => this.toast.error('Wishlist update failed', parseProblemDetail(err).detail),
        });
      } else {
        this.enrollmentApi.removeFromWishlist(c.id).subscribe({
          next: () => {
            this.liveSaved.set(false);
            this.toast.success('Removed from wishlist', c.title);
          },
          error: (err: unknown) => this.toast.error('Wishlist update failed', parseProblemDetail(err).detail),
        });
      }
      return;
    }
    const added = this.store.toggleWishlist(user.id, c.id);
    this.toast.success(added ? 'Saved to wishlist' : 'Removed from wishlist', c.title);
  }

  submitReview(): void {
    if (this.reviewForm.invalid) {
      this.reviewForm.markAllAsTouched();
      return;
    }
    const user = this.auth.currentUser();
    const c = this.course();
    if (!user || !c) return;
    const { rating, comment } = this.reviewForm.getRawValue();

    if (!this.auth.isMockMode()) {
      this.feedbackApi
        .submitFeedback({ courseId: c.id, rating, comment: comment.trim(), studentName: user.name })
        .subscribe({
          next: (fb) => {
            this.liveReviews.update((list) => [mapFeedbackDto(fb), ...list]);
            this.reviewForm.reset({ rating: 5, comment: '' });
            this.toast.success('Review submitted', 'Thank you for rating this course!');
          },
          error: (err: unknown) => this.toast.error('Could not submit review', parseProblemDetail(err).detail),
        });
      return;
    }

    this.store.submitCourseFeedback(user, c.id, rating, comment.trim());
    this.reviewForm.reset({ rating: 5, comment: '' });
    this.toast.success('Review submitted', 'Thank you for rating this course!');
  }

  goCatalogue(): void {
    this.router.navigateByUrl('/courses');
  }
}
