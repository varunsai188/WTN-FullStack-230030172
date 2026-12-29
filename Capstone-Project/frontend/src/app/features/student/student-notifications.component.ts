import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { mapNotificationInboxDto, parseProblemDetail } from '../../core/mappers/api.mappers';
import { NotificationItem } from '../../core/models/lms.models';
import { NotificationApiService } from '../../core/services/api/notification-api.service';
import { AuthService } from '../../core/services/auth.service';
import { LearnSphereStoreService } from '../../core/services/learnsphere-store.service';
import { ToastService } from '../../core/services/toast.service';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { IconComponent } from '../../shared/components/icon.component';

@Component({
  selector: 'ls-student-notifications',
  standalone: true,
  imports: [RouterLink, IconComponent, EmptyStateComponent],
  template: `
    <div class="ls-page-header">
      <div>
        <h1 class="ls-page-title">Notifications</h1>
        <p class="ls-page-subtitle">Stay updated on grades, certificates, enrolments, and platform announcements.</p>
      </div>
      <div class="ls-header-actions">
        <div class="ls-tabs">
          <button type="button" class="ls-tab" [class.active]="tab() === 'all'" (click)="tab.set('all')">All</button>
          <button type="button" class="ls-tab" [class.active]="tab() === 'unread'" (click)="tab.set('unread')">Unread ({{ unreadCount() }})</button>
        </div>
        <button type="button" class="ls-btn ls-btn-secondary ls-btn-sm" (click)="markAll()" [disabled]="unreadCount() === 0">
          Mark All Read
        </button>
      </div>
    </div>

    <div class="ls-card">
      @for (n of filtered(); track n.id) {
        <div class="ls-notif-item" [class.unread]="!n.read">
          <div class="ls-notif-ico" [class]="'type-' + n.type.toLowerCase()">
            <ls-icon
              [name]="
                n.type === 'CERTIFICATE' ? 'award' :
                n.type === 'GRADE' ? 'check-square' :
                n.type === 'ANNOUNCEMENT' ? 'megaphone' :
                n.type === 'SUCCESS' ? 'check-circle' : 'bell'
              "
              [size]="18"
            />
          </div>
          <div style="flex:1; min-width:0">
            <div class="ls-flex ls-items-center ls-justify-between ls-gap-2 ls-flex-wrap">
              <strong class="ls-text-primary ls-text-sm">{{ n.title }}</strong>
              <span class="ls-text-xs ls-text-muted">{{ n.createdAt.slice(0, 10) }}</span>
            </div>
            <p class="ls-text-sm ls-text-muted ls-mt-1">{{ n.message }}</p>
            <div class="ls-flex ls-gap-3 ls-mt-2">
              @if (n.actionUrl) {
                <a [routerLink]="n.actionUrl" class="ls-text-xs ls-font-bold" style="color:var(--ls-indigo-700)" (click)="markRead(n.id)">Open</a>
              }
              @if (!n.read) {
                <button type="button" class="ls-link-btn" (click)="markRead(n.id)">Mark read</button>
              }
            </div>
          </div>
        </div>
      } @empty {
        <ls-empty-state icon="bell" title="All caught up!" description="No notifications match your current filter." />
      }
    </div>
  `,
  styles: [
    `
      .ls-notif-item {
        display: flex; gap: 14px; padding: 18px 22px; border-bottom: 1px solid var(--ls-border);
      }
      .ls-notif-item:last-child { border-bottom: none; }
      .ls-notif-item.unread { background: #f5f7ff; }
      .ls-notif-ico {
        width: 40px; height: 40px; border-radius: 10px; display: flex; align-items: center; justify-content: center; flex-shrink: 0;
        background: var(--ls-indigo-50); color: var(--ls-indigo-700);
      }
      .type-certificate { background: var(--ls-violet-50); color: var(--ls-violet-700); }
      .type-grade, .type-success { background: var(--ls-success-bg); color: var(--ls-success); }
      .type-announcement { background: var(--ls-blue-50); color: var(--ls-blue-600); }
      .ls-link-btn {
        border: none; background: transparent; padding: 0; font-size: 0.78rem; font-weight: 600;
        color: var(--ls-text-muted); cursor: pointer;
      }
      .ls-link-btn:hover { color: var(--ls-text-primary); }
    `,
  ],
})
export class StudentNotificationsComponent implements OnInit {
  private readonly auth = inject(AuthService);
  readonly store = inject(LearnSphereStoreService);
  private readonly notificationApi = inject(NotificationApiService);
  private readonly toast = inject(ToastService);

  readonly tab = signal<'all' | 'unread'>('all');
  private readonly liveNotifs = signal<NotificationItem[]>([]);

  readonly allNotifs = computed(() => {
    if (!this.auth.isMockMode()) return this.liveNotifs();
    const u = this.auth.currentUser();
    return u ? this.store.getNotificationsForUser(u) : [];
  });

  readonly unreadCount = computed(() => this.allNotifs().filter((n) => !n.read).length);

  readonly filtered = computed(() =>
    this.tab() === 'unread' ? this.allNotifs().filter((n) => !n.read) : this.allNotifs()
  );

  ngOnInit(): void {
    if (!this.auth.isMockMode()) {
      this.reloadLive();
    }
  }

  private reloadLive(): void {
    this.notificationApi.getMyInbox().subscribe({
      next: (inbox) => this.liveNotifs.set(mapNotificationInboxDto(inbox).items),
      error: (err: unknown) => this.toast.error('Failed to load notifications', parseProblemDetail(err).detail),
    });
  }

  markRead(id: string): void {
    if (!this.auth.isMockMode()) {
      this.notificationApi.markRead(id).subscribe({
        next: () => this.liveNotifs.update((list) => list.map((n) => (n.id === id ? { ...n, read: true } : n))),
        error: () => undefined,
      });
      return;
    }
    this.store.markNotificationRead(id);
  }

  markAll(): void {
    const u = this.auth.currentUser();
    if (!u) return;
    if (!this.auth.isMockMode()) {
      this.notificationApi.markAllRead().subscribe({
        next: () => {
          this.liveNotifs.update((list) => list.map((n) => ({ ...n, read: true })));
          this.toast.success('All notifications marked as read');
        },
        error: (err: unknown) => this.toast.error('Action failed', parseProblemDetail(err).detail),
      });
      return;
    }
    this.store.markAllNotificationsRead(u);
    this.toast.success('All notifications marked as read');
  }
}
