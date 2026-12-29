import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { isCapabilityAvailable } from '../../core/config/api.config';
import {
  extractPageContent,
  mapCategoryDto,
  mapCourseDto,
  parseProblemDetail,
} from '../../core/mappers/api.mappers';
import type { Category, Course } from '../../core/models/lms.models';
import { CourseApiService } from '../../core/services/api/course-api.service';
import { FeedbackApiService } from '../../core/services/api/feedback-api.service';
import { AuthService } from '../../core/services/auth.service';
import { LearnSphereStoreService } from '../../core/services/learnsphere-store.service';
import { CourseCardComponent } from '../../shared/components/course-card.component';
import { IconComponent } from '../../shared/components/icon.component';

@Component({
  selector: 'ls-home-page',
  standalone: true,
  imports: [RouterLink, FormsModule, CourseCardComponent, IconComponent],
  template: `
    <!-- Hero Section -->
    <section class="ls-hero">
      <div class="ls-container ls-hero-grid">
        <div class="ls-hero-copy">
          <span class="ls-eyebrow ls-hero-eyebrow">
            <ls-icon name="sparkles" [size]="13" />
            Learn. Grow. Achieve.
          </span>
          <h1 class="ls-hero-title">
            Unlock Your Potential.<br />
            <span>Learn Without Limits.</span>
          </h1>
          <p class="ls-hero-subtitle">
            Discover expert-led courses, develop in-demand skills, and transform your future with LearnSphere — a unified learning platform built for ambitious learners, instructors, and organizations.
          </p>

          <form class="ls-hero-search" (ngSubmit)="submitSearch()">
            <ls-icon name="search" [size]="18" />
            <input
              type="text"
              [(ngModel)]="heroSearch"
              name="heroSearch"
              placeholder="What do you want to learn? e.g. Spring Boot, Angular, AI..."
              aria-label="Search courses"
            />
            <button type="submit" class="ls-btn ls-btn-accent ls-btn-sm">Search</button>
          </form>

          <div class="ls-hero-ctas">
            <a routerLink="/courses" class="ls-btn ls-btn-primary ls-btn-lg">
              Browse Courses
              <ls-icon name="arrow-right" [size]="18" />
            </a>
            <a routerLink="/register" [queryParams]="{ role: 'INSTRUCTOR' }" class="ls-btn ls-btn-secondary ls-btn-lg">
              Become an Instructor
            </a>
          </div>

          <div class="ls-hero-trust">
            <div class="ls-trust-avatars">
              <span style="background:#3730a3">AM</span>
              <span style="background:#2563eb">SC</span>
              <span style="background:#6d28d9">PN</span>
              <span style="background:#0d9488">DB</span>
            </div>
            <span>Trusted by <strong>59,000+</strong> learners advancing their engineering &amp; design careers</span>
          </div>
        </div>

        <div class="ls-hero-visual">
          <div class="ls-hero-image-card">
            <img src="/images/hero-learning.jpg" alt="Learner studying on LearnSphere LMS" />
          </div>
          <div class="ls-hero-float ls-float-top">
            <span class="ls-float-icon tone-success"><ls-icon name="award" [size]="17" /></span>
            <div>
              <strong>Verified Certificates</strong>
              <span>Earned upon 100% completion</span>
            </div>
          </div>
          <div class="ls-hero-float ls-float-bottom">
            <span class="ls-float-icon tone-indigo"><ls-icon name="trending-up" [size]="17" /></span>
            <div>
              <strong>4.85 / 5 Average Rating</strong>
              <span>Across {{ publishedCount() }} curated programs</span>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Popular Categories -->
    <section class="ls-section ls-bg-white">
      <div class="ls-container">
        <div class="ls-sec-head">
          <div>
            <span class="ls-eyebrow">Explore Domains</span>
            <h2 class="ls-sec-title">Popular Course Categories</h2>
            <p class="ls-sec-sub">Structured tracks mapped to real-world engineering, data, cloud, and product roles.</p>
          </div>
          <a routerLink="/courses" class="ls-btn ls-btn-secondary ls-btn-sm">
            View All Categories
            <ls-icon name="arrow-right" [size]="15" />
          </a>
        </div>

        <div class="ls-cat-grid">
          @for (cat of categories(); track cat.id) {
            <a [routerLink]="['/courses']" [queryParams]="{ category: cat.id }" class="ls-cat-card ls-card ls-card-hover">
              <div class="ls-cat-icon" [style.background]="cat.accentColor + '14'" [style.color]="cat.accentColor">
                <ls-icon [name]="cat.icon" [size]="22" />
              </div>
              <h3>{{ cat.name }}</h3>
              <p>{{ cat.description }}</p>
              <span class="ls-cat-count">
                {{ getCategoryCount(cat.id) }} courses
                <ls-icon name="chevron-right" [size]="14" />
              </span>
            </a>
          }
        </div>
      </div>
    </section>

    <!-- Featured Courses -->
    <section class="ls-section">
      <div class="ls-container">
        <div class="ls-sec-head">
          <div>
            <span class="ls-eyebrow">Hand-Picked</span>
            <h2 class="ls-sec-title">Featured Courses</h2>
            <p class="ls-sec-sub">Industry-aligned curricula with hands-on labs, graded assignments, and verified certificates.</p>
          </div>
          <a routerLink="/courses" class="ls-btn ls-btn-primary ls-btn-sm">
            Explore Full Catalogue
            <ls-icon name="arrow-right" [size]="15" />
          </a>
        </div>

        @if (loadError()) {
          <div class="ls-alert ls-alert-danger ls-mb-4">
            <ls-icon name="alert-circle" [size]="17" />
            <span>{{ loadError() }}</span>
          </div>
        }

        <div class="ls-grid ls-grid-3">
          @for (course of featuredCourses(); track course.id) {
            <ls-course-card [course]="course" />
          } @empty {
            <p class="ls-text-muted ls-text-sm">{{ loading() ? 'Loading featured courses...' : 'No featured courses published yet.' }}</p>
          }
        </div>
      </div>
    </section>

    <!-- Platform Stats Band -->
    <section class="ls-stats-band">
      <div class="ls-container">
        <div class="ls-stats-grid">
          <div class="ls-stat-item">
            <div class="ls-stat-num">59,000+</div>
            <div class="ls-stat-lbl">Active Learners</div>
          </div>
          <div class="ls-stat-item">
            <div class="ls-stat-num">120+</div>
            <div class="ls-stat-lbl">Expert-Led Courses</div>
          </div>
          <div class="ls-stat-item">
            <div class="ls-stat-num">94%</div>
            <div class="ls-stat-lbl">Career Satisfaction</div>
          </div>
          <div class="ls-stat-item">
            <div class="ls-stat-num">42,500+</div>
            <div class="ls-stat-lbl">Certificates Issued</div>
          </div>
        </div>
      </div>
    </section>

    <!-- Why LearnSphere -->
    <section class="ls-section ls-bg-white">
      <div class="ls-container">
        <div class="ls-sec-center">
          <span class="ls-eyebrow">Built for Mastery</span>
          <h2 class="ls-sec-title">Why Learners &amp; Teams Choose LearnSphere</h2>
          <p class="ls-sec-sub">More than video playlists — a complete learning lifecycle with guided practice, grading, and analytics.</p>
        </div>

        <div class="ls-grid ls-grid-4 ls-mt-6">
          <div class="ls-why-card ls-card">
            <div class="ls-why-icon tone-indigo"><ls-icon name="layers" [size]="22" /></div>
            <h3>Structured Learning Paths</h3>
            <p>Step-by-step sections, downloadable checklists, and real capstone assignments keep momentum clear.</p>
          </div>
          <div class="ls-why-card ls-card">
            <div class="ls-why-icon tone-blue"><ls-icon name="check-square" [size]="22" /></div>
            <h3>Quizzes &amp; Graded Feedback</h3>
            <p>Timed knowledge checks with instant explanations plus instructor-reviewed project submissions.</p>
          </div>
          <div class="ls-why-card ls-card">
            <div class="ls-why-icon tone-violet"><ls-icon name="award" [size]="22" /></div>
            <h3>Verified Certificates</h3>
            <p>Automatically earn uniquely coded credentials ready to print, save as PDF, and share with employers.</p>
          </div>
          <div class="ls-why-card ls-card">
            <div class="ls-why-icon tone-success"><ls-icon name="trending-up" [size]="22" /></div>
            <h3>Unified Role Workspaces</h3>
            <p>Dedicated dashboards for students, instructors, and administrators keep learning governance effortless.</p>
          </div>
        </div>
      </div>
    </section>

    <!-- Top Instructors -->
    @if (showInstructorsDirectory) {
    <section class="ls-section">
      <div class="ls-container">
        <div class="ls-sec-head">
          <div>
            <span class="ls-eyebrow">Faculty</span>
            <h2 class="ls-sec-title">Learn from Industry Practitioners</h2>
            <p class="ls-sec-sub">Architects, staff engineers, and product leaders actively shipping production systems.</p>
          </div>
          <a routerLink="/instructors" class="ls-btn ls-btn-secondary ls-btn-sm">
            Meet All Instructors
            <ls-icon name="arrow-right" [size]="15" />
          </a>
        </div>

        <div class="ls-grid ls-grid-4">
          @for (ins of store.instructors(); track ins.id) {
            <a [routerLink]="['/instructors', ins.id]" class="ls-ins-card ls-card ls-card-hover">
              <div class="ls-avatar ls-avatar-lg" [style.background]="ins.avatarColor">
                {{ ins.avatarInitials }}
              </div>
              <h3>{{ ins.name }}</h3>
              <p class="ls-ins-headline">{{ ins.headline }}</p>
              <div class="ls-ins-stats">
                <span><ls-icon name="star" [size]="13" /> {{ ins.rating?.toFixed(1) }}</span>
                <span><ls-icon name="users" [size]="13" /> {{ (ins.totalStudents ?? 0).toLocaleString() }}</span>
              </div>
              <div class="ls-ins-tags">
                @for (spec of (ins.specializations ?? []).slice(0, 2); track spec) {
                  <span class="ls-badge ls-badge-neutral">{{ spec }}</span>
                }
              </div>
            </a>
          }
        </div>
      </div>
    </section>
    }

    <!-- Testimonials -->
    <section class="ls-section ls-bg-white">
      <div class="ls-container">
        <div class="ls-sec-center">
          <span class="ls-eyebrow">Learner Stories</span>
          <h2 class="ls-sec-title">Real Outcomes, Real Career Growth</h2>
        </div>

        <div class="ls-grid ls-grid-3 ls-mt-6">
          @for (t of testimonials(); track t.name) {
            <blockquote class="ls-quote-card ls-card">
              <div class="ls-quote-stars">
                <ls-icon name="star" [size]="14" />
                <ls-icon name="star" [size]="14" />
                <ls-icon name="star" [size]="14" />
                <ls-icon name="star" [size]="14" />
                <ls-icon name="star" [size]="14" />
              </div>
              <p class="ls-quote-text">"{{ t.quote }}"</p>
              <footer class="ls-quote-author">
                <span class="ls-avatar ls-avatar-sm" [style.background]="t.color">{{ t.initials }}</span>
                <div>
                  <strong>{{ t.name }}</strong>
                  <span>{{ t.role }}</span>
                </div>
              </footer>
            </blockquote>
          }
        </div>
      </div>
    </section>

    <!-- CTA Section -->
    <section class="ls-section">
      <div class="ls-container">
        <div class="ls-cta-box">
          <div>
            <h2>Ready to take the next step in your learning journey?</h2>
            <p>Explore our catalogue free or launch an interactive Student, Instructor, or Admin demo workspace in one click.</p>
          </div>
          <div class="ls-flex ls-gap-3 ls-flex-wrap">
            <a routerLink="/register" class="ls-btn ls-btn-lg ls-cta-btn-light">
              Start Learning Free
              <ls-icon name="arrow-right" [size]="18" />
            </a>
            <a routerLink="/login" class="ls-btn ls-btn-lg ls-cta-btn-outline">
              Try Role Dashboards
            </a>
          </div>
        </div>
      </div>
    </section>
  `,
  styles: [
    `
      .ls-bg-white { background: #ffffff; border-top: 1px solid var(--ls-border); border-bottom: 1px solid var(--ls-border); }
      .ls-hero {
        padding: 58px 0 68px;
        background: radial-gradient(circle at 85% 20%, rgba(99, 102, 241, 0.09), transparent 44%),
          radial-gradient(circle at 12% 85%, rgba(37, 99, 235, 0.07), transparent 40%),
          linear-gradient(180deg, #ffffff 0%, #f8fafc 100%);
        border-bottom: 1px solid var(--ls-border);
      }
      .ls-hero-grid {
        display: grid;
        grid-template-columns: 1.08fr 1fr;
        gap: 48px;
        align-items: center;
      }
      .ls-hero-eyebrow { margin-bottom: 16px; }
      .ls-hero-title {
        font-size: clamp(2.25rem, 4.1vw, 3.45rem);
        font-weight: 800;
        line-height: 1.1;
        letter-spacing: -0.035em;
        color: #0f172a;
      }
      .ls-hero-title span {
        background: linear-gradient(90deg, #3730a3 0%, #2563eb 65%, #6d28d9 100%);
        -webkit-background-clip: text;
        background-clip: text;
        color: transparent;
      }
      .ls-hero-subtitle {
        margin-top: 18px;
        font-size: 1.05rem;
        line-height: 1.65;
        color: var(--ls-text-muted);
        max-width: 560px;
      }
      .ls-hero-search {
        margin-top: 26px;
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 7px 8px 7px 14px;
        background: #ffffff;
        border: 1px solid var(--ls-border-strong);
        border-radius: 12px;
        box-shadow: var(--ls-shadow-sm);
        max-width: 520px;
        color: var(--ls-text-subtle);
      }
      .ls-hero-search input {
        flex: 1;
        border: none;
        outline: none;
        background: transparent;
        font-size: 0.92rem;
        color: var(--ls-text-primary);
        min-width: 0;
      }
      .ls-hero-ctas {
        margin-top: 22px;
        display: flex;
        align-items: center;
        gap: 12px;
        flex-wrap: wrap;
      }
      .ls-hero-trust {
        margin-top: 28px;
        display: flex;
        align-items: center;
        gap: 12px;
        font-size: 0.85rem;
        color: var(--ls-text-muted);
      }
      .ls-trust-avatars { display: flex; }
      .ls-trust-avatars span {
        width: 30px;
        height: 30px;
        border-radius: 50%;
        border: 2px solid #ffffff;
        margin-left: -8px;
        color: #ffffff;
        font-size: 0.68rem;
        font-weight: 700;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }
      .ls-trust-avatars span:first-child { margin-left: 0; }
      .ls-hero-visual { position: relative; }
      .ls-hero-image-card {
        border-radius: 20px;
        overflow: hidden;
        box-shadow: var(--ls-shadow-lg);
        border: 1px solid rgba(15, 23, 42, 0.08);
        aspect-ratio: 16 / 10.5;
        background: #0f172a;
      }
      .ls-hero-image-card img { width: 100%; height: 100%; object-fit: cover; }
      .ls-hero-float {
        position: absolute;
        background: rgba(255, 255, 255, 0.96);
        backdrop-filter: blur(8px);
        border: 1px solid var(--ls-border);
        border-radius: 13px;
        padding: 11px 14px;
        box-shadow: var(--ls-shadow-md);
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .ls-float-top { top: 20px; left: -24px; }
      .ls-float-bottom { bottom: -18px; right: 20px; }
      .ls-hero-float strong { display: block; font-size: 0.84rem; color: var(--ls-text-primary); }
      .ls-hero-float span { display: block; font-size: 0.75rem; color: var(--ls-text-muted); }
      .ls-float-icon {
        width: 36px;
        height: 36px;
        border-radius: 9px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }
      .tone-indigo { background: #eef2ff; color: #3730a3; }
      .tone-blue { background: #eff6ff; color: #2563eb; }
      .tone-violet { background: #f5f3ff; color: #6d28d9; }
      .tone-success { background: #ecfdf5; color: #059669; }
      .ls-sec-head {
        display: flex;
        align-items: flex-end;
        justify-content: space-between;
        gap: 16px;
        margin-bottom: 32px;
        flex-wrap: wrap;
      }
      .ls-sec-center { text-align: center; max-width: 640px; margin: 0 auto; }
      .ls-sec-title { font-size: clamp(1.6rem, 2.5vw, 2.1rem); font-weight: 800; margin-top: 10px; }
      .ls-sec-sub { margin-top: 8px; color: var(--ls-text-muted); font-size: 0.96rem; }
      .ls-cat-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 18px; }
      .ls-cat-card { padding: 22px; display: flex; flex-direction: column; gap: 10px; }
      .ls-cat-icon {
        width: 46px; height: 46px; border-radius: 12px;
        display: inline-flex; align-items: center; justify-content: center;
      }
      .ls-cat-card h3 { font-size: 1.04rem; font-weight: 700; }
      .ls-cat-card p { font-size: 0.87rem; color: var(--ls-text-muted); flex: 1; }
      .ls-cat-count {
        display: inline-flex; align-items: center; gap: 4px;
        font-size: 0.82rem; font-weight: 700; color: var(--ls-indigo-700);
        margin-top: 4px;
      }
      .ls-stats-band {
        padding: 48px 0;
        background: linear-gradient(120deg, #0f172a 0%, #1e1b4b 58%, #312e81 100%);
        color: #ffffff;
      }
      .ls-stats-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 24px; text-align: center; }
      .ls-stat-num { font-family: var(--ls-font-display); font-size: 2.35rem; font-weight: 800; letter-spacing: -0.03em; }
      .ls-stat-lbl { font-size: 0.88rem; color: #c7d2fe; margin-top: 4px; font-weight: 500; }
      .ls-why-card { padding: 24px; display: flex; flex-direction: column; gap: 12px; }
      .ls-why-icon { width: 44px; height: 44px; border-radius: 12px; display: inline-flex; align-items: center; justify-content: center; }
      .ls-why-card h3 { font-size: 1rem; font-weight: 700; }
      .ls-why-card p { font-size: 0.87rem; color: var(--ls-text-muted); line-height: 1.55; }
      .ls-ins-card { padding: 24px 20px; display: flex; flex-direction: column; align-items: center; text-align: center; gap: 10px; }
      .ls-ins-card h3 { font-size: 1rem; font-weight: 700; }
      .ls-ins-headline { font-size: 0.82rem; color: var(--ls-text-muted); min-height: 36px; }
      .ls-ins-stats { display: flex; gap: 14px; font-size: 0.82rem; font-weight: 600; color: var(--ls-text-secondary); }
      .ls-ins-stats span { display: inline-flex; align-items: center; gap: 4px; }
      .ls-ins-stats span:first-child { color: #d97706; }
      .ls-ins-tags { display: flex; gap: 6px; flex-wrap: wrap; justify-content: center; margin-top: 4px; }
      .ls-quote-card { margin: 0; padding: 24px; display: flex; flex-direction: column; gap: 14px; }
      .ls-quote-stars { display: flex; gap: 3px; color: #d97706; }
      .ls-quote-text { font-size: 0.93rem; color: var(--ls-text-secondary); line-height: 1.65; flex: 1; }
      .ls-quote-author { display: flex; align-items: center; gap: 10px; padding-top: 8px; border-top: 1px solid var(--ls-border); }
      .ls-quote-author strong { display: block; font-size: 0.88rem; color: var(--ls-text-primary); }
      .ls-quote-author span { display: block; font-size: 0.78rem; color: var(--ls-text-muted); }
      .ls-cta-box {
        border-radius: 22px;
        padding: 44px 48px;
        background: linear-gradient(125deg, #1e1b4b 0%, #3730a3 60%, #2563eb 100%);
        color: #ffffff;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 28px;
        flex-wrap: wrap;
        box-shadow: var(--ls-shadow-lg);
      }
      .ls-cta-box h2 { color: #ffffff; font-size: 1.75rem; max-width: 560px; }
      .ls-cta-box p { margin-top: 8px; color: #e0e7ff; max-width: 560px; font-size: 0.96rem; }
      .ls-cta-btn-light { background: #ffffff; color: #1e1b4b; }
      .ls-cta-btn-light:hover { background: #eef2ff; }
      .ls-cta-btn-outline { background: transparent; color: #ffffff; border-color: rgba(255, 255, 255, 0.4); }
      .ls-cta-btn-outline:hover { background: rgba(255, 255, 255, 0.1); }
      @media (max-width: 1024px) {
        .ls-hero-grid { grid-template-columns: 1fr; gap: 36px; }
        .ls-float-top { left: 14px; }
        .ls-cat-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .ls-stats-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .ls-cta-box { padding: 32px 26px; }
      }
      @media (max-width: 640px) {
        .ls-hero { padding: 36px 0 48px; }
        .ls-cat-grid { grid-template-columns: 1fr; }
        .ls-hero-float { position: static; margin-top: 12px; }
      }
    `,
  ],
})
export class HomePageComponent implements OnInit {
  readonly store = inject(LearnSphereStoreService);
  readonly auth = inject(AuthService);
  private readonly courseApi = inject(CourseApiService);
  private readonly feedbackApi = inject(FeedbackApiService);
  private readonly router = inject(Router);
  heroSearch = '';

