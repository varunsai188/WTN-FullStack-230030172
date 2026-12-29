import { Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { UserRole } from '../../core/models/lms.models';
import { AuthService } from '../../core/services/auth.service';
import { LearnSphereStoreService } from '../../core/services/learnsphere-store.service';
import { ToastService } from '../../core/services/toast.service';
import { BrandLogoComponent } from '../components/brand-logo.component';
import { IconComponent } from '../components/icon.component';

interface NavItem {
  label: string;
  route: string;
  icon: string;
  badge?: number;
}

@Component({
  selector: 'ls-dashboard-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, BrandLogoComponent, IconComponent],
  template: `
    <div class="ls-dash-shell" [class.sidebar-open]="sidebarOpen()">
      @if (sidebarOpen()) {
        <div class="ls-dash-scrim" (click)="sidebarOpen.set(false)"></div>
      }

      <aside class="ls-sidebar" aria-label="Workspace navigation">
        <div class="ls-sidebar-head">
          <a routerLink="/">
            <ls-brand-logo variant="light" />
          </a>
          <button type="button" class="ls-sidebar-close" (click)="sidebarOpen.set(false)" aria-label="Close navigation">
            <ls-icon name="x" [size]="20" />
          </button>
        </div>

        <div class="ls-role-banner">
          <span class="ls-role-dot" [class]="'role-' + role().toLowerCase()"></span>
          <span>{{ roleLabel() }} Workspace</span>
        </div>

        <nav class="ls-sidebar-nav">
          @for (item of navItems(); track item.route) {
            <a
              [routerLink]="item.route"
              routerLinkActive="active"
              (click)="sidebarOpen.set(false)"
              class="ls-nav-item"
            >
              <ls-icon [name]="item.icon" [size]="18" />
              <span class="ls-nav-label">{{ item.label }}</span>
              @if (item.badge && item.badge > 0) {
                <span class="ls-nav-badge">{{ item.badge }}</span>
              }
            </a>
          }
        </nav>

        <div class="ls-sidebar-footer">
          @if (auth.isMockMode()) {
            <div class="ls-sidebar-roles" aria-label="Switch demo role">
              <button type="button" [class.active]="role() === 'STUDENT'" (click)="switchRole('STUDENT'); sidebarOpen.set(false)">Student</button>
              <button type="button" [class.active]="role() === 'INSTRUCTOR'" (click)="switchRole('INSTRUCTOR'); sidebarOpen.set(false)">Instructor</button>
              <button type="button" [class.active]="role() === 'ADMIN'" (click)="switchRole('ADMIN'); sidebarOpen.set(false)">Admin</button>
            </div>
          }
          <a routerLink="/courses" class="ls-nav-item ls-nav-subtle">
            <ls-icon name="compass" [size]="18" />
            <span>Explore Catalogue</span>
          </a>
          <button type="button" class="ls-nav-item ls-nav-subtle ls-logout-btn" (click)="logout()">
            <ls-icon name="log-out" [size]="18" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <div class="ls-dash-main">
        <header class="ls-topbar">
          <div class="ls-topbar-left">
            <button type="button" class="ls-btn-icon ls-menu-toggle" (click)="sidebarOpen.set(true)" aria-label="Open navigation">
              <ls-icon name="menu" [size]="21" />
            </button>
          </div>

          <div class="ls-topbar-right">
            @if (auth.isMockMode()) {
              <div class="ls-role-switcher" aria-label="Switch demo role">
                <button type="button" [class.active]="role() === 'STUDENT'" (click)="switchRole('STUDENT')">Student</button>
                <button type="button" [class.active]="role() === 'INSTRUCTOR'" (click)="switchRole('INSTRUCTOR')">Instructor</button>
                <button type="button" [class.active]="role() === 'ADMIN'" (click)="switchRole('ADMIN')">Admin</button>
              </div>
            }

            <a
              [routerLink]="notificationsRoute()"
              class="ls-btn-icon ls-notif-btn"
              aria-label="Notifications"
            >
              <ls-icon name="bell" [size]="19" />
              @if (unreadCount() > 0) {
                <span class="ls-notif-pill">{{ unreadCount() }}</span>
              }
            </a>

            @if (auth.currentUser(); as user) {
              <a [routerLink]="profileRoute()" class="ls-user-chip">
                <span class="ls-avatar ls-avatar-sm" [style.background]="user.avatarColor">
                  {{ user.avatarInitials }}
                </span>
                <div class="ls-user-meta">
                  <span class="ls-user-name">{{ user.name }}</span>
                  <span class="ls-user-role">{{ user.role }}</span>
                </div>
              </a>
            }
          </div>
        </header>

        <main class="ls-dash-content">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
  styles: [
    `
      .ls-dash-shell {
        display: flex;
        min-height: 100vh;
        background: var(--ls-bg);
      }
      .ls-sidebar {
        width: var(--ls-sidebar-width);
        background: #0f172a;
        color: #cbd5e1;
        display: flex;
        flex-direction: column;
        position: fixed;
        top: 0;
        left: 0;
        bottom: 0;
        z-index: 200;
        border-right: 1px solid rgba(255, 255, 255, 0.06);
        transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
      }
      .ls-sidebar-head {
        height: var(--ls-topbar-height);
        padding: 0 20px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      }
      .ls-sidebar-close {
        display: none;
        background: transparent;
        border: none;
        color: #94a3b8;
        cursor: pointer;
      }
      .ls-role-banner {
        margin: 14px 16px 6px;
        padding: 8px 12px;
        border-radius: 9px;
        background: rgba(255, 255, 255, 0.06);
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 0.78rem;
        font-weight: 700;
        letter-spacing: 0.03em;
        text-transform: uppercase;
        color: #e2e8f0;
      }
      .ls-role-dot { width: 8px; height: 8px; border-radius: 50%; background: #60a5fa; }
      .role-instructor { background: #a78bfa; }
      .role-admin { background: #34d399; }
      .ls-sidebar-nav {
        flex: 1;
        overflow-y: auto;
        padding: 10px 12px;
        display: flex;
        flex-direction: column;
        gap: 3px;
      }
      .ls-nav-item {
        display: flex;
        align-items: center;
        gap: 11px;
        padding: 9.5px 12px;
        border-radius: 9px;
        font-size: 0.87rem;
        font-weight: 500;
        color: #94a3b8;
        transition: all 150ms ease;
        border: none;
        background: transparent;
        width: 100%;
        text-align: left;
        cursor: pointer;
      }
      .ls-nav-item:hover {
        background: rgba(255, 255, 255, 0.07);
        color: #f8fafc;
      }
      .ls-nav-item.active {
        background: linear-gradient(90deg, #3730a3, #2563eb);
        color: #ffffff;
        font-weight: 600;
        box-shadow: 0 4px 12px rgba(37, 99, 235, 0.25);
      }
      .ls-nav-label { flex: 1; }
      .ls-nav-badge {
        background: #ef4444;
        color: #ffffff;
        font-size: 0.7rem;
        font-weight: 700;
        padding: 1px 7px;
        border-radius: 999px;
      }
      .ls-sidebar-footer {
        padding: 10px 12px 16px;
        border-top: 1px solid rgba(255, 255, 255, 0.08);
        display: flex;
        flex-direction: column;
        gap: 3px;
      }
      .ls-nav-subtle { font-size: 0.84rem; }
      .ls-logout-btn:hover { color: #fca5a5; }
      .ls-dash-main {
        flex: 1;
        margin-left: var(--ls-sidebar-width);
        display: flex;
        flex-direction: column;
        min-width: 0;
      }
      .ls-topbar {
        height: var(--ls-topbar-height);
        position: sticky;
        top: 0;
        z-index: 100;
        background: rgba(255, 255, 255, 0.94);
        backdrop-filter: blur(10px);
        border-bottom: 1px solid var(--ls-border);
        padding: 0 24px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
      }
      .ls-topbar-left, .ls-topbar-right {
        display: flex;
        align-items: center;
        gap: 12px;
      }
      .ls-menu-toggle { display: none; }
      .ls-role-switcher {
        display: inline-flex;
        align-items: center;
        gap: 2px;
        padding: 3px;
        border-radius: 9px;
        background: var(--ls-surface-subtle);
        border: 1px solid var(--ls-border);
      }
      .ls-role-switcher button {
        border: none;
        background: transparent;
        color: var(--ls-text-muted);
        font-size: 0.76rem;
        font-weight: 600;
        padding: 5px 10px;
        border-radius: 6px;
        cursor: pointer;
        transition: all 140ms ease;
      }
      .ls-role-switcher button.active {
        background: #ffffff;
        color: var(--ls-indigo-900);
        box-shadow: var(--ls-shadow-xs);
      }
      .ls-notif-btn { position: relative; }
      .ls-notif-pill {
        position: absolute;
        top: 2px;
        right: 2px;
        min-width: 16px;
        height: 16px;
        border-radius: 999px;
        background: #dc2626;
        color: #ffffff;
        font-size: 0.65rem;
        font-weight: 700;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 0 4px;
      }
      .ls-user-chip {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 4px 10px 4px 4px;
        border-radius: 999px;
        border: 1px solid var(--ls-border);
        background: #ffffff;
        transition: border-color 150ms ease;
      }
      .ls-user-chip:hover { border-color: var(--ls-border-strong); }
      .ls-user-meta { display: flex; flex-direction: column; line-height: 1.15; }
      .ls-user-name { font-size: 0.82rem; font-weight: 700; color: var(--ls-text-primary); }
      .ls-user-role { font-size: 0.68rem; font-weight: 600; color: var(--ls-text-muted); letter-spacing: 0.02em; }
      .ls-dash-content {
        padding: 26px;
        max-width: 1400px;
        width: 100%;
        margin: 0 auto;
        flex: 1;
      }
      .ls-dash-scrim {
        display: none;
        position: fixed;
        inset: 0;
        background: rgba(15, 23, 42, 0.5);
        z-index: 190;
      }
      @media (max-width: 1024px) {
        .ls-sidebar { transform: translateX(-100%); }
        .ls-dash-shell.sidebar-open .ls-sidebar { transform: translateX(0); }
        .ls-dash-shell.sidebar-open .ls-dash-scrim { display: block; }
        .ls-sidebar-close { display: inline-flex; }
        .ls-dash-main { margin-left: 0; }
        .ls-menu-toggle { display: inline-flex; }
        .ls-dash-content { padding: 18px 16px; }
      }
      .ls-sidebar-roles {
        display: none;
        gap: 4px;
        padding: 4px;
        margin-bottom: 8px;
        background: rgba(255, 255, 255, 0.06);
        border-radius: 8px;
      }
      .ls-sidebar-roles button {
        flex: 1;
        border: none;
        background: transparent;
        color: #94a3b8;
        font-size: 0.72rem;
        font-weight: 600;
        padding: 6px 4px;
        border-radius: 6px;
        cursor: pointer;
      }
      .ls-sidebar-roles button.active {
        background: #3730a3;
        color: #ffffff;
      }
      @media (max-width: 720px) {
        .ls-role-switcher, .ls-user-meta { display: none; }
        .ls-sidebar-roles { display: flex; }
        .ls-topbar { padding: 0 14px; }
      }
    `,
  ],
})
export class DashboardLayoutComponent {
  readonly auth = inject(AuthService);
  private readonly store = inject(LearnSphereStoreService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  readonly role = input.required<UserRole>();
  readonly sidebarOpen = signal(false);

  readonly roleLabel = computed(() => {
    switch (this.role()) {
      case 'STUDENT': return 'Student';
      case 'INSTRUCTOR': return 'Instructor';
      case 'ADMIN': return 'Administrator';
    }
  });

  readonly unreadCount = computed(() => {
    const user = this.auth.currentUser();
    if (!user) return 0;
    return this.store.getNotificationsForUser(user).filter((n) => !n.read).length;
  });

  readonly pendingApprovalsCount = computed(
    () => this.store.courses().filter((c) => c.status === 'PENDING_APPROVAL').length
  );

  readonly pendingSubmissionsCount = computed(() => {
    const user = this.auth.currentUser();
    if (!user) return 0;
    const myCourseIds = new Set(
      this.store.courses().filter((c) => c.instructorId === user.id).map((c) => c.id)
    );
    return this.store.submissions().filter((s) => myCourseIds.has(s.courseId) && s.status === 'SUBMITTED').length;
  });

  readonly notificationsRoute = computed(() =>
    this.role() === 'STUDENT'
      ? '/student/notifications'
      : this.role() === 'INSTRUCTOR'
        ? '/instructor/feedback'
        : '/admin/announcements'
  );

  readonly profileRoute = computed(() =>
    this.role() === 'STUDENT'
      ? '/student/settings'
      : this.role() === 'INSTRUCTOR'
        ? '/instructor/profile'
        : '/admin/settings'
  );

  readonly navItems = computed<NavItem[]>(() => {
    switch (this.role()) {
      case 'STUDENT':
        return [
          { label: 'Overview', route: '/student/overview', icon: 'grid' },
          { label: 'My Courses', route: '/student/courses', icon: 'book-open' },
          { label: 'Assignments', route: '/student/assignments', icon: 'clipboard' },
          { label: 'Quizzes', route: '/student/quizzes', icon: 'help-circle' },
          { label: 'Marks & Results', route: '/student/results', icon: 'check-square' },
          { label: 'Learning Progress', route: '/student/progress', icon: 'trending-up' },
          { label: 'Certificates', route: '/student/certificates', icon: 'award' },
          { label: 'Wishlist', route: '/student/wishlist', icon: 'heart' },
          { label: 'Notifications', route: '/student/notifications', icon: 'bell', badge: this.unreadCount() },
          { label: 'Profile Settings', route: '/student/settings', icon: 'settings' },
        ];
      case 'INSTRUCTOR':
        return [
          { label: 'Overview', route: '/instructor/overview', icon: 'grid' },
          { label: 'My Courses', route: '/instructor/courses', icon: 'book-open' },
          { label: 'Create Course', route: '/instructor/courses/new', icon: 'plus-circle' },
          { label: 'Sections & Lessons', route: '/instructor/curriculum', icon: 'layers' },
          { label: 'Assignments', route: '/instructor/assignments', icon: 'file-text' },
          { label: 'Quizzes', route: '/instructor/quizzes', icon: 'help-circle' },
          { label: 'Submissions', route: '/instructor/submissions', icon: 'clipboard', badge: this.pendingSubmissionsCount() },
          { label: 'Marks Management', route: '/instructor/marks', icon: 'check-square' },
          { label: 'Student Progress', route: '/instructor/students', icon: 'users' },
          { label: 'Course Feedback', route: '/instructor/feedback', icon: 'message-square' },
          { label: 'Instructor Profile', route: '/instructor/profile', icon: 'user' },
        ];
      case 'ADMIN':
        return [
          { label: 'Admin Overview', route: '/admin/overview', icon: 'grid' },
          { label: 'User Management', route: '/admin/users', icon: 'users' },
          { label: 'Instructors', route: '/admin/instructors', icon: 'user-check' },
          { label: 'Course Management', route: '/admin/courses', icon: 'book-open' },
          { label: 'Course Approval', route: '/admin/approvals', icon: 'shield-check', badge: this.pendingApprovalsCount() },
          { label: 'Categories', route: '/admin/categories', icon: 'tag' },
          { label: 'Enrolments', route: '/admin/enrolments', icon: 'layers' },
          { label: 'Reports & Analytics', route: '/admin/reports', icon: 'bar-chart' },
          { label: 'Certificates', route: '/admin/certificates', icon: 'award' },
          { label: 'Feedback', route: '/admin/feedback', icon: 'message-square' },
          { label: 'Announcements', route: '/admin/announcements', icon: 'megaphone' },
          { label: 'System Settings', route: '/admin/settings', icon: 'settings' },
        ];
    }
  });

  switchRole(target: UserRole): void {
    if (!this.auth.isMockMode() || target === this.role()) return;
    this.auth.switchDemoRole(target);
    this.toast.info(`Switched to ${target} demo workspace`);
  }

  logout(): void {
    this.auth.logout(false);
    this.toast.info(
      'Signed out',
      this.auth.isMockMode()
        ? 'You have exited your demo workspace.'
        : 'Your session has ended.'
    );
    this.router.navigateByUrl('/');
  }
}
