import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import {
  extractPageContent,
  mapCategoryDto,
  mapCourseDto,
  parseProblemDetail,
} from '../../core/mappers/api.mappers';
import { Category, Course, CourseLevel } from '../../core/models/lms.models';
import { CourseApiService } from '../../core/services/api/course-api.service';
import { AuthService } from '../../core/services/auth.service';
import { LearnSphereStoreService } from '../../core/services/learnsphere-store.service';
import { CourseCardComponent } from '../../shared/components/course-card.component';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { IconComponent } from '../../shared/components/icon.component';

@Component({
  selector: 'ls-course-catalogue-page',
  standalone: true,
  imports: [FormsModule, CourseCardComponent, EmptyStateComponent, IconComponent],
  template: `
    <section class="ls-cat-banner">
      <div class="ls-container">
        <span class="ls-eyebrow">Course Catalogue</span>
        <h1>Explore Expert-Led Courses</h1>
        <p>Filter by domain, skill level, duration, rating, and pricing to find the right path for your goals.</p>
      </div>
    </section>

    <section class="ls-section" style="padding-top: 32px;">
      <div class="ls-container">
        <div class="ls-card ls-filter-panel ls-mb-6">
          <div class="ls-filter-top">
            <div class="ls-input-wrap ls-filter-search">
              <span class="ls-input-icon"><ls-icon name="search" [size]="17" /></span>
              <input
                type="text"
                class="ls-input"
                [ngModel]="search()"
                (ngModelChange)="search.set($event)"
                placeholder="Search courses, skills, or instructors..."
              />
            </div>

            <select class="ls-select ls-filter-sel" [ngModel]="selectedCategory()" (ngModelChange)="onFilterChange(() => selectedCategory.set($event))">
              <option value="">All Categories</option>
              @for (cat of categories(); track cat.id) {
                <option [value]="cat.id">{{ cat.name }}</option>
              }
            </select>

            <select class="ls-select ls-filter-sel" [ngModel]="selectedLevel()" (ngModelChange)="onFilterChange(() => selectedLevel.set($event))">
              <option value="">All Levels</option>
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
            </select>

            <select class="ls-select ls-filter-sel" [ngModel]="selectedPrice()" (ngModelChange)="onFilterChange(() => selectedPrice.set($event))">
              <option value="all">All Prices</option>
              <option value="free">Free Only</option>
              <option value="paid">Paid Courses</option>
            </select>

            <select class="ls-select ls-filter-sel" [ngModel]="minRating()" (ngModelChange)="onFilterChange(() => minRating.set($event))">
              <option value="0">Any Rating</option>
              <option value="4.5">4.5+ Stars</option>
              <option value="4.8">4.8+ Stars</option>
            </select>

            <select class="ls-select ls-filter-sel" [ngModel]="sortBy()" (ngModelChange)="onFilterChange(() => sortBy.set($event))">
              <option value="popular">Sort: Most Popular</option>
              <option value="rating">Sort: Highest Rated</option>
              <option value="newest">Sort: Newest</option>
              <option value="duration">Sort: Shortest Duration</option>
            </select>
          </div>

          <div class="ls-filter-bottom">
            <div class="ls-flex ls-items-center ls-gap-3 ls-flex-wrap">
              <span class="ls-text-sm ls-text-muted">
                Showing <strong class="ls-text-primary">{{ totalCount() }}</strong> courses
              </span>
              <div class="ls-flex ls-gap-2 ls-flex-wrap">
                @for (dur of durations; track dur.value) {
                  <button
                    type="button"
                    class="ls-chip"
                    [class.active]="selectedDuration() === dur.value"
                    (click)="onFilterChange(() => selectedDuration.set(dur.value))"
                  >
                    {{ dur.label }}
                  </button>
                }
              </div>
            </div>

            <div class="ls-flex ls-items-center ls-gap-2">
              @if (!auth.isMockMode()) {
                <button type="button" class="ls-btn ls-btn-primary ls-btn-sm" (click)="reloadLive(0)">Apply</button>
              }
              @if (hasFilters()) {
                <button type="button" class="ls-btn ls-btn-ghost ls-btn-sm" (click)="clearFilters()">
                  <ls-icon name="x" [size]="14" />
                  Reset Filters
                </button>
              }
            </div>
          </div>
        </div>

        @if (errorMsg()) {
          <div class="ls-alert ls-alert-danger ls-mb-4">
            <ls-icon name="alert-circle" [size]="17" />
            <span>{{ errorMsg() }}</span>
          </div>
        }

        @if (loading()) {
          <div class="ls-card ls-card-pad-lg ls-text-center ls-text-muted">Loading courses...</div>
        } @else if (filteredCourses().length > 0) {
          <div class="ls-grid ls-grid-3">
            @for (course of filteredCourses(); track course.id) {
              <ls-course-card [course]="course" />
            }
          </div>
          @if (!auth.isMockMode() && totalPages() > 1) {
            <div class="ls-flex ls-justify-center ls-items-center ls-gap-3 ls-mt-6">
              <button type="button" class="ls-btn ls-btn-secondary ls-btn-sm" [disabled]="page() <= 0" (click)="reloadLive(page() - 1)">Previous</button>
              <span class="ls-text-sm ls-text-muted">Page {{ page() + 1 }} of {{ totalPages() }}</span>
              <button type="button" class="ls-btn ls-btn-secondary ls-btn-sm" [disabled]="page() + 1 >= totalPages()" (click)="reloadLive(page() + 1)">Next</button>
            </div>
          }
        } @else {
          <div class="ls-card">
            <ls-empty-state
              icon="search"
              title="No matching courses found"
              description="Try loosening your search terms, level, or duration filters to browse more programs."
              actionLabel="Reset All Filters"
              (action)="clearFilters()"
            />
          </div>
        }
      </div>
    </section>
  `,
  styles: [
    `
      .ls-cat-banner {
        background: linear-gradient(120deg, #0f172a 0%, #1e1b4b 65%, #312e81 100%);
        color: #ffffff;
        padding: 46px 0;
      }
      .ls-cat-banner h1 { color: #ffffff; font-size: clamp(1.75rem, 3vw, 2.4rem); margin-top: 10px; }
      .ls-cat-banner p { margin-top: 8px; color: #c7d2fe; max-width: 600px; }
      .ls-filter-panel { padding: 18px 20px; }
      .ls-filter-top {
        display: grid;
        grid-template-columns: 1.5fr repeat(5, 1fr);
        gap: 10px;
      }
      .ls-filter-bottom {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
        margin-top: 14px;
        padding-top: 14px;
        border-top: 1px solid var(--ls-border);
      }
      .ls-chip {
        padding: 5px 11px;
        border-radius: 999px;
        border: 1px solid var(--ls-border);
        background: var(--ls-surface-muted);
        color: var(--ls-text-secondary);
        font-size: 0.78rem;
        font-weight: 600;
        cursor: pointer;
        transition: all 140ms ease;
      }
      .ls-chip:hover { border-color: var(--ls-border-strong); }
      .ls-chip.active {
        background: var(--ls-indigo-900);
        border-color: var(--ls-indigo-900);
        color: #ffffff;
      }
      @media (max-width: 1100px) {
        .ls-filter-top { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .ls-filter-search { grid-column: 1 / -1; }
      }
      @media (max-width: 560px) {
        .ls-filter-top { grid-template-columns: 1fr; }
      }
    `,
  ],
})
export class CourseCataloguePageComponent implements OnInit {
  readonly store = inject(LearnSphereStoreService);
  readonly auth = inject(AuthService);
  private readonly courseApi = inject(CourseApiService);
  private readonly route = inject(ActivatedRoute);

