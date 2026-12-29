import { Component, inject, OnInit } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { isCapabilityAvailable } from '../../core/config/api.config';
import { parseProblemDetail } from '../../core/mappers/api.mappers';
import { UserApiService } from '../../core/services/api/user-api.service';
import { AuthService } from '../../core/services/auth.service';
import { LearnSphereStoreService } from '../../core/services/learnsphere-store.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon.component';

@Component({
  selector: 'ls-instructor-profile',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, IconComponent],
  template: `
    <div class="ls-page-header">
      <div>
        <h1 class="ls-page-title">Instructor Profile</h1>
        <p class="ls-page-subtitle">Update your public biography, headline, and areas of expertise.</p>
      </div>
      @if (showPublicLink && auth.currentUser(); as u) {
        <a [routerLink]="['/instructors', u.id]" class="ls-btn ls-btn-secondary ls-btn-sm">
          <ls-icon name="external-link" [size]="15" /> View Public Profile
        </a>
      }
    </div>

    <div class="ls-grid ls-grid-2-1">
      <div class="ls-card ls-card-pad-lg">
        <form [formGroup]="form" (ngSubmit)="save()" class="ls-flex-col ls-gap-4">
          <div class="ls-form-row">
            <div class="ls-form-group">
              <label class="ls-label">Display Name</label>
              <input type="text" class="ls-input" formControlName="name" />
            </div>
            <div class="ls-form-group">
              <label class="ls-label">Location</label>
              <input type="text" class="ls-input" formControlName="location" />
            </div>
          </div>
          <div class="ls-form-group">
            <label class="ls-label">Professional Headline</label>
            <input type="text" class="ls-input" formControlName="headline" />
          </div>
          <div class="ls-form-group">
            <label class="ls-label">Bio</label>
            <textarea class="ls-textarea" rows="4" formControlName="bio"></textarea>
          </div>
          <div class="ls-form-group">
            <label class="ls-label">Specializations <span class="ls-label-hint">(comma-separated)</span></label>
            <input type="text" class="ls-input" formControlName="specializations" />
          </div>
          <div>
            <button type="submit" class="ls-btn ls-btn-primary">Save Instructor Profile</button>
          </div>
        </form>
      </div>

      @if (auth.currentUser(); as u) {
        <div class="ls-card ls-card-pad" style="text-align:center; align-self:start">
          <div class="ls-avatar ls-avatar-xl" style="margin:0 auto" [style.background]="u.avatarColor">
            {{ u.avatarInitials }}
          </div>
          <h3 class="ls-mt-3">{{ form.controls.name.value || u.name }}</h3>
          <p class="ls-text-sm ls-text-muted ls-mt-1">{{ form.controls.headline.value || u.headline }}</p>
          <div class="ls-flex ls-gap-2 ls-justify-center ls-flex-wrap ls-mt-4" style="justify-content:center">
            <span class="ls-badge ls-badge-success"><ls-icon name="shield-check" [size]="12" /> Verified</span>
            <span class="ls-badge ls-badge-primary">★ {{ u.rating?.toFixed(1) ?? '4.9' }}</span>
          </div>
        </div>
      }
    </div>
  `,
})
export class InstructorProfileComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly store = inject(LearnSphereStoreService);
  private readonly userApi = inject(UserApiService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);
  readonly showPublicLink = isCapabilityAvailable('publicInstructorDirectory', this.auth.isMockMode());

  readonly form = this.fb.nonNullable.group({
    name: ['', Validators.required],
    location: [''],
    headline: ['', Validators.required],
    bio: [''],
    specializations: [''],
  });

  ngOnInit(): void {
    if (!this.auth.isMockMode()) {
      this.userApi.getMe().subscribe({
        next: (u) => {
          this.form.patchValue({
            name: u.name,
            location: u.location ?? '',
            headline: u.headline ?? '',
            bio: u.bio ?? '',
          });
        },
        error: () => undefined,
      });
      return;
    }
    const u = this.auth.currentUser();
    if (u) {
      this.form.patchValue({
        name: u.name,
        location: u.location,
        headline: u.headline,
        bio: u.bio,
        specializations: (u.specializations ?? []).join(', '),
      });
    }
  }

  save(): void {
    const u = this.auth.currentUser();
    if (!u || this.form.invalid) return;
    const v = this.form.getRawValue();
    if (!this.auth.isMockMode()) {
      this.userApi
        .updateMe({
          name: v.name.trim(),
          location: v.location.trim(),
          headline: v.headline.trim(),
          bio: v.bio.trim(),
        })
        .subscribe({
          next: () => {
            this.auth.loadCurrentUserProfile().subscribe({ error: () => undefined });
            this.toast.success('Instructor profile saved');
          },
          error: (err: unknown) => this.toast.error('Save failed', parseProblemDetail(err).detail),
        });
      return;
    }
    this.store.updateUserProfile(u.id, {
      name: v.name.trim(),
      location: v.location.trim(),
      headline: v.headline.trim(),
      bio: v.bio.trim(),
      specializations: v.specializations.split(',').map((s) => s.trim()).filter(Boolean),
    });
    this.toast.success('Instructor profile saved');
  }
}
