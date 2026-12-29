import { Component, input, output } from '@angular/core';
import { Certificate } from '../../core/models/lms.models';
import { BrandLogoComponent } from './brand-logo.component';
import { IconComponent } from './icon.component';

@Component({
  selector: 'ls-certificate-modal',
  standalone: true,
  imports: [BrandLogoComponent, IconComponent],
  template: `
    <div class="ls-modal-backdrop" (click)="close.emit()">
      <div class="ls-modal ls-modal-lg" (click)="$event.stopPropagation()">
        <div class="ls-modal-header">
          <div>
            <h3 class="ls-card-title">Certificate of Completion</h3>
            <p class="ls-card-subtitle">Verification ID: {{ certificate().certificateCode }}</p>
          </div>
          <button type="button" class="ls-btn-icon" (click)="close.emit()" aria-label="Close">
            <ls-icon name="x" [size]="20" />
          </button>
        </div>

        <div class="ls-modal-body">
          <div class="ls-cert-canvas ls-printable-cert">
            <div class="ls-cert-inner">
              <div class="ls-cert-top">
                <ls-brand-logo [showTagline]="true" />
                <span class="ls-badge" [class]="certificate().status === 'VALID' ? 'ls-badge-success' : 'ls-badge-danger'">
                  <ls-icon [name]="certificate().status === 'VALID' ? 'shield-check' : 'x-circle'" [size]="13" />
                  {{ certificate().status === 'VALID' ? 'Verified Credential' : 'Revoked' }}
                </span>
              </div>

              <div class="ls-cert-center">
                <div class="ls-cert-label">CERTIFICATE OF COMPLETION</div>
                <p class="ls-cert-present">This certifies that</p>
                <h2 class="ls-cert-recipient">{{ certificate().studentName }}</h2>
                <p class="ls-cert-present">has successfully completed all coursework and assessments for</p>
                <h3 class="ls-cert-course">{{ certificate().courseTitle }}</h3>
                <div class="ls-cert-grade">Final Standing: <strong>{{ certificate().finalGrade }}</strong></div>
              </div>

              <div class="ls-cert-bottom">
                <div class="ls-cert-sig">
                  <div class="ls-sig-line">{{ certificate().instructorName }}</div>
                  <div class="ls-sig-role">Lead Instructor</div>
                </div>
                <div class="ls-cert-seal">
                  <ls-icon name="award" [size]="30" />
                </div>
                <div class="ls-cert-sig">
                  <div class="ls-sig-line">{{ certificate().issuedAt }}</div>
                  <div class="ls-sig-role">Date Issued · {{ certificate().certificateCode }}</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="ls-modal-footer">
          <button type="button" class="ls-btn ls-btn-secondary" (click)="close.emit()">Close</button>
          <button type="button" class="ls-btn ls-btn-primary" (click)="printCert()">
            <ls-icon name="download" [size]="16" />
            Print / Save as PDF
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .ls-cert-canvas {
        background: linear-gradient(135deg, #f8fafc 0%, #eef2ff 50%, #f5f3ff 100%);
        border: 2px solid #1e1b4b;
        border-radius: 14px;
        padding: 14px;
      }
      .ls-cert-inner {
        background: #ffffff;
        border: 1px solid #c7d2fe;
        border-radius: 10px;
        padding: 36px 40px;
        display: flex;
        flex-direction: column;
        gap: 28px;
      }
      .ls-cert-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
      }
      .ls-cert-center {
        text-align: center;
        padding: 12px 0;
      }
      .ls-cert-label {
        font-family: var(--ls-font-display);
        font-size: 0.78rem;
        font-weight: 800;
        letter-spacing: 0.18em;
        color: #4338ca;
        margin-bottom: 16px;
      }
      .ls-cert-present {
        font-size: 0.94rem;
        color: #64748b;
      }
      .ls-cert-recipient {
        font-size: 2.15rem;
        font-weight: 800;
        color: #0f172a;
        margin: 8px 0 12px;
        letter-spacing: -0.02em;
      }
      .ls-cert-course {
        font-size: 1.32rem;
        font-weight: 700;
        color: #1e1b4b;
        margin: 10px 0 14px;
      }
      .ls-cert-grade {
        display: inline-block;
        padding: 6px 16px;
        border-radius: 999px;
        background: #eef2ff;
        color: #3730a3;
        font-size: 0.86rem;
      }
      .ls-cert-bottom {
        display: grid;
        grid-template-columns: 1fr auto 1fr;
        align-items: end;
        gap: 18px;
        padding-top: 12px;
      }
      .ls-cert-sig {
        text-align: center;
      }
      .ls-sig-line {
        font-family: var(--ls-font-display);
        font-weight: 700;
        color: #0f172a;
        border-bottom: 1.5px solid #cbd5e1;
        padding-bottom: 6px;
        margin-bottom: 6px;
      }
      .ls-sig-role {
        font-size: 0.76rem;
        color: #64748b;
      }
      .ls-cert-seal {
        width: 62px;
        height: 62px;
        border-radius: 50%;
        background: linear-gradient(135deg, #1e1b4b, #4338ca);
        color: #fde68a;
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 6px 18px rgba(30, 27, 75, 0.25);
      }
      @media (max-width: 600px) {
        .ls-cert-inner { padding: 24px 18px; }
        .ls-cert-recipient { font-size: 1.55rem; }
        .ls-cert-bottom { grid-template-columns: 1fr; justify-items: center; }
        .ls-cert-sig { width: 100%; }
      }
    `,
  ],
})
export class CertificateModalComponent {
  readonly certificate = input.required<Certificate>();
  readonly close = output<void>();

  printCert(): void {
    window.print();
  }
}
