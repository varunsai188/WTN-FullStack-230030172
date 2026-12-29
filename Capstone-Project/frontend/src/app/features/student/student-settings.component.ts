import { Component, inject, OnInit } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { parseProblemDetail } from '../../core/mappers/api.mappers';
import { UserApiService } from '../../core/services/api/user-api.service';
import { AuthService } from '../../core/services/auth.service';
import { LearnSphereStoreService } from '../../core/services/learnsphere-store.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon.component';

@Component({
  selector: 'ls-student-settings',
  standalone: true,
  imports: [ReactiveFormsModule, IconComponent],
  template: `
    <div class="ls-page-header">
      <div>
        <h1 class="ls-page-title">Profile Settings</h1>
        <p class="ls-page-subtitle">Manage your personal details, learning goal, and notification preferences.</p>
      </div>
    </div>

    <div class="ls-grid ls-grid-2-1">
      <div class="ls-card ls-card-pad-lg">
        <h2 style="font-size:1.15rem">Personal Information</h2>
        <form [formGroup]="profileForm" (ngSubmit)="saveProfile()" class="ls-flex-col ls-gap-4 ls-mt-4">
          <div class="ls-form-row">
            <div class="ls-form-group">
              <label class="ls-label">Full Name</label>
              <input type="text" class="ls-input" formControlName="name" />
            </div>
            <div class="ls-form-group">
              <label class="ls-label">Location</label>
              <input type="text" class="ls-input" formControlName="location" />
            </div>
          </div>
          <div class="ls-form-group">
            <label class="ls-label">Headline</label>
            <input type="text" class="ls-input" formControlName="headline" />
          </div>
          <div class="ls-form-group">
            <label class="ls-label">Bio</label>
            <textarea class="ls-textarea" formControlName="bio"></textarea>
          </div>
          <div class="ls-form-group" style="max-width:220px">
            <label class="ls-label">Daily Learning Goal (Minutes)</label>
            <input type="number" class="ls-input" formControlName="dailyGoalMinutes" min="10" max="240" />
          </div>
          <div>
            <button type="submit" class="ls-btn ls-btn-primary" [disabled]="profileForm.invalid">
              <ls-icon name="check" [size]="16" /> Save Changes
            </button>
          </div>
        </form>
      </div>

      <div class="ls-flex-col ls-gap-5">
        <div class="ls-card ls-card-pad" [formGroup]="profileForm">
          <h3 style="font-size:1rem">Notification Preferences</h3>
          <div class="ls-flex-col ls-gap-4 ls-mt-4">
            <div class="ls-flex ls-items-center ls-justify-between ls-gap-2">
              <div>
                <div class="ls-font-semibold ls-text-sm">Assignment Reminders</div>
                <div class="ls-text-xs ls-text-muted">Due date alerts</div>
              </div>
              <label class="ls-switch"><input type="checkbox" formControlName="assignmentReminders" /><span class="ls-switch-slider"></span></label>
            </div>
            <div class="ls-flex ls-items-center ls-justify-between ls-gap-2">
              <div>
                <div class="ls-font-semibold ls-text-sm">Published Grades</div>
                <div class="ls-text-xs ls-text-muted">Instant mark notifications</div>
              </div>
              <label class="ls-switch"><input type="checkbox" formControlName="announcementAlerts" /><span class="ls-switch-slider"></span></label>
            </div>
            <div class="ls-flex ls-items-center ls-justify-between ls-gap-2">
              <div>
                <div class="ls-font-semibold ls-text-sm">Weekly Digest</div>
                <div class="ls-text-xs ls-text-muted">Progress summary email</div>
              </div>
              <label class="ls-switch"><input type="checkbox" formControlName="weeklyDigest" /><span class="ls-switch-slider"></span></label>
            </div>
          </div>
        </div>

        <div class="ls-card ls-card-pad">
          <h3 style="font-size:1rem">Account Security</h3>
          <p class="ls-text-xs ls-text-muted ls-mt-2">
            Password changes and MFA enforcement will connect to the Spring Security Auth Microservice in production.
          </p>
          <button type="button" class="ls-btn ls-btn-secondary ls-btn-sm ls-mt-3" (click)="toast.info('Demo mode', 'Security actions are disabled in client-side preview.')">
            Change Password
          </button>
        </div>
      </div>
    </div>
  `,
})
export class StudentSettingsComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly store = inject(LearnSphereStoreService);
  private readonly userApi = inject(UserApiService);
  readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);

  readonly profileForm = this.fb.nonNullable.group({
    name: ['', Validators.required],
    location: [''],
    headline: [''],
    bio: [''],
    dailyGoalMinutes: [45, [Validators.min(10), Validators.max(240)]],
    assignmentReminders: [true],
    announcementAlerts: [true],
    weeklyDigest: [true],
  });

  ngOnInit(): void {
    if (!this.auth.isMockMode()) {
      this.userApi.getMe().subscribe({
        next: (u) => {
          this.profileForm.patchValue({
            name: u.name,
            location: u.location ?? '',
            headline: u.headline ?? '',
            bio: u.bio ?? '',
            dailyGoalMinutes: u.preferences?.dailyGoalMinutes ?? 45,
            assignmentReminders: u.preferences?.assignmentReminders ?? true,
            announcementAlerts: u.preferences?.announcementAlerts ?? true,
            weeklyDigest: u.preferences?.weeklyDigest ?? true,
          });
        },
        error: () => undefined,
      });
      return;
    }
    const u = this.auth.currentUser();
    if (u) {
      this.profileForm.patchValue({
        name: u.name,
        location: u.location,
        headline: u.headline,
        bio: u.bio,
        dailyGoalMinutes: u.preferences?.dailyGoalMinutes ?? 45,
        assignmentReminders: u.preferences?.assignmentReminders ?? true,
        announcementAlerts: u.preferences?.announcementAlerts ?? true,
        weeklyDigest: u.preferences?.weeklyDigest ?? true,
      });
    }
  }

  saveProfile(): void {
    const u = this.auth.currentUser();
    if (!u || this.profileForm.invalid) return;
    const v = this.profileForm.getRawValue();
    if (!this.auth.isMockMode()) {
      this.userApi
        .updateMe({
          name: v.name.trim(),
          location: v.location.trim(),
          headline: v.headline.trim(),
          bio: v.bio.trim(),
          preferences: {
            emailNotifications: u.preferences?.emailNotifications ?? true,
            assignmentReminders: v.assignmentReminders,
            gradeNotifications: true,
            announcementAlerts: v.announcementAlerts,
            weeklyDigest: v.weeklyDigest,
            dailyGoalMinutes: v.dailyGoalMinutes,
          },
        })
        .subscribe({
          next: () => {
            this.auth.loadCurrentUserProfile().subscribe({ error: () => undefined });
            this.toast.success('Profile updated', 'Your changes have been saved.');
          },
          error: (err: unknown) => this.toast.error('Update failed', parseProblemDetail(err).detail),
        });
      return;
    }
    this.store.updateUserProfile(u.id, {
      name: v.name.trim(),
      location: v.location.trim(),
      headline: v.headline.trim(),
      bio: v.bio.trim(),
      preferences: {
        emailNotifications: u.preferences?.emailNotifications ?? true,
        assignmentReminders: v.assignmentReminders,
        announcementAlerts: v.announcementAlerts,
        weeklyDigest: v.weeklyDigest,
        dailyGoalMinutes: v.dailyGoalMinutes,
      },
    });
    this.toast.success('Profile updated', 'Your changes have been saved.');
  }
}
