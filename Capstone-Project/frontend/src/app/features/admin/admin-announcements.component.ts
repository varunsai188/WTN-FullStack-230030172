import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { mapAnnouncementDto, parseProblemDetail } from '../../core/mappers/api.mappers';
import { Announcement } from '../../core/models/lms.models';
import { NotificationApiService } from '../../core/services/api/notification-api.service';
import { AuthService } from '../../core/services/auth.service';
import { LearnSphereStoreService } from '../../core/services/learnsphere-store.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon.component';

@Component({
  selector: 'ls-admin-announcements',
  standalone: true,
  imports: [ReactiveFormsModule, IconComponent],
  template: `
    <div class="ls-page-header">
      <div>
        <h1 class="ls-page-title">Announcements</h1>
        <p class="ls-page-subtitle">Broadcast platform updates directly into Student and Instructor notification feeds.</p>
      </div>
    </div>

    <div class="ls-grid ls-grid-1-2">
      <div class="ls-card ls-card-pad" style="align-self:start">
        <h2 style="font-size:1.05rem">Publish Announcement</h2>
        <form [formGroup]="form" (ngSubmit)="publish()" class="ls-flex-col ls-gap-3 ls-mt-4">
          <div class="ls-form-group">
            <label class="ls-label">Title</label>
            <input type="text" class="ls-input" formControlName="title" placeholder="e.g. Scheduled Maintenance Notice" />
          </div>
          <div class="ls-form-group">
            <label class="ls-label">Message</label>
            <textarea class="ls-textarea" rows="4" formControlName="message" placeholder="Write clear details for your audience..."></textarea>
          </div>
          <div class="ls-form-row">
            <div class="ls-form-group">
              <label class="ls-label">Audience</label>
              <select class="ls-select" formControlName="audience">
                <option value="ALL">All Users</option>
                <option value="STUDENT">Students Only</option>
                <option value="INSTRUCTOR">Instructors Only</option>
              </select>
            </div>
            <div class="ls-form-group">
              <label class="ls-label">Priority</label>
              <select class="ls-select" formControlName="priority">
                <option value="NORMAL">Normal</option>
                <option value="IMPORTANT">Important</option>
              </select>
            </div>
          </div>
          <button type="submit" class="ls-btn ls-btn-primary ls-btn-sm" [disabled]="form.invalid">
            <ls-icon name="megaphone" [size]="15" /> Publish Broadcast
          </button>
        </form>
      </div>

      <div class="ls-flex-col ls-gap-4">
        @for (ann of announcements(); track ann.id) {
          <div class="ls-card ls-card-pad">
            <div class="ls-flex ls-items-center ls-justify-between ls-gap-2 ls-flex-wrap">
              <div class="ls-flex ls-items-center ls-gap-2">
                <span class="ls-badge" [class]="ann.priority === 'IMPORTANT' ? 'ls-badge-warning' : 'ls-badge-primary'">{{ ann.priority }}</span>
                <span class="ls-badge ls-badge-neutral">{{ ann.audience }}</span>
              </div>
              <button type="button" class="ls-btn-icon" (click)="remove(ann.id)" aria-label="Delete announcement">
                <ls-icon name="trash" [size]="15" />
              </button>
            </div>
            <h3 class="ls-mt-3" style="font-size:1.05rem">{{ ann.title }}</h3>
            <p class="ls-text-sm ls-text-muted ls-mt-2" style="line-height:1.6">{{ ann.message }}</p>
            <div class="ls-text-xs ls-text-muted ls-mt-3">Published by {{ ann.publishedBy }} on {{ ann.publishedAt }}</div>
          </div>
        }
      </div>
    </div>
  `,
})
export class AdminAnnouncementsComponent implements OnInit {
  readonly store = inject(LearnSphereStoreService);
  private readonly auth = inject(AuthService);
  private readonly notificationApi = inject(NotificationApiService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);

  private readonly liveAnnouncements = signal<Announcement[]>([]);
  readonly announcements = computed(() =>
    this.auth.isMockMode() ? this.store.announcements() : this.liveAnnouncements()
  );

  readonly form = this.fb.nonNullable.group({
    title: ['', Validators.required],
    message: ['', [Validators.required, Validators.minLength(10)]],
    audience: ['ALL' as 'ALL' | 'STUDENT' | 'INSTRUCTOR'],
    priority: ['NORMAL' as 'NORMAL' | 'IMPORTANT'],
  });

  ngOnInit(): void {
    if (!this.auth.isMockMode()) {
      this.reloadLive();
    }
  }

  private reloadLive(): void {
    this.notificationApi.listAnnouncements().subscribe({
      next: (list) => this.liveAnnouncements.set(list.map((a) => mapAnnouncementDto(a))),
      error: (err: unknown) => this.toast.error('Failed to load announcements', parseProblemDetail(err).detail),
    });
  }

  publish(): void {
    const admin = this.auth.currentUser();
    if (!admin || this.form.invalid) return;
    const v = this.form.getRawValue();
    if (!this.auth.isMockMode()) {
      this.notificationApi
        .createAnnouncement({ title: v.title.trim(), body: v.message.trim(), audience: v.audience })
        .subscribe({
          next: () => {
            this.form.reset({ title: '', message: '', audience: 'ALL', priority: 'NORMAL' });
            this.toast.success('Announcement broadcasted!', 'Published to notification-service.');
            this.reloadLive();
          },
          error: (err: unknown) => this.toast.error('Publish failed', parseProblemDetail(err).detail),
        });
      return;
    }
    this.store.publishAnnouncement(admin, v);
    this.form.reset({ title: '', message: '', audience: 'ALL', priority: 'NORMAL' });
    this.toast.success('Announcement broadcasted!', 'Visible immediately in target notification feeds.');
  }

  remove(id: string): void {
    if (!this.auth.isMockMode()) {
      this.notificationApi.deleteAnnouncement(id).subscribe({
        next: () => {
          this.toast.info('Announcement deleted');
          this.reloadLive();
        },
        error: (err: unknown) => this.toast.error('Delete failed', parseProblemDetail(err).detail),
      });
      return;
    }
    this.store.deleteAnnouncement(id);
  }
}
