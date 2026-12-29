import { Component, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { parseProblemDetail } from '../../core/mappers/api.mappers';
import { Course } from '../../core/models/lms.models';
import { EnrollmentApiService } from '../../core/services/api/enrollment-api.service';
import { AuthService } from '../../core/services/auth.service';
import { LearnSphereStoreService } from '../../core/services/learnsphere-store.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from './icon.component';

@Component({
  selector: 'ls-course-card',
  standalone: true,
  imports: [RouterLink, IconComponent],
  template: `
    <article class="ls-course-card ls-card ls-card-hover">
      <div class="ls-course-thumb-wrap">
        <a [routerLink]="['/courses', course().id]" class="ls-course-thumb-link">
          <img [src]="course().thumbnail" [alt]="course().title" loading="lazy" />
        </a>
        <div class="ls-course-badges-top">
          <span class="ls-level-pill" [class]="'lvl-' + course().level.toLowerCase()">
            {{ course().level }}
          </span>
          @if (showWishlist()) {
            <button
              type="button"
              class="ls-wish-btn"
              [class.active]="isSaved()"
              (click)="toggleSave($event)"
              [attr.aria-label]="isSaved() ? 'Remove from wishlist' : 'Save course'"
            >
              <ls-icon name="heart" [size]="15" />
            </button>
          }
        </div>
        @if (course().featured && showFeaturedBadge()) {
          <span class="ls-featured-pill">
            <ls-icon name="sparkles" [size]="11" /> Featured
          </span>
        }
      </div>

      <div class="ls-course-body">
        <div class="ls-course-cat">{{ course().categoryName }}</div>
        <a [routerLink]="['/courses', course().id]" class="ls-course-title">
          {{ course().title }}
        </a>
        <p class="ls-course-instructor">by {{ course().instructorName }}</p>

        <div class="ls-course-stats">
          <span class="ls-rating-chip">
            <ls-icon name="star" [size]="13" />
            <strong>{{ course().rating > 0 ? course().rating.toFixed(1) : 'New' }}</strong>
            @if (course().reviewCount > 0) {
              <span class="ls-rev-cnt">({{ course().reviewCount }})</span>
            }
          </span>
          <span class="ls-meta-item">
            <ls-icon name="clock" [size]="13" />
            {{ course().durationHours }}h
          </span>
          <span class="ls-meta-item">
            <ls-icon name="users" [size]="13" />
            {{ course().enrolledCount.toLocaleString() }}
          </span>
        </div>

        @if (progressPercent() !== null) {
          <div class="ls-course-progress">
            <div class="ls-flex ls-justify-between ls-text-xs ls-mb-1">
              <span class="ls-text-muted">Progress</span>
              <span class="ls-font-bold ls-text-primary">{{ progressPercent() }}%</span>
            </div>
            <div class="ls-progress ls-progress-sm">
              <div
                class="ls-progress-fill"
                [class.success]="progressPercent() === 100"
                [style.width.%]="progressPercent()"
              ></div>
            </div>
          </div>
        }

        <div class="ls-course-footer">
          @if (pricingEnabled()) {
            <span class="ls-price" [class.free]="course().price === 0">
              {{ course().price === 0 ? 'Free' : '$' + course().price }}
            </span>
          } @else {
            <span class="ls-price free">Included</span>
          }

          @if (progressPercent() !== null) {
            <a [routerLink]="['/student/learn', course().id]" class="ls-btn ls-btn-primary ls-btn-sm">
              {{ progressPercent() === 100 ? 'Review' : 'Continue' }}
              <ls-icon name="arrow-right" [size]="14" />
            </a>
          } @else {
            <a [routerLink]="['/courses', course().id]" class="ls-btn ls-btn-soft ls-btn-sm">
              View Course
              <ls-icon name="arrow-right" [size]="14" />
            </a>
          }
        </div>
      </div>
    </article>
  `,
  styles: [
    `
      .ls-course-card {
        display: flex;
        flex-direction: column;
        overflow: hidden;
        height: 100%;
      }
      .ls-course-thumb-wrap {
        position: relative;
        aspect-ratio: 16 / 9;
        overflow: hidden;
        background: #0f172a;
      }
      .ls-course-thumb-link {
        display: block;
        width: 100%;
        height: 100%;
      }
      .ls-course-thumb-wrap img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        transition: transform 320ms ease;
      }
      .ls-course-card:hover .ls-course-thumb-wrap img {
        transform: scale(1.04);
      }
      .ls-course-badges-top {
        position: absolute;
        top: 12px;
        left: 12px;
        right: 12px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        pointer-events: none;
      }
      .ls-level-pill {
        padding: 4px 10px;
        border-radius: 999px;
        font-size: 0.72rem;
        font-weight: 700;
        background: rgba(255, 255, 255, 0.94);
        color: #1e1b4b;
        backdrop-filter: blur(6px);
        box-shadow: 0 2px 8px rgba(15, 23, 42, 0.16);
      }
      .lvl-beginner { color: #047857; }
      .lvl-intermediate { color: #1d4ed8; }
      .lvl-advanced { color: #6d28d9; }
      .ls-wish-btn {
        pointer-events: auto;
        width: 32px;
        height: 32px;
        border-radius: 50%;
        border: none;
        background: rgba(255, 255, 255, 0.92);
        color: #64748b;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        box-shadow: 0 2px 8px rgba(15, 23, 42, 0.18);
        transition: all 150ms ease;
      }
      .ls-wish-btn:hover { color: #dc2626; transform: scale(1.06); }
      .ls-wish-btn.active { color: #dc2626; background: #fff1f2; }
      .ls-featured-pill {
        position: absolute;
        bottom: 10px;
        left: 12px;
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 3px 9px;
        border-radius: 6px;
        font-size: 0.7rem;
        font-weight: 700;
        background: rgba(30, 27, 75, 0.88);
        color: #e0e7ff;
        backdrop-filter: blur(4px);
      }
      .ls-course-body {
        padding: 18px;
        display: flex;
        flex-direction: column;
        flex: 1;
        gap: 8px;
      }
      .ls-course-cat {
        font-size: 0.75rem;
        font-weight: 700;
        color: var(--ls-indigo-600);
        text-transform: uppercase;
        letter-spacing: 0.03em;
      }
      .ls-course-title {
        font-family: var(--ls-font-display);
        font-size: 1.02rem;
        font-weight: 700;
        color: var(--ls-text-primary);
        line-height: 1.35;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }
      .ls-course-title:hover { color: var(--ls-indigo-700); }
      .ls-course-instructor {
        font-size: 0.83rem;
        color: var(--ls-text-muted);
      }
      .ls-course-stats {
        display: flex;
        align-items: center;
        gap: 12px;
        flex-wrap: wrap;
        font-size: 0.8rem;
        color: var(--ls-text-muted);
        margin-top: 2px;
      }
      .ls-rating-chip {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        color: #d97706;
      }
      .ls-rating-chip strong { color: var(--ls-text-primary); font-weight: 700; }
      .ls-rev-cnt { color: var(--ls-text-muted); }
      .ls-meta-item {
        display: inline-flex;
        align-items: center;
        gap: 4px;
      }
      .ls-course-progress { margin-top: 6px; }
      .ls-mb-1 { margin-bottom: 4px; }
      .ls-course-footer {
        margin-top: auto;
        padding-top: 12px;
        border-top: 1px solid var(--ls-border);
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }
      .ls-price {
        font-family: var(--ls-font-display);
        font-size: 1.15rem;
        font-weight: 800;
        color: var(--ls-text-primary);
      }
      .ls-price.free {
        color: var(--ls-success);
        font-size: 0.96rem;
      }
    `,
  ],
})
export class CourseCardComponent {
  private readonly store = inject(LearnSphereStoreService);
  private readonly auth = inject(AuthService);
  private readonly enrollmentApi = inject(EnrollmentApiService);
  private readonly toast = inject(ToastService);

  readonly course = input.required<Course>();
  readonly progressPercent = input<number | null>(null);
  readonly showWishlist = input<boolean>(true);
  readonly showFeaturedBadge = input<boolean>(true);
  readonly wishlistedOverride = input<boolean | null>(null);
  private readonly localSaved = signal<boolean | null>(null);

  pricingEnabled(): boolean {
    return this.auth.isMockMode() && this.store.settings().pricingEnabled;
  }

  isSaved(): boolean {
    const local = this.localSaved();
    if (local !== null) return local;
    const override = this.wishlistedOverride();
    if (override !== null) return override;
    if (!this.auth.isMockMode()) return false;
    const user = this.auth.currentUser();
    if (!user) return false;
    return this.store.isInWishlist(user.id, this.course().id);
  }

  toggleSave(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    const user = this.auth.currentUser();
    if (!user) {
      this.toast.info('Sign in to save courses', 'Sign in with a student account to build your wishlist.');
      return;
    }
    if (user.role !== 'STUDENT') {
      this.toast.info('Student feature', 'Only Student accounts can save courses to a personal wishlist.');
      return;
    }
    if (!this.auth.isMockMode()) {
      const next = !this.isSaved();
      if (next) {
        this.enrollmentApi.addToWishlist(this.course().id).subscribe({
          next: () => {
            this.localSaved.set(true);
            this.toast.success('Saved to wishlist', this.course().title);
          },
          error: (err: unknown) => this.toast.error('Wishlist update failed', parseProblemDetail(err).detail),
        });
      } else {
        this.enrollmentApi.removeFromWishlist(this.course().id).subscribe({
          next: () => {
            this.localSaved.set(false);
            this.toast.success('Removed from wishlist', this.course().title);
          },
          error: (err: unknown) => this.toast.error('Wishlist update failed', parseProblemDetail(err).detail),
        });
      }
      return;
    }
    const added = this.store.toggleWishlist(user.id, this.course().id);
    this.toast.success(
      added ? 'Saved to wishlist' : 'Removed from wishlist',
      this.course().title
    );
  }
}
