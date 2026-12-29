import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { BrandLogoComponent } from '../../shared/components/brand-logo.component';
import { IconComponent } from '../../shared/components/icon.component';

@Component({
  selector: 'ls-login-page',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, BrandLogoComponent, IconComponent],
  template: `
    <div class="ls-auth-shell">
      <div class="ls-auth-grid">
        <div class="ls-auth-side">
          <ls-brand-logo variant="light" [showTagline]="true" />
          <h1>Welcome back to your learning workspace.</h1>
          <p>Access enrolled courses, track assessments, manage curricula, or oversee platform-wide analytics from one unified LMS.</p>
          <div class="ls-auth-highlights">
            <div><ls-icon name="check-circle" [size]="18" /> Role-specific dashboards for Student, Instructor &amp; Admin</div>
            <div><ls-icon name="check-circle" [size]="18" /> Synchronized mock data across all three workspaces</div>
            <div><ls-icon name="check-circle" [size]="18" /> Ready for Spring Security JWT integration</div>
          </div>
        </div>

        <div class="ls-auth-card-wrap">
          <div class="ls-card ls-auth-card">
            <h2>Sign in to LearnSphere</h2>
            <p class="ls-text-muted ls-text-sm ls-mt-1">
              {{ auth.isMockMode() ? 'Enter your account credentials or choose a quick-fill demo profile below.' : 'Enter your LearnSphere account credentials to access your workspace.' }}
            </p>

            @if (auth.isMockMode()) {
              <div class="ls-alert ls-alert-indigo ls-mt-4">
                <ls-icon name="info" [size]="17" />
                <div class="ls-text-xs">
                  <strong>Frontend Demo Mode:</strong> Authentication here uses client-side mock accounts for exploration.
                </div>
              </div>

              <div class="ls-demo-pills ls-mt-4">
                <button type="button" class="ls-demo-btn" (click)="fillDemo('aarav.mehta@learnsphere.edu')">
                  <span class="ls-badge ls-badge-primary">Student</span>
                  <span>Aarav Mehta</span>
                </button>
                <button type="button" class="ls-demo-btn" (click)="fillDemo('elena.rostova@learnsphere.edu')">
                  <span class="ls-badge ls-badge-violet">Instructor</span>
                  <span>Dr. Elena Rostova</span>
                </button>
                <button type="button" class="ls-demo-btn" (click)="fillDemo('admin@learnsphere.edu')">
                  <span class="ls-badge ls-badge-success">Admin</span>
                  <span>Nadia Al-Mansoor</span>
                </button>
              </div>
            }

            <form [formGroup]="form" (ngSubmit)="submit()" class="ls-flex-col ls-gap-4 ls-mt-5">
              @if (errorMsg()) {
                <div class="ls-alert ls-alert-danger">
                  <ls-icon name="alert-circle" [size]="17" />
                  <span>{{ errorMsg() }}</span>
                </div>
              }

              <div class="ls-form-group">
                <label class="ls-label" for="loginEmail">Email Address</label>
                <input id="loginEmail" type="email" class="ls-input" formControlName="email" placeholder="you@learnsphere.edu" />
                @if (form.controls.email.touched && form.controls.email.invalid) {
                  <span class="ls-field-error">Enter a valid email address.</span>
                }
              </div>

              <div class="ls-form-group">
                <div class="ls-flex ls-justify-between ls-items-center">
                  <label class="ls-label" for="loginPass">Password</label>
                  <a routerLink="/forgot-password" class="ls-text-xs ls-font-semibold" style="color:var(--ls-indigo-700)">Forgot password?</a>
                </div>
                <input id="loginPass" type="password" class="ls-input" formControlName="password" placeholder="Enter your password" />
                @if (form.controls.password.touched && form.controls.password.invalid) {
                  <span class="ls-field-error">Password must be at least 6 characters.</span>
                }
              </div>

              <button type="submit" class="ls-btn ls-btn-primary ls-btn-block ls-btn-lg" [disabled]="loading()">
                {{ loading() ? 'Signing in...' : 'Sign In' }}
                <ls-icon name="arrow-right" [size]="17" />
              </button>
            </form>

            <p class="ls-auth-switch">
              New to LearnSphere? <a routerLink="/register">Create an account</a>
            </p>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .ls-auth-shell { padding: 40px 24px 64px; min-height: calc(100vh - 140px); display: flex; align-items: center; }
      .ls-auth-grid {
        max-width: 1080px; width: 100%; margin: 0 auto; display: grid;
        grid-template-columns: 1fr 1.08fr; gap: 36px; align-items: stretch;
      }
      .ls-auth-side {
        border-radius: 22px; padding: 44px; color: #ffffff;
        background: linear-gradient(155deg, #0f172a 0%, #1e1b4b 58%, #312e81 100%);
        display: flex; flex-direction: column; justify-content: center; gap: 20px;
      }
      .ls-auth-side h1 { color: #ffffff; font-size: 2rem; line-height: 1.2; }
      .ls-auth-side p { color: #c7d2fe; line-height: 1.6; }
      .ls-auth-highlights { display: flex; flex-direction: column; gap: 12px; margin-top: 8px; font-size: 0.9rem; color: #e0e7ff; }
      .ls-auth-highlights div { display: flex; align-items: center; gap: 10px; }
      .ls-auth-card { padding: 34px; }
      .ls-auth-card h2 { font-size: 1.55rem; }
      .ls-demo-pills { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
      .ls-demo-btn {
        display: flex; flex-direction: column; align-items: flex-start; gap: 5px;
        padding: 10px 11px; border-radius: 10px; border: 1px solid var(--ls-border);
        background: var(--ls-surface-muted); cursor: pointer; font-size: 0.78rem;
        font-weight: 600; color: var(--ls-text-primary); transition: all 150ms ease;
      }
      .ls-demo-btn:hover { border-color: var(--ls-indigo-500); background: var(--ls-indigo-50); }
      .ls-auth-switch { margin-top: 20px; text-align: center; font-size: 0.88rem; color: var(--ls-text-muted); }
      .ls-auth-switch a { color: var(--ls-indigo-700); font-weight: 700; }
      @media (max-width: 900px) {
        .ls-auth-grid { grid-template-columns: 1fr; }
        .ls-auth-side { display: none; }
      }
      @media (max-width: 520px) {
        .ls-auth-card { padding: 24px 18px; }
        .ls-demo-pills { grid-template-columns: 1fr; }
      }
    `,
  ],
})
export class LoginPageComponent {
  private readonly fb = inject(FormBuilder);
  readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  readonly loading = signal(false);
  readonly errorMsg = signal('');

