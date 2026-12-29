import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { extractPageContent, mapCertificateDto, parseProblemDetail } from '../../core/mappers/api.mappers';
import { Certificate } from '../../core/models/lms.models';
import { CertificateApiService } from '../../core/services/api/certificate-api.service';
import { AuthService } from '../../core/services/auth.service';
import { LearnSphereStoreService } from '../../core/services/learnsphere-store.service';
import { ToastService } from '../../core/services/toast.service';
import { CertificateModalComponent } from '../../shared/components/certificate-modal.component';

@Component({
  selector: 'ls-admin-certificates',
  standalone: true,
  imports: [CertificateModalComponent],
  template: `
    <div class="ls-page-header">
      <div>
        <h1 class="ls-page-title">Certificate Management</h1>
        <p class="ls-page-subtitle">Audit, preview, verify, or revoke issued LearnSphere credentials.</p>
      </div>
    </div>

    <div class="ls-card">
      <div class="ls-table-wrap">
        <table class="ls-table">
          <thead>
            <tr>
              <th>Certificate Code</th>
              <th>Student</th>
              <th>Course</th>
              <th>Issued</th>
              <th>Standing</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            @for (cert of certificates(); track cert.id) {
              <tr>
                <td class="ls-font-bold ls-text-primary">{{ cert.certificateCode }}</td>
                <td>{{ cert.studentName }}</td>
                <td>{{ cert.courseTitle }}</td>
                <td>{{ cert.issuedAt }}</td>
                <td>{{ cert.finalGrade }}</td>
                <td><span class="ls-badge" [class]="cert.status === 'VALID' ? 'ls-badge-success' : 'ls-badge-danger'">{{ cert.status }}</span></td>
                <td>
                  <div class="ls-flex ls-gap-2">
                    <button type="button" class="ls-btn ls-btn-soft ls-btn-sm" (click)="preview.set(cert)">Preview</button>
                    <button type="button" class="ls-btn ls-btn-sm" [class]="cert.status === 'VALID' ? 'ls-btn-danger-soft' : 'ls-btn-secondary'" (click)="toggle(cert.id)">
                      {{ cert.status === 'VALID' ? 'Revoke' : 'Restore' }}
                    </button>
                  </div>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>

    @if (preview(); as cert) {
      <ls-certificate-modal [certificate]="cert" (close)="preview.set(null)" />
    }
  `,
})
export class AdminCertificatesComponent implements OnInit {
  readonly store = inject(LearnSphereStoreService);
  private readonly auth = inject(AuthService);
  private readonly certificateApi = inject(CertificateApiService);
  private readonly toast = inject(ToastService);
  readonly preview = signal<Certificate | null>(null);
  private readonly liveCerts = signal<Certificate[]>([]);

  readonly certificates = computed(() =>
    this.auth.isMockMode() ? this.store.certificates() : this.liveCerts()
  );

  ngOnInit(): void {
    if (!this.auth.isMockMode()) {
      this.reloadLive();
    }
  }

  private reloadLive(): void {
    this.certificateApi.listAllCertificates(0, 100).subscribe({
      next: (res) => this.liveCerts.set(extractPageContent(res).map((c) => mapCertificateDto(c))),
      error: (err: unknown) => this.toast.error('Failed to load certificates', parseProblemDetail(err).detail),
    });
  }

  toggle(id: string): void {
    if (!this.auth.isMockMode()) {
      const target = this.liveCerts().find((c) => c.id === id);
      if (!target) return;
      const next = target.status === 'VALID' ? 'REVOKED' : 'VALID';
      this.certificateApi.updateStatus(id, next, next === 'REVOKED' ? 'Revoked by administrator' : 'Restored by administrator').subscribe({
        next: () => {
          this.toast.info(`Certificate marked ${next}`);
          this.reloadLive();
        },
        error: (err: unknown) => this.toast.error('Status update failed', parseProblemDetail(err).detail),
      });
      return;
    }
    this.store.toggleCertificateStatus(id);
    this.toast.info('Certificate status updated');
  }
}
