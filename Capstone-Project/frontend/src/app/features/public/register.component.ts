import { Component, inject, OnInit, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { LearnSphereStoreService } from '../../core/services/learnsphere-store.service';
import { ToastService } from '../../core/services/toast.service';
import { BrandLogoComponent } from '../../shared/components/brand-logo.component';
import { IconComponent } from '../../shared/components/icon.component';

function passwordsMatchValidator(control: AbstractControl): ValidationErrors | null {
  const pw = control.get('password')?.value;
  const confirm = control.get('confirmPassword')?.value;
  return pw && confirm && pw !== confirm ? { mismatch: true } : null;
}

@Component({
  selector: 'ls-register-page',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, BrandLogoComponent, IconComponent],
  template: `
    <div class="ls-auth-shell">
      <div class="ls-auth-grid">
        <div class="ls-auth-side">
          <ls-brand-logo variant="light" [showTagline]="true" />
          <h1>Start building career-defining skills today.</h1>
          <p>Join as a learner to access curated tracks and verified certificates, or as an instructor to author and publish courses.</p>
          <div class="ls-auth-highlights">
            <div><ls-icon name="check-circle" [size]="18" /> Free &amp; structured learning tracks</div>
            <div><ls-icon name="check-circle" [size]="18" /> Interactive quizzes &amp; graded capstones</div>
            <div><ls-icon name="check-circle" [size]="18" /> Complete instructor curriculum studio</div>
          </div>
        </div>

        <div class="ls-card ls-auth-card">
          <h2>Create your LearnSphere account</h2>
          <p class="ls-text-muted ls-text-sm ls-mt-1">
            {{ auth.isMockMode() ? 'Choose your role to explore a personalized demo workspace.' : 'Create your learner account to enroll in courses and earn verified certificates.' }}
          </p>

          @if (auth.isMockMode() && !store.settings().allowSelfRegistration) {
            <div class="ls-alert ls-alert-warning ls-mt-5">
              <ls-icon name="alert-circle" [size]="18" />
              <div>
                <strong>Self-registration is currently disabled.</strong>
                An administrator turned off public registration in System Settings. You can still sign in using demo accounts.
              </div>
            </div>
            <a routerLink="/login" class="ls-btn ls-btn-primary ls-btn-block ls-mt-4">Go to Sign In</a>
          } @else {
          <form [formGroup]="form" (ngSubmit)="submit()" class="ls-flex-col ls-gap-4 ls-mt-5">
            @if (errorMsg()) {
              <div class="ls-alert ls-alert-danger">
                <ls-icon name="alert-circle" [size]="17" />
                <span>{{ errorMsg() }}</span>
              </div>
            }

            @if (auth.isMockMode()) {
              <div class="ls-form-group">
                <label class="ls-label">I am joining as</label>
                <div class="ls-role-pick">
                  <button type="button" [class.active]="form.controls.role.value === 'STUDENT'" (click)="form.controls.role.setValue('STUDENT')">
                    <ls-icon name="graduation-cap" [size]="18" />
                    <span>Student</span>
                  </button>
                  <button type="button" [class.active]="form.controls.role.value === 'INSTRUCTOR'" (click)="form.controls.role.setValue('INSTRUCTOR')">
                    <ls-icon name="book-open" [size]="18" />
                    <span>Instructor</span>
                  </button>
                </div>
              </div>
            } @else {
              <div class="ls-alert ls-alert-indigo">
                <ls-icon name="info" [size]="16" />
                <span class="ls-text-xs">
                  Public registration creates a <strong>Student</strong> account. Instructor accounts are provisioned by platform administrators.
                </span>
              </div>
            }

            <div class="ls-form-group">
              <label class="ls-label" for="regName">Full Name</label>
              <input id="regName" type="text" class="ls-input" formControlName="name" placeholder="e.g. Ananya Sharma" />
              @if (form.controls.name.touched && form.controls.name.invalid) {
                <span class="ls-field-error">Please enter your full name (min 2 characters).</span>
              }
            </div>

            <div class="ls-form-group">
              <label class="ls-label" for="regEmail">Email Address</label>
              <input id="regEmail" type="email" class="ls-input" formControlName="email" placeholder="ananya@example.com" />
              @if (form.controls.email.touched && form.controls.email.invalid) {
                <span class="ls-field-error">Enter a valid email address.</span>
              }
            </div>

            <div class="ls-form-group">
              <label class="ls-label" for="regHeadline">Headline <span class="ls-label-hint">(Optional)</span></label>
              <input id="regHeadline" type="text" class="ls-input" formControlName="headline" placeholder="e.g. Computer Science Student / Backend Engineer" />
            </div>

            <div class="ls-form-row">
              <div class="ls-form-group">
                <label class="ls-label" for="regPass">Password</label>
                <input id="regPass" type="password" class="ls-input" formControlName="password" placeholder="Min 8 chars, letters & numbers" />
                @if (form.controls.password.touched && form.controls.password.invalid) {
                  <span class="ls-field-error">Use at least 8 characters including a letter and a number.</span>
                }
              </div>
              <div class="ls-form-group">
                <label class="ls-label" for="regConfirm">Confirm Password</label>
                <input id="regConfirm" type="password" class="ls-input" formControlName="confirmPassword" placeholder="Repeat password" />
                @if (form.hasError('mismatch') && form.controls.confirmPassword.touched) {
                  <span class="ls-field-error">Passwords do not match.</span>
                }
              </div>
            </div>

            <label class="ls-flex ls-items-center ls-gap-2 ls-text-xs ls-text-secondary" style="cursor:pointer">
              <input type="checkbox" formControlName="acceptTerms" />
              <span>I agree to the LearnSphere Terms of Service and Privacy Policy.</span>
            </label>
            @if (form.controls.acceptTerms.touched && form.controls.acceptTerms.invalid) {
              <span class="ls-field-error">Please accept the terms to create an account.</span>
            }

            <button type="submit" class="ls-btn ls-btn-primary ls-btn-block ls-btn-lg" [disabled]="loading()">
              {{ loading() ? 'Creating account...' : 'Create Account' }}
              <ls-icon name="arrow-right" [size]="17" />
            </button>
          </form>
          }

          <p class="ls-auth-switch">
            Already have an account? <a routerLink="/login">Sign in</a>
          </p>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .ls-auth-shell { padding: 40px 24px 64px; min-height: calc(100vh - 140px); display: flex; align-items: center; }
      .ls-auth-grid { max-width: 1080px; width: 100%; margin: 0 auto; display: grid; grid-template-columns: 1fr 1.15fr; gap: 36px; align-items: stretch; }
      .ls-auth-side {
        border-radius: 22px; padding: 44px; color: #ffffff;
        background: linear-gradient(155deg, #0f172a 0%, #1e1b4b 58%, #312e81 100%);
        display: flex; flex-direction: column; justify-content: center; gap: 20px;
      }
      .ls-auth-side h1 { color: #ffffff; font-size: 2rem; line-height: 1.2; }
      .ls-auth-side p { color: #c7d2fe; line-height: 1.6; }
      .ls-auth-highlights { display: flex; flex-direction: column; gap: 12px; font-size: 0.9rem; color: #e0e7ff; }
      .ls-auth-highlights div { display: flex; align-items: center; gap: 10px; }
      .ls-auth-card { padding: 34px; }
      .ls-auth-card h2 { font-size: 1.5rem; }
      .ls-role-pick { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
      .ls-role-pick button {
        display: flex; align-items: center; justify-content: center; gap: 8px;
        padding: 11px; border-radius: 10px; border: 1.5px solid var(--ls-border);
        background: var(--ls-white); color: var(--ls-text-secondary); font-weight: 600; cursor: pointer;
        transition: all 150ms ease;
      }
      .ls-role-pick button.active {
        border-color: var(--ls-indigo-700); background: var(--ls-indigo-50); color: var(--ls-indigo-900);
      }
      .ls-auth-switch { margin-top: 18px; text-align: center; font-size: 0.88rem; color: var(--ls-text-muted); }
      .ls-auth-switch a { color: var(--ls-indigo-700); font-weight: 700; }
      @media (max-width: 900px) {
        .ls-auth-grid { grid-template-columns: 1fr; }
        .ls-auth-side { display: none; }
      }
    `,
  ],
})
export class RegisterPageComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  readonly auth = inject(AuthService);
  readonly store = inject(LearnSphereStoreService);
  private readonly toast = inject(ToastService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly loading = signal(false);
  readonly errorMsg = signal('');

  readonly form = this.fb.nonNullable.group(
    {
      role: ['STUDENT' as 'STUDENT' | 'INSTRUCTOR', Validators.required],
      name: ['', [Validators.required, Validators.minLength(2)]],
      email: ['', [Validators.required, Validators.email]],
      headline: [''],
      password: [
        '',
        [
          Validators.required,
          Validators.minLength(8),
          Validators.maxLength(72),
          Validators.pattern(/^(?=.*[A-Za-z])(?=.*\d).+$/),
        ],
      ],
      confirmPassword: ['', [Validators.required]],
      acceptTerms: [false, [Validators.requiredTrue]],
    },
    { validators: passwordsMatchValidator }
  );

  ngOnInit(): void {
    this.route.queryParams.subscribe((params) => {
      if (this.auth.isMockMode() && params['role'] === 'INSTRUCTOR') {
        this.form.controls.role.setValue('INSTRUCTOR');
      }
    });
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { name, email, role, headline, password } = this.form.getRawValue();
    this.errorMsg.set('');

    if (!this.auth.isMockMode()) {
      this.loading.set(true);
      this.auth.registerLive({ name, email, password, headline }).subscribe((res) => {
        this.loading.set(false);
        if (res.success && res.user) {
          this.auth.loadCurrentUserProfile().subscribe({ error: () => undefined });
          this.toast.success('Account created!', `Welcome to LearnSphere, ${res.user.name}.`);
          this.router.navigateByUrl(this.auth.getDashboardHome(res.user.role));
        } else {
          this.errorMsg.set(res.error ?? 'Could not create account.');
        }
      });
      return;
    }

    const res = this.auth.register({ name, email, role, headline });
    if (res.success && res.user) {
      this.toast.success('Account created!', `Welcome to LearnSphere, ${res.user.name}.`);
      this.router.navigateByUrl(this.auth.getDashboardHome(res.user.role));
    } else {
      this.errorMsg.set(res.error ?? 'Could not create account.');
    }
  }
}