  readonly search = signal('');
  readonly selectedCategory = signal('');
  readonly selectedLevel = signal<CourseLevel | ''>('');
  readonly selectedPrice = signal<'all' | 'free' | 'paid'>('all');
  readonly minRating = signal('0');
  readonly selectedDuration = signal<'all' | 'short' | 'medium' | 'long'>('all');
  readonly sortBy = signal<'popular' | 'rating' | 'newest' | 'duration'>('popular');

  readonly loading = signal(false);
  readonly errorMsg = signal('');
  readonly page = signal(0);
  readonly totalPages = signal(0);
  private readonly liveTotalElements = signal(0);
  private readonly liveCourses = signal<Course[]>([]);
  private readonly liveCategories = signal<Category[]>([]);

  readonly categories = computed(() =>
    this.auth.isMockMode() ? this.store.categories() : this.liveCategories()
  );

  readonly durations: { label: string; value: 'all' | 'short' | 'medium' | 'long' }[] = [
    { label: 'Any Duration', value: 'all' },
    { label: 'Under 15h', value: 'short' },
    { label: '15–22h', value: 'medium' },
    { label: '22h+', value: 'long' },
  ];

  readonly hasFilters = computed(
    () =>
      !!this.search().trim() ||
      !!this.selectedCategory() ||
      !!this.selectedLevel() ||
      this.selectedPrice() !== 'all' ||
      this.minRating() !== '0' ||
      this.selectedDuration() !== 'all'
  );

