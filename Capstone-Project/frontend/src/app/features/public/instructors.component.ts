import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { isCapabilityAvailable } from '../../core/config/api.config';
import { AuthService } from '../../core/services/auth.service';
import { LearnSphereStoreService } from '../../core/services/learnsphere-store.service';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { IconComponent } from '../../shared/components/icon.component';

@Component({
  selector: 'ls-instructors-page',
  standalone: true,
  imports: [RouterLink, FormsModule, IconComponent, EmptyStateComponent],
  template: `
    <section class="ls-ins-banner">
      <div class="ls-container">
        <span class="ls-eyebrow">Expert Faculty</span>
        <h1>Meet LearnSphere Instructors</h1>
        <p>Learn directly from staff engineers, architects, researchers, and product leaders.</p>
      </div>
    </section>

    <section class="ls-section" style="padding-top: 32px;">
      <div class="ls-container">
        @if (!available) {
          <div class="ls-card">
            <ls-empty-state
              icon="users"
              title="Public instructor directory is not enabled"
              description="The live backend does not currently expose a public instructor directory endpoint. Browse published courses to see instructor names and details."
              actionLabel="Browse Courses"
              (action)="goCatalogue()"
            />
          </div>
        } @else {
        <div class="ls-card ls-card-pad ls-mb-6">
          <div class="ls-input-wrap" style="max-width:420px">
            <span class="ls-input-icon"><ls-icon name="search" [size]="17" /></span>
            <input
              type="text"
              class="ls-input"
              [ngModel]="query()"
              (ngModelChange)="query.set($event)"
              placeholder="Search instructors by name or specialty..."
            />
          </div>
        </div>

        <div class="ls-grid ls-grid-2">
          @for (ins of filtered(); track ins.id) {
            <article class="ls-card ls-card-pad-lg ls-card-hover ls-ins-dir-card">
              <div class="ls-flex ls-gap-4" style="align-items:flex-start">
                <div class="ls-avatar ls-avatar-xl" [style.background]="ins.avatarColor">
                  {{ ins.avatarInitials }}
                </div>
                <div style="flex:1; min-width:0">
                  <div class="ls-flex ls-items-center ls-gap-2 ls-flex-wrap">
                    <h2 style="font-size:1.18rem">{{ ins.name }}</h2>
                    @if (ins.verified) {
                      <span class="ls-badge ls-badge-success"><ls-icon name="shield-check" [size]="12" /> Verified</span>
                    }
                  </div>
                  <p class="ls-text-sm ls-text-muted ls-mt-1">{{ ins.headline }}</p>
                  <div class="ls-flex ls-gap-4 ls-mt-3 ls-text-sm ls-font-semibold ls-flex-wrap">
                    <span style="color:#d97706">★ {{ ins.rating?.toFixed(1) }}</span>
                    <span class="ls-text-muted">{{ (ins.totalStudents ?? 0).toLocaleString() }} learners</span>
                    <span class="ls-text-muted">{{ courseCount(ins.id) }} courses</span>
                  </div>
                </div>
              </div>
              <p class="ls-text-sm ls-mt-4" style="color:var(--ls-text-secondary); line-height:1.6">{{ ins.bio }}</p>
              <div class="ls-flex ls-items-center ls-justify-between ls-gap-3 ls-mt-4 ls-flex-wrap" style="padding-top:14px; border-top:1px solid var(--ls-border)">
                <div class="ls-flex ls-gap-2 ls-flex-wrap">
                  @for (s of (ins.specializations ?? []).slice(0, 3); track s) {
                    <span class="ls-badge ls-badge-neutral">{{ s }}</span>
                  }
                </div>
                <a [routerLink]="['/instructors', ins.id]" class="ls-btn ls-btn-soft ls-btn-sm">
                  View Profile <ls-icon name="arrow-right" [size]="14" />
                </a>
              </div>
            </article>
          }
        </div>
        }
      </div>
    </section>
  `,
  styles: [
    `
      .ls-ins-banner {
        background: linear-gradient(120deg, #0f172a 0%, #1e1b4b 65%, #312e81 100%);
        color: #ffffff;
        padding: 46px 0;
      }
      .ls-ins-banner h1 { color: #ffffff; margin-top: 10px; font-size: clamp(1.75rem, 3vw, 2.3rem); }
      .ls-ins-banner p { margin-top: 8px; color: #c7d2fe; max-width: 560px; }
      .ls-ins-dir-card { display: flex; flex-direction: column; }
    `,
  ],
})
export class InstructorsPageComponent {
  private readonly store = inject(LearnSphereStoreService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly available = isCapabilityAvailable('publicInstructorDirectory', this.auth.isMockMode());
  readonly query = signal('');

  readonly filtered = computed(() => {
    if (!this.available) return [];
    const q = this.query().trim().toLowerCase();
    return this.store.instructors().filter((i) => {
      if (!q) return true;
      const hay = `${i.name} ${i.headline} ${(i.specializations ?? []).join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  });

  courseCount(instructorId: string): number {
    return this.store.publishedCourses().filter((c) => c.instructorId === instructorId).length;
  }

  goCatalogue(): void {
    this.router.navigateByUrl('/courses');
  }
}
