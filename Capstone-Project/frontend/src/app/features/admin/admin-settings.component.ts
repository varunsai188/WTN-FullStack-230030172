import { Component, inject, OnInit } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { isCapabilityAvailable } from '../../core/config/api.config';
import { AuthService } from '../../core/services/auth.service';
import { LearnSphereStoreService } from '../../core/services/learnsphere-store.service';
import { ToastService } from '../../core/services/toast.service';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { IconComponent } from '../../shared/components/icon.component';

@Component({
  selector: 'ls-admin-settings',
  standalone: true,
  imports: [ReactiveFormsModule, IconComponent, EmptyStateComponent],
  template: `
    <div class="ls-page-header">
      <div>
        <h1 class="ls-page-title">System Settings</h1>
        <p class="ls-page-subtitle">Configure platform behavior, certificate numbering, and Spring Cloud backend endpoints.</p>
      </div>
      @if (available) {
        <button type="button" class="ls-btn ls-btn-danger-soft ls-btn-sm" (click)="resetDemo()">
          <ls-icon name="refresh" [size]="15" /> Reset Demo Data
        </button>
      }
    </div>

    @if (!available) {
      <div class="ls-card">
        <ls-empty-state
          icon="settings"
          title="System settings API is not yet implemented"
          description="Although /api/v1/admin/settings is routed in the API Gateway, user-service does not currently expose a controller for platform settings or audit logs. Manage settings via environment configuration until implemented."
        />
      </div>
    } @else {
    <form [formGroup]="form" (ngSubmit)="save()" class="ls-grid ls-grid-2">
      <div class="ls-card ls-card-pad-lg ls-flex-col ls-gap-4">
        <h2 style="font-size:1.1rem">Platform Configuration</h2>
        <div class="ls-form-group">
          <label class="ls-label">Platform Name</label>
          <input type="text" class="ls-input" formControlName="platformName" />
        </div>
        <div class="ls-form-group">
          <label class="ls-label">Tagline</label>
          <input type="text" class="ls-input" formControlName="tagline" />
        </div>
        <div class="ls-form-row">
          <div class="ls-form-group">
            <label class="ls-label">Support Email</label>
            <input type="email" class="ls-input" formControlName="supportEmail" />
          </div>
          <div class="ls-form-group">
            <label class="ls-label">Certificate Prefix</label>
            <input type="text" class="ls-input" formControlName="certificatePrefix" />
          </div>
        </div>

        <hr class="ls-divider" />

        <div class="ls-flex ls-items-center ls-justify-between">
          <div>
            <div class="ls-font-semibold ls-text-sm">Enable Course Pricing</div>
            <div class="ls-text-xs ls-text-muted">Show prices on catalogue cards (off = included)</div>
          </div>
          <label class="ls-switch"><input type="checkbox" formControlName="pricingEnabled" /><span class="ls-switch-slider"></span></label>
        </div>

        <div class="ls-flex ls-items-center ls-justify-between">
          <div>
            <div class="ls-font-semibold ls-text-sm">Auto-Approve Instructor Courses</div>
            <div class="ls-text-xs ls-text-muted">Skip manual Admin approval queue when submitted</div>
          </div>
          <label class="ls-switch"><input type="checkbox" formControlName="autoApproveCourses" /><span class="ls-switch-slider"></span></label>
        </div>

        <div class="ls-flex ls-items-center ls-justify-between">
          <div>
            <div class="ls-font-semibold ls-text-sm">Allow Self Registration</div>
            <div class="ls-text-xs ls-text-muted">Permit learners and instructors to register publicly</div>
          </div>
          <label class="ls-switch"><input type="checkbox" formControlName="allowSelfRegistration" /><span class="ls-switch-slider"></span></label>
        </div>

        <div>
          <button type="submit" class="ls-btn ls-btn-primary">Save Settings</button>
        </div>
      </div>

      <div class="ls-card ls-card-pad-lg ls-flex-col ls-gap-4" style="align-self:start">
        <h2 style="font-size:1.1rem">Backend Integration Endpoints</h2>
        <div class="ls-alert ls-alert-info">
          <ls-icon name="server" [size]="17" />
          <span class="ls-text-xs">
            Planned Spring Boot microservices configuration. Currently running in <strong>mock mode</strong> (<code>environment.useMockApi = true</code>).
          </span>
        </div>
        <div class="ls-form-group">
          <label class="ls-label">Spring Cloud API Gateway URL</label>
          <input type="text" class="ls-input" formControlName="defaultApiGatewayUrl" />
        </div>
        <div class="ls-form-group">
          <label class="ls-label">Netflix Eureka Discovery URL</label>
          <input type="text" class="ls-input" formControlName="eurekaRegistryUrl" />
        </div>
        <div class="ls-form-group">
          <label class="ls-label">Apache Kafka Bootstrap Broker</label>
          <input type="text" class="ls-input" formControlName="kafkaBrokerUrl" />
        </div>
      </div>
    </form>
    }
  `,
})
export class AdminSettingsComponent implements OnInit {
  private readonly store = inject(LearnSphereStoreService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);
  readonly available = isCapabilityAvailable('adminSettingsAndLogs', this.auth.isMockMode());

  readonly form = this.fb.nonNullable.group({
    platformName: ['', Validators.required],
    tagline: ['', Validators.required],
    supportEmail: ['', [Validators.required, Validators.email]],
    certificatePrefix: ['LS-CERT', Validators.required],
    pricingEnabled: [true],
    autoApproveCourses: [false],
    allowSelfRegistration: [true],
    defaultApiGatewayUrl: [''],
    eurekaRegistryUrl: [''],
    kafkaBrokerUrl: [''],
  });

  ngOnInit(): void {
    this.form.patchValue(this.store.settings());
  }

  save(): void {
    if (this.form.invalid) return;
    this.store.updateSettings(this.form.getRawValue());
    this.toast.success('System settings saved');
  }

  resetDemo(): void {
    this.store.resetDemoData();
    this.form.patchValue(this.store.settings());
    this.toast.warning('Demo data restored to defaults');
  }
}