  readonly form = this.fb.nonNullable.group({
    email: [this.auth.isMockMode() ? 'aarav.mehta@learnsphere.edu' : '', [Validators.required, Validators.email]],
    password: [this.auth.isMockMode() ? 'LearnSphere@2026' : '', [Validators.required, Validators.minLength(6)]],
  });

  fillDemo(email: string): void {
    if (!this.auth.isMockMode()) return;
    this.form.patchValue({ email, password: 'DemoPassword123' });
    this.errorMsg.set('');
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.errorMsg.set('');
    const { email, password } = this.form.getRawValue();

    if (!this.auth.isMockMode()) {
      this.auth.loginLive(email, password).subscribe((res) => {
        this.loading.set(false);
        if (res.success && res.user) {
          this.auth.loadCurrentUserProfile().subscribe({ error: () => undefined });
          this.toast.success(`Welcome back, ${res.user.name}!`, `Signed into ${res.user.role} workspace.`);
          this.router.navigateByUrl(this.auth.getDashboardHome(res.user.role));
        } else {
          this.errorMsg.set(res.error ?? 'Invalid email or password.');
        }
      });
      return;
    }

    setTimeout(() => {
      const res = this.auth.login(email, password);
      this.loading.set(false);
      if (res.success && res.user) {
        this.toast.success(`Welcome back, ${res.user.name}!`, `Signed into ${res.user.role} demo workspace.`);
        this.router.navigateByUrl(this.auth.getDashboardHome(res.user.role));
      } else {
        this.errorMsg.set(res.error ?? 'Unable to sign in.');
      }
    }, 250);
  }
}