  readonly showInstructorsDirectory = isCapabilityAvailable('publicInstructorDirectory', this.auth.isMockMode());
  readonly loading = signal(false);
  readonly loadError = signal('');

  private readonly liveFeatured = signal<Course[]>([]);
  private readonly liveCategories = signal<Category[]>([]);
  private readonly liveCategoryCounts = signal<Record<string, number>>({});
  private readonly livePublishedCount = signal(0);
  private readonly liveTestimonials = signal<{ name: string; role: string; initials: string; color: string; quote: string }[]>([]);

  readonly featuredCourses = computed(() =>
    this.auth.isMockMode()
      ? this.store.publishedCourses().filter((c) => c.featured).slice(0, 6)
      : this.liveFeatured()
  );
  readonly categories = computed(() =>
    this.auth.isMockMode() ? this.store.categories() : this.liveCategories()
  );
  readonly publishedCount = computed(() =>
    this.auth.isMockMode() ? this.store.publishedCourses().length : this.livePublishedCount()
  );

  private readonly demoTestimonials = [
    {
      name: 'Rohan Kulkarni',
      role: 'Backend Software Engineer · Placed via Capstone',
      initials: 'RK',
      color: '#3730a3',
      quote: 'The Spring Boot microservices track helped me finally understand Eureka, Kafka, and circuit breakers in a practical, interview-ready way.',
    },
    {
      name: 'Elena Morales',
      role: 'Senior Product Designer',
      initials: 'EM',
      color: '#2563eb',
      quote: 'LearnSphere feels dramatically calmer and clearer than typical course sites. Every dashboard, quiz, and certificate workflow just clicks.',
    },
    {
      name: 'Tariq Hassan',
      role: 'Cloud Platform Lead',
      initials: 'TH',
      color: '#6d28d9',
      quote: 'We piloted the instructor and admin workspaces with our mentoring cohort and loved how cleanly submissions, grades, and approvals stay synced.',
    },
  ];

