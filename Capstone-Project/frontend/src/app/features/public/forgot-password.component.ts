import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { isCapabilityAvailable } from '../../core/config/api.config';
import { AuthService } from '../../core/services/auth.service';
import { IconComponent } from '../../shared/components/icon.component';

@Component({
  selector: 'ls-forgot-password-page',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, IconComponent],
  template: `
    <div class="ls-fp-shell">
      <div class="ls-card ls-fp-card">
        <div class="ls-fp-icon"><ls-icon name="lock" [size]="24" /></div>
        @if (!available) {
          <h1>Password Reset Unavailable</h1>
          <p class="ls-text-muted ls-text-sm ls-mt-2">
            Self-service password recovery is not yet enabled on the backend authentication service. Please contact your LearnSphere administrator for account assistance.
          </p>
          <div class="ls-alert ls-alert-info ls-mt-4" style="text-align:left">
            <ls-icon name="info" [size]="16" />
            <span class="ls-text-xs">This capability is intentionally gated until a signed password-reset token endpoint is deployed.</span>
          </div>
        } @else if (!sent()) {
          <h1>Reset your password</h1>
          <p class="ls-text-muted ls-text-sm ls-mt-2">
            Enter the email associated with your LearnSphere account and we will send recovery instructions once the email notification service is connected.
          </p>

          <form [formGroup]="form" (ngSubmit)="submit()" class="ls-flex-col ls-gap-4 ls-mt-5">
            <div class="ls-form-group" style="text-align:left">
              <label class="ls-label" for="fpEmail">Email Address</label>
              <input id="fpEmail" type="email" class="ls-input" formControlName="email" placeholder="you@learnsphere.edu" />
              @if (form.controls.email.touched && form.controls.email.invalid) {
                <span class="ls-field-error">Enter a valid email address.</span>
              }
            </div>
            <button type="submit" class="ls-btn ls-btn-primary ls-btn-block">Send Reset Link</button>
          </form>
        } @else {
          <div class="ls-fp-sent">
            <h1>Check your inbox</h1>
            <p class="ls-text-muted ls-text-sm ls-mt-2">
              In production, a time-limited reset token would be dispatched to <strong>{{ form.controls.email.value }}</strong> via the Notification Microservice.
            </p>
            <div class="ls-alert ls-alert-info ls-mt-4" style="text-align:left">
              <ls-icon name="info" [size]="16" />
              <span class="ls-text-xs">Demo mode: no real email was sent. You can return to login and pick any demo account.</span>
            </div>
          </div>
        }

        <a routerLink="/login" class="ls-fp-back">
          <ls-icon name="arrow-left" [size]="15" /> Back to Sign In
        </a>
      </div>
    </div>
  `,
  styles: [
    `
      .ls-fp-shell { min-height: calc(100vh - 160px); display: flex; align-items: center; justify-content: center; padding: 40px 20px; }
      .ls-fp-card { width: 100%; max-width: 460px; padding: 38px 34px; text-align: center; }
      .ls-fp-icon {
        width: 56px; height: 56px; border-radius: 16px; background: var(--ls-indigo-50); color: var(--ls-indigo-700);
        display: inline-flex; align-items: center; justify-content: center; margin-bottom: 18px;
      }
      .ls-fp-card h1 { font-size: 1.5rem; }
      .ls-fp-back {
        display: inline-flex; align-items: center; gap: 6px; margin-top: 24px;
        font-size: 0.87rem; font-weight: 600; color: var(--ls-indigo-700);
      }
    `,
  ],
})
export class ForgotPasswordPageComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  readonly available = isCapabilityAvailable('forgotPassword', this.auth.isMockMode());
  readonly sent = signal(false);

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
  });

  submit(): void {
    if (!this.available) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.sent.set(true);
  }
}
