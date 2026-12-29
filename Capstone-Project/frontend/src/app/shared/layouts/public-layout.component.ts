import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { BrandLogoComponent } from '../components/brand-logo.component';
import { IconComponent } from '../components/icon.component';

@Component({
  selector: 'ls-public-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, BrandLogoComponent, IconComponent],
  template: `
    <div class="ls-pub-shell">
      <header class="ls-pub-nav">
        <div class="ls-container ls-pub-nav-inner">
          <a routerLink="/" class="ls-pub-brand" (click)="mobileOpen.set(false)">
            <ls-brand-logo />
          </a>

          <nav class="ls-pub-links" aria-label="Primary navigation">
            <a routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">Home</a>
            <a routerLink="/courses" routerLinkActive="active">Explore Courses</a>
            <a routerLink="/about" routerLinkActive="active">About</a>
            <a routerLink="/instructors" routerLinkActive="active">Instructors</a>
            <a routerLink="/register" [queryParams]="{ role: 'INSTRUCTOR' }">Become an Instructor</a>
          </nav>

          <div class="ls-pub-actions">
            @if (auth.currentUser(); as user) {
              <a [routerLink]="auth.getDashboardHome(user.role)" class="ls-btn ls-btn-primary ls-btn-sm">
                <span class="ls-avatar ls-avatar-sm" [style.background]="user.avatarColor" style="width:22px;height:22px;font-size:0.65rem">
                  {{ user.avatarInitials }}
                </span>
                Dashboard
              </a>
            } @else {
              <a routerLink="/login" class="ls-btn ls-btn-ghost ls-btn-sm">Log In</a>
              <a routerLink="/register" class="ls-btn ls-btn-primary ls-btn-sm">Get Started</a>
            }
          </div>

          <button
            type="button"
            class="ls-btn-icon ls-pub-menu-btn"
            (click)="mobileOpen.set(!mobileOpen())"
            aria-label="Toggle menu"
          >
            <ls-icon [name]="mobileOpen() ? 'x' : 'menu'" [size]="22" />
          </button>
        </div>

        @if (mobileOpen()) {
          <div class="ls-pub-mobile-menu">
            <a routerLink="/" (click)="mobileOpen.set(false)">Home</a>
            <a routerLink="/courses" (click)="mobileOpen.set(false)">Explore Courses</a>
            <a routerLink="/about" (click)="mobileOpen.set(false)">About LearnSphere</a>
            <a routerLink="/instructors" (click)="mobileOpen.set(false)">Instructors</a>
            <a routerLink="/register" [queryParams]="{ role: 'INSTRUCTOR' }" (click)="mobileOpen.set(false)">Become an Instructor</a>
            <div class="ls-divider"></div>
            @if (auth.currentUser(); as user) {
              <a [routerLink]="auth.getDashboardHome(user.role)" class="ls-btn ls-btn-primary ls-btn-block" (click)="mobileOpen.set(false)">
                Go to {{ user.role }} Dashboard
              </a>
            } @else {
              <div class="ls-flex ls-gap-2">
                <a routerLink="/login" class="ls-btn ls-btn-secondary" style="flex:1" (click)="mobileOpen.set(false)">Log In</a>
                <a routerLink="/register" class="ls-btn ls-btn-primary" style="flex:1" (click)="mobileOpen.set(false)">Get Started</a>
              </div>
            }
          </div>
        }
      </header>

      <main class="ls-pub-main">
        <router-outlet />
      </main>

      <footer class="ls-pub-footer">
        <div class="ls-container">
          <div class="ls-footer-grid">
            <div class="ls-footer-brand">
              <ls-brand-logo variant="light" [showTagline]="true" />
              <p class="ls-footer-desc">
                A modern Learning Management System empowering learners, expert instructors, and academic leaders to build job-ready skills with measurable outcomes.
              </p>
              <div class="ls-footer-social">
                <a href="https://linkedin.com" target="_blank" rel="noreferrer" aria-label="LinkedIn"><ls-icon name="globe" [size]="16" /></a>
                <a href="https://github.com" target="_blank" rel="noreferrer" aria-label="GitHub"><ls-icon name="code" [size]="16" /></a>
                <a href="mailto:support@learnsphere.edu" aria-label="Email"><ls-icon name="mail" [size]="16" /></a>
              </div>
            </div>

            <div>
              <h4>Platform</h4>
              <ul>
                <li><a routerLink="/courses">Course Catalogue</a></li>
                <li><a routerLink="/instructors">Top Instructors</a></li>
                <li><a routerLink="/about">About LearnSphere</a></li>
                <li><a routerLink="/register" [queryParams]="{ role: 'INSTRUCTOR' }">Teach on LearnSphere</a></li>
              </ul>
            </div>

            <div>
              <h4>Workspaces</h4>
              <ul>
                <li><a routerLink="/login">Student Dashboard</a></li>
                <li><a routerLink="/login">Instructor Studio</a></li>
                <li><a routerLink="/login">Admin Console</a></li>
                <li><a routerLink="/forgot-password">Reset Password</a></li>
              </ul>
            </div>

            <div>
              <h4>Architecture & Trust</h4>
              <ul>
                <li><a routerLink="/about">Microservices Blueprint</a></li>
                <li><span class="ls-footer-muted">Spring Boot · Eureka · Kafka</span></li>
                <li><span class="ls-footer-muted">Angular · TypeScript · MySQL</span></li>
                <li><span class="ls-footer-muted">support&#64;learnsphere.edu</span></li>
              </ul>
            </div>
          </div>

          <div class="ls-footer-bottom">
            <span>© 2026 LearnSphere LMS. Built as a full-stack EdTech platform architecture.</span>
            <span class="ls-footer-note">Frontend preview using structured mock services ready for Spring Boot REST integration.</span>
          </div>
        </div>
      </footer>
    </div>
  `,
  styles: [
    `
      .ls-pub-shell {
        min-height: 100vh;
        display: flex;
        flex-direction: column;
        background: var(--ls-bg);
      }
      .ls-pub-nav {
        position: sticky;
        top: 0;
        z-index: 100;
        background: rgba(255, 255, 255, 0.92);
        backdrop-filter: blur(12px);
        border-bottom: 1px solid var(--ls-border);
      }
      .ls-pub-nav-inner {
        height: var(--ls-navbar-height);
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 20px;
      }
      .ls-pub-links {
        display: flex;
        align-items: center;
        gap: 18px;
      }
      @media (max-width: 1180px) {
        .ls-pub-links { gap: 14px; }
        .ls-pub-links a { font-size: 0.85rem; }
      }
      .ls-pub-links a {
        font-size: 0.9rem;
        font-weight: 500;
        color: var(--ls-text-secondary);
        transition: color var(--ls-transition);
        white-space: nowrap;
      }
      .ls-pub-links a:hover,
      .ls-pub-links a.active {
        color: var(--ls-indigo-700);
        font-weight: 600;
      }
      .ls-pub-actions {
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .ls-pub-menu-btn { display: none; }
      .ls-pub-mobile-menu {
        display: none;
        flex-direction: column;
        gap: 12px;
        padding: 16px 20px 20px;
        background: #ffffff;
        border-top: 1px solid var(--ls-border);
      }
      .ls-pub-mobile-menu a {
        font-weight: 500;
        color: var(--ls-text-secondary);
        padding: 4px 0;
      }
      .ls-pub-main { flex: 1; }
      .ls-pub-footer {
        background: #0f172a;
        color: #cbd5e1;
        padding: 60px 0 28px;
        margin-top: 40px;
      }
      .ls-footer-grid {
        display: grid;
        grid-template-columns: 1.7fr 1fr 1fr 1.2fr;
        gap: 36px;
        padding-bottom: 40px;
        border-bottom: 1px solid rgba(148, 163, 184, 0.2);
      }
      .ls-footer-desc {
        margin-top: 14px;
        font-size: 0.88rem;
        color: #94a3b8;
        max-width: 340px;
        line-height: 1.6;
      }
      .ls-footer-social {
        display: flex;
        gap: 10px;
        margin-top: 18px;
      }
      .ls-footer-social a {
        width: 34px;
        height: 34px;
        border-radius: 8px;
        background: rgba(255, 255, 255, 0.08);
        color: #e2e8f0;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        transition: background 160ms ease;
      }
      .ls-footer-social a:hover { background: #3730a3; }
      .ls-pub-footer h4 {
        color: #ffffff;
        font-size: 0.9rem;
        font-weight: 700;
        margin-bottom: 14px;
      }
      .ls-pub-footer ul {
        list-style: none;
        padding: 0;
        margin: 0;
        display: flex;
        flex-direction: column;
        gap: 10px;
        font-size: 0.87rem;
      }
      .ls-pub-footer ul a { color: #94a3b8; transition: color 150ms ease; }
      .ls-pub-footer ul a:hover { color: #ffffff; }
      .ls-footer-muted { color: #64748b; }
      .ls-footer-bottom {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
        padding-top: 22px;
        font-size: 0.8rem;
        color: #94a3b8;
      }
      .ls-footer-note { color: #64748b; }
      @media (max-width: 1040px) {
        .ls-pub-links, .ls-pub-actions { display: none; }
        .ls-pub-menu-btn { display: inline-flex; }
        .ls-pub-mobile-menu { display: flex; }
        .ls-footer-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      }
      @media (max-width: 600px) {
        .ls-footer-grid { grid-template-columns: 1fr; }
      }
    `,
  ],
})
export class PublicLayoutComponent {
  readonly auth = inject(AuthService);
  readonly mobileOpen = signal(false);
}
