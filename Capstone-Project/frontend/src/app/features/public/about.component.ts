import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../../shared/components/icon.component';

@Component({
  selector: 'ls-about-page',
  standalone: true,
  imports: [RouterLink, IconComponent],
  template: `
    <section class="ls-about-hero">
      <div class="ls-container ls-about-grid">
        <div>
          <span class="ls-eyebrow">About LearnSphere</span>
          <h1>Reimagining How Modern Teams &amp; Learners Build Real Mastery.</h1>
          <p>
            LearnSphere LMS is a centralized commercial-grade learning platform designed around three harmonized experiences: guided study for students, effortless course creation for instructors, and governance-ready analytics for administrators.
          </p>
          <div class="ls-flex ls-gap-3 ls-flex-wrap ls-mt-5">
            <a routerLink="/courses" class="ls-btn ls-btn-primary">Explore Courses</a>
            <a routerLink="/login" class="ls-btn ls-btn-secondary">Preview Workspaces</a>
          </div>
        </div>
        <div class="ls-about-img-wrap">
          <img src="/images/about-team.jpg" alt="LearnSphere team collaborating" />
        </div>
      </div>
    </section>

    <section class="ls-section ls-bg-white">
      <div class="ls-container">
        <div class="ls-sec-head-center">
          <span class="ls-eyebrow">Three Distinct Experiences</span>
          <h2>One Platform. Built for Every Role.</h2>
        </div>
        <div class="ls-grid ls-grid-3 ls-mt-6">
          <div class="ls-card ls-card-pad-lg">
            <div class="ls-role-ico tone-indigo"><ls-icon name="graduation-cap" [size]="22" /></div>
            <h3 class="ls-mt-3">For Students</h3>
            <p class="ls-text-muted ls-text-sm ls-mt-2">
              Discover expert courses, follow structured video &amp; reading lessons, submit assignments, take timed quizzes, monitor learning streaks, and earn verified certificates.
            </p>
          </div>
          <div class="ls-card ls-card-pad-lg">
            <div class="ls-role-ico tone-violet"><ls-icon name="book-open" [size]="22" /></div>
            <h3 class="ls-mt-3">For Instructors</h3>
            <p class="ls-text-muted ls-text-sm ls-mt-2">
              Author courses with rich sections and resource links, submit for quality approval, create rubrics &amp; quizzes, review submissions, publish grades, and engage learners.
            </p>
          </div>
          <div class="ls-card ls-card-pad-lg">
            <div class="ls-role-ico tone-success"><ls-icon name="shield-check" [size]="22" /></div>
            <h3 class="ls-mt-3">For Administrators</h3>
            <p class="ls-text-muted ls-text-sm ls-mt-2">
              Govern users, instructors, categories, course approvals, enrolments, certificates, announcements, feedback moderation, and platform-wide performance analytics.
            </p>
          </div>
        </div>
      </div>
    </section>

    <section class="ls-section">
      <div class="ls-container">
        <div class="ls-sec-head-center">
          <span class="ls-eyebrow">Target Architecture</span>
          <h2>Prepared for Java Spring Boot Microservices</h2>
          <p class="ls-text-muted ls-mt-2">
            This frontend uses typed API endpoint registries and reactive service interfaces so mock services can be swapped cleanly for a production Spring Cloud ecosystem.
          </p>
        </div>

        <div class="ls-arch-grid ls-mt-6">
          @for (svc of services; track svc.name) {
            <div class="ls-card ls-card-pad ls-arch-card">
              <div class="ls-flex ls-items-center ls-justify-between">
                <span class="ls-badge ls-badge-primary">{{ svc.layer }}</span>
                <ls-icon [name]="svc.icon" [size]="18" />
              </div>
              <h4 class="ls-mt-3">{{ svc.name }}</h4>
              <p class="ls-text-muted ls-text-sm ls-mt-1">{{ svc.desc }}</p>
            </div>
          }
        </div>
      </div>
    </section>
  `,
  styles: [
    `
      .ls-about-hero {
        padding: 56px 0;
        background: linear-gradient(180deg, #ffffff 0%, #f8fafc 100%);
        border-bottom: 1px solid var(--ls-border);
      }
      .ls-about-grid {
        display: grid;
        grid-template-columns: 1.05fr 1fr;
        gap: 44px;
        align-items: center;
      }
      .ls-about-hero h1 { font-size: clamp(1.9rem, 3.2vw, 2.75rem); margin-top: 12px; }
      .ls-about-hero p { margin-top: 14px; color: var(--ls-text-muted); font-size: 1rem; line-height: 1.65; }
      .ls-about-img-wrap { border-radius: 18px; overflow: hidden; box-shadow: var(--ls-shadow-lg); aspect-ratio: 16/10; }
      .ls-about-img-wrap img { width: 100%; height: 100%; object-fit: cover; }
      .ls-bg-white { background: #ffffff; border-bottom: 1px solid var(--ls-border); }
      .ls-sec-head-center { text-align: center; max-width: 660px; margin: 0 auto; }
      .ls-sec-head-center h2 { margin-top: 10px; font-size: 1.9rem; }
      .ls-role-ico { width: 46px; height: 46px; border-radius: 12px; display: inline-flex; align-items: center; justify-content: center; }
      .tone-indigo { background: #eef2ff; color: #3730a3; }
      .tone-violet { background: #f5f3ff; color: #6d28d9; }
      .tone-success { background: #ecfdf5; color: #059669; }
      .ls-arch-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
      .ls-arch-card { color: var(--ls-indigo-700); }
      .ls-arch-card h4 { color: var(--ls-text-primary); font-size: 0.98rem; }
      @media (max-width: 960px) {
        .ls-about-grid { grid-template-columns: 1fr; }
        .ls-arch-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      }
      @media (max-width: 600px) {
        .ls-arch-grid { grid-template-columns: 1fr; }
      }
    `,
  ],
})
export class AboutPageComponent {
  readonly services = [
    { layer: 'Edge', name: 'Spring Cloud API Gateway', desc: 'Single entry point handling CORS, rate limiting, and JWT pre-routing.', icon: 'globe' },
    { layer: 'Discovery', name: 'Netflix Eureka Server', desc: 'Dynamic service registration and health-aware client load balancing.', icon: 'server' },
    { layer: 'Security', name: 'Auth & User Services', desc: 'Spring Security, JWT issuance/refresh, RBAC roles, and learner profiles.', icon: 'shield' },
    { layer: 'Core LMS', name: 'Course & Content Services', desc: 'Catalog lifecycle, approvals, sections, lessons, and media links.', icon: 'book-open' },
    { layer: 'Learning', name: 'Enrolment & Assessment Services', desc: 'Progress tracking, assignments, quiz attempts, and marks publishing.', icon: 'check-square' },
    { layer: 'Async Events', name: 'Kafka, Notifications & Resilience4J', desc: 'Event-driven alerts, certificate issuance, feedback, and circuit breakers.', icon: 'zap' },
  ];
}