  readonly filteredCourses = computed(() => {
    if (!this.auth.isMockMode()) {
      return this.liveCourses();
    }
    const q = this.search().trim().toLowerCase();
    const cat = this.selectedCategory();
    const lvl = this.selectedLevel();
    const price = this.selectedPrice();
    const minR = Number(this.minRating()) || 0;
    const dur = this.selectedDuration();
    const sort = this.sortBy();

    const list = this.store.publishedCourses().filter((c) => {
      if (q) {
        const hay = `${c.title} ${c.subtitle} ${c.instructorName} ${c.categoryName} ${c.skills.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (cat && c.categoryId !== cat) return false;
      if (lvl && c.level !== lvl) return false;
      if (price === 'free' && c.price !== 0) return false;
      if (price === 'paid' && c.price === 0) return false;
      if (minR > 0 && c.rating < minR) return false;
      if (dur === 'short' && c.durationHours >= 15) return false;
      if (dur === 'medium' && (c.durationHours < 15 || c.durationHours > 22)) return false;
      if (dur === 'long' && c.durationHours <= 22) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      if (sort === 'rating') return b.rating - a.rating;
      if (sort === 'newest') return b.createdAt.localeCompare(a.createdAt);
      if (sort === 'duration') return a.durationHours - b.durationHours;
      return b.enrolledCount - a.enrolledCount;
    });
  });

  readonly totalCount = computed(() =>
    this.auth.isMockMode() ? this.filteredCourses().length : this.liveTotalElements()
  );

  ngOnInit(): void {
    if (!this.auth.isMockMode()) {
      this.courseApi.listCategories().subscribe({
        next: (cats) => this.liveCategories.set(cats.map((c) => mapCategoryDto(c))),
        error: () => undefined,
      });
    }
    this.route.queryParams.subscribe((params) => {
      if (params['q']) this.search.set(params['q']);
      if (params['category']) this.selectedCategory.set(params['category']);
      if (!this.auth.isMockMode()) {
        this.reloadLive(0);
      }
    });
  }

  onFilterChange(apply: () => void): void {
    apply();
    if (!this.auth.isMockMode()) {
      this.reloadLive(0);
    }
  }

  reloadLive(targetPage: number): void {
    if (this.auth.isMockMode()) return;
    this.loading.set(true);
    this.errorMsg.set('');
    const sortMap: Record<string, string> = {
      popular: 'enrolledCount,desc',
      rating: 'rating,desc',
      newest: 'createdAt,desc',
      duration: 'durationHours,asc',
    };
    this.courseApi
      .listPublicCourses({
        q: this.search(),
        categoryId: this.selectedCategory(),
        level: this.selectedLevel(),
        priceType: this.selectedPrice(),
        minRating: Number(this.minRating()) || undefined,
        duration: this.selectedDuration(),
        page: targetPage,
        size: 12,
        sort: sortMap[this.sortBy()],
      })
      .subscribe({
        next: (res) => {
          this.liveCourses.set(extractPageContent(res).map((c) => mapCourseDto(c)));
          this.page.set(res.number ?? targetPage);
          this.totalPages.set(res.totalPages ?? 1);
          this.liveTotalElements.set(res.totalElements ?? 0);
          this.loading.set(false);
        },
        error: (err: unknown) => {
          this.errorMsg.set(parseProblemDetail(err).detail);
          this.loading.set(false);
        },
      });
  }

  clearFilters(): void {
    this.search.set('');
    this.selectedCategory.set('');
    this.selectedLevel.set('');
    this.selectedPrice.set('all');
    this.minRating.set('0');
    this.selectedDuration.set('all');
    this.sortBy.set('popular');
    if (!this.auth.isMockMode()) {
      this.reloadLive(0);
    }
  }
}
