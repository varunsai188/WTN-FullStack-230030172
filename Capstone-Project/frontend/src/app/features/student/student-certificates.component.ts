import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import {
  extractPageContent,
  mapCertificateDto,
  mapEnrollmentDto,
  parseProblemDetail,
} from '../../core/mappers/api.mappers';
import { Certificate, Enrolment } from '../../core/models/lms.models';
import { CertificateApiService } from '../../core/services/api/certificate-api.service';
import { EnrollmentApiService } from '../../core/services/api/enrollment-api.service';
import { AuthService } from '../../core/services/auth.service';
import { LearnSphereStoreService } from '../../core/services/learnsphere-store.service';
import { ToastService } from '../../core/services/toast.service';
import { CertificateModalComponent } from '../../shared/components/certificate-modal.component';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { IconComponent } from '../../shared/components/icon.component';

@Component({
  selector: 'ls-student-certificates',
  standalone: true,
  imports: [RouterLink, CertificateModalComponent, EmptyStateComponent, IconComponent],
  template: `
    <div class="ls-page-header">
      <div>
        <h1 class="ls-page-title">Certificates</h1>
        <p class="ls-page-subtitle">View, verify, and download your earned LearnSphere credentials.</p>
      </div>
    </div>

    @if (earned().length) {
      <div class="ls-grid ls-grid-2 ls-mb-6">
        @for (cert of earned(); track cert.id) {
          <div class="ls-card ls-cert-card">
            <div class="ls-cert-band">
              <ls-icon name="award" [size]="28" />
              <div>
                <div class="ls-text-xs" style="color:#c7d2fe; letter-spacing:0.06em; text-transform:uppercase; font-weight:700">Verified Credential</div>
                <h3 style="color:#ffffff; font-size:1.1rem">{{ cert.courseTitle }}</h3>
              </div>
            </div>
            <div class="ls-card-pad ls-flex-col ls-gap-3">
              <div class="ls-flex ls-justify-between ls-text-sm">
                <span class="ls-text-muted">Certificate ID</span>
                <strong class="ls-text-primary">{{ cert.certificateCode }}</strong>
              </div>
              <div class="ls-flex ls-justify-between ls-text-sm">
                <span class="ls-text-muted">Issued Date</span>
                <span>{{ cert.issuedAt }}</span>
              </div>
              <div class="ls-flex ls-justify-between ls-text-sm">
                <span class="ls-text-muted">Standing</span>
                <span class="ls-badge ls-badge-success">{{ cert.finalGrade }}</span>
              </div>
              <div class="ls-flex ls-gap-2 ls-mt-2">
                <button type="button" class="ls-btn ls-btn-primary ls-btn-sm" style="flex:1" (click)="activeCert.set(cert)">
                  <ls-icon name="eye" [size]="15" /> Preview &amp; Download
                </button>
              </div>
            </div>
          </div>
        }
      </div>
    } @else {
      <div class="ls-card ls-mb-6">
        <ls-empty-state
          icon="award"
          title="No certificates earned yet"
          description="Complete 100% of lessons in any enrolled course to unlock your verified certificate."
        />
      </div>
    }

    <div class="ls-card">
      <div class="ls-card-header">
        <div>
          <h2 class="ls-card-title">In Progress — Next Credentials</h2>
          <p class="ls-card-subtitle">Finish these courses to automatically issue certificates</p>
        </div>
      </div>
      <div class="ls-card-pad ls-flex-col ls-gap-4">
        @for (item of inProgress(); track item.id) {
          <div class="ls-flex ls-items-center ls-justify-between ls-gap-4 ls-flex-wrap">
            <div style="flex:1; min-width:220px">
              <div class="ls-font-semibold ls-text-primary">{{ item.title }}</div>
              <div class="ls-flex ls-items-center ls-gap-3 ls-mt-2">
                <div class="ls-progress ls-progress-sm" style="flex:1"><div class="ls-progress-fill" [style.width.%]="item.pct"></div></div>
                <span class="ls-text-xs ls-font-bold">{{ item.pct }}%</span>
              </div>
            </div>
            <a [routerLink]="['/student/learn', item.courseId]" class="ls-btn ls-btn-soft ls-btn-sm">Continue</a>
            @if (!auth.isMockMode() && item.pct >= 100) {
              <button type="button" class="ls-btn ls-btn-primary ls-btn-sm" (click)="requestIssue(item.courseId)">Check &amp; Issue</button>
            }
          </div>
        } @empty {
          <p class="ls-text-sm ls-text-muted">All enrolled courses are complete!</p>
        }
      </div>
    </div>

    @if (activeCert(); as cert) {
      <ls-certificate-modal [certificate]="cert" (close)="activeCert.set(null)" />
    }
  `,
  styles: [
    `
      .ls-cert-card { overflow: hidden; }
      .ls-cert-band {
        padding: 20px 22px; display: flex; align-items: center; gap: 14px; color: #fde68a;
        background: linear-gradient(125deg, #0f172a 0%, #1e1b4b 65%, #3730a3 100%);
      }
    `,
  ],
})
export class StudentCertificatesComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly store = inject(LearnSphereStoreService);
  private readonly certificateApi = inject(CertificateApiService);
  private readonly enrollmentApi = inject(EnrollmentApiService);
  private readonly toast = inject(ToastService);

  readonly activeCert = signal<Certificate | null>(null);
  private readonly liveCerts = signal<Certificate[]>([]);
  private readonly liveEnrolments = signal<{ id: string; courseId: string; title: string; pct: number }[]>([]);

  readonly earned = computed(() => {
    if (!this.auth.isMockMode()) return this.liveCerts();
    const u = this.auth.currentUser();
    return u ? this.store.certificates().filter((c) => c.studentId === u.id) : [];
  });

  readonly inProgress = computed(() => {
    if (!this.auth.isMockMode()) return this.liveEnrolments();
    const u = this.auth.currentUser();
    if (!u) return [];
    return this.store
      .getStudentEnrolments(u.id)
      .filter((e) => e.progressPercent < 100)
      .map((e) => ({
        id: e.id,
        courseId: e.courseId,
        title: this.store.getCourseById(e.courseId)?.title ?? 'Course',
        pct: e.progressPercent,
      }));
  });

  ngOnInit(): void {
    if (!this.auth.isMockMode()) {
      this.reloadLive();
    }
  }

  private reloadLive(): void {
    forkJoin({
      certs: this.certificateApi.listMyCertificates(),
      enrolments: this.enrollmentApi.listMyEnrollments(0, 100).pipe(catchError(() => of(null))),
    }).subscribe({
      next: ({ certs, enrolments }) => {
        this.liveCerts.set(certs.map((c) => mapCertificateDto(c)));
        const certCourseIds = new Set(certs.map((c) => c.courseId));
        const list = enrolments ? extractPageContent(enrolments) : [];
        this.liveEnrolments.set(
          list
            .filter((e) => !certCourseIds.has(e.courseId))
            .map((e) => {
              const mapped: Enrolment = mapEnrollmentDto(e);
              return { id: mapped.id, courseId: mapped.courseId, title: e.courseTitle, pct: mapped.progressPercent };
            })
        );
      },
      error: (err: unknown) => this.toast.error('Failed to load certificates', parseProblemDetail(err).detail),
    });
  }

  requestIssue(courseId: string): void {
    const u = this.auth.currentUser();
    this.certificateApi.issueCertificate(courseId, u?.name).subscribe({
      next: () => {
        this.toast.success('Certificate issued!', 'Your credential is now ready.');
        this.reloadLive();
      },
      error: (err: unknown) => this.toast.warning('Not eligible yet', parseProblemDetail(err).detail),
    });
  }
}