  readonly testimonials = computed(() =>
    this.auth.isMockMode() ? this.demoTestimonials : this.liveTestimonials()
  );

  ngOnInit(): void {
    if (this.auth.isMockMode()) return;
    this.loading.set(true);
    this.loadError.set('');
    forkJoin({
      featured: this.courseApi.listPublicCourses({ featured: true, size: 6 }),
      all: this.courseApi.listPublicCourses({ size: 1 }),
      categories: this.courseApi.listCategories(),
      testimonials: this.feedbackApi.getPublicTestimonials(),
    }).subscribe({
      next: ({ featured, all, categories, testimonials }) => {
        this.liveFeatured.set(extractPageContent(featured).map((c) => mapCourseDto(c)));
        this.livePublishedCount.set(all.totalElements ?? extractPageContent(featured).length);
        this.liveCategories.set(categories.map((c) => mapCategoryDto(c)));
        const counts: Record<string, number> = {};
        for (const cat of categories) counts[cat.id] = cat.courseCount ?? 0;
        this.liveCategoryCounts.set(counts);
        const palette = ['#3730a3', '#2563eb', '#6d28d9', '#0d9488'];
        this.liveTestimonials.set(
          testimonials.map((t, idx) => ({
            name: t.authorName,
            role: t.authorRole,
            initials: t.avatarInitials,
            color: palette[idx % palette.length],
            quote: t.quote,
          }))
        );
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.loadError.set(parseProblemDetail(err).detail);
        this.loading.set(false);
      },
    });
  }

  getCategoryCount(categoryId: string): number {
    return this.auth.isMockMode()
      ? this.store.getCourseCountByCategory(categoryId)
      : (this.liveCategoryCounts()[categoryId] ?? 0);
  }

  submitSearch(): void {
    const q = this.heroSearch.trim();
    this.router.navigate(['/courses'], q ? { queryParams: { q } } : {});
  }
}
