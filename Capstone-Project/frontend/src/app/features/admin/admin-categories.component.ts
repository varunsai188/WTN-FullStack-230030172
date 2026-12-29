import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { mapCategoryDto, parseProblemDetail } from '../../core/mappers/api.mappers';
import { Category } from '../../core/models/lms.models';
import { CourseApiService } from '../../core/services/api/course-api.service';
import { AuthService } from '../../core/services/auth.service';
import { LearnSphereStoreService } from '../../core/services/learnsphere-store.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon.component';

@Component({
  selector: 'ls-admin-categories',
  standalone: true,
  imports: [ReactiveFormsModule, IconComponent],
  template: `
    <div class="ls-page-header">
      <div>
        <h1 class="ls-page-title">Category Management</h1>
        <p class="ls-page-subtitle">Organize learning domains powering discovery and catalogue filters.</p>
      </div>
    </div>

    <div class="ls-grid ls-grid-1-2">
      <div class="ls-card ls-card-pad" style="align-self:start">
        <h2 style="font-size:1.05rem">Add Category</h2>
        <form [formGroup]="form" (ngSubmit)="add()" class="ls-flex-col ls-gap-3 ls-mt-4">
          <div class="ls-form-group">
            <label class="ls-label">Name</label>
            <input type="text" class="ls-input" formControlName="name" placeholder="e.g. Mobile Development" />
          </div>
          <div class="ls-form-group">
            <label class="ls-label">Description</label>
            <textarea class="ls-textarea" rows="3" formControlName="description"></textarea>
          </div>
          <div class="ls-form-group">
            <label class="ls-label">Accent Color</label>
            <input type="color" class="ls-input" style="height:42px; padding:4px" formControlName="accentColor" />
          </div>
          <button type="submit" class="ls-btn ls-btn-primary ls-btn-sm" [disabled]="form.invalid">
            <ls-icon name="plus" [size]="15" /> Create Category
          </button>
        </form>
      </div>

      <div class="ls-grid ls-grid-2">
        @for (cat of categories(); track cat.id) {
          <div class="ls-card ls-card-pad">
            <div class="ls-flex ls-items-center ls-justify-between ls-gap-2">
              <span class="ls-cat-chip" [style.background]="cat.accentColor + '18'" [style.color]="cat.accentColor">
                <ls-icon [name]="cat.icon" [size]="18" />
              </span>
              <button type="button" class="ls-btn-icon" (click)="remove(cat.id)" aria-label="Delete category">
                <ls-icon name="trash" [size]="15" />
              </button>
            </div>
            <h3 class="ls-mt-3" style="font-size:1.02rem">{{ cat.name }}</h3>
            <p class="ls-text-xs ls-text-muted ls-mt-1">{{ cat.description }}</p>
            <div class="ls-mt-3">
              <span class="ls-badge ls-badge-neutral">{{ getCount(cat.id) }} courses</span>
            </div>
          </div>
        }
      </div>
    </div>
  `,
  styles: [
    `
      .ls-cat-chip { width: 38px; height: 38px; border-radius: 10px; display: inline-flex; align-items: center; justify-content: center; }
    `,
  ],
})
export class AdminCategoriesComponent implements OnInit {
  readonly store = inject(LearnSphereStoreService);
  private readonly auth = inject(AuthService);
  private readonly courseApi = inject(CourseApiService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);

  private readonly liveCategories = signal<Category[]>([]);
  private readonly liveCounts = signal<Record<string, number>>({});

  readonly categories = computed(() =>
    this.auth.isMockMode() ? this.store.categories() : this.liveCategories()
  );

  readonly form = this.fb.nonNullable.group({
    name: ['', Validators.required],
    description: ['', Validators.required],
    accentColor: ['#3730a3'],
  });

  ngOnInit(): void {
    if (!this.auth.isMockMode()) {
      this.reloadLive();
    }
  }

  private reloadLive(): void {
    this.courseApi.listCategories().subscribe({
      next: (cats) => {
        this.liveCategories.set(cats.map((c) => mapCategoryDto(c)));
        const counts: Record<string, number> = {};
        for (const c of cats) counts[c.id] = c.courseCount ?? 0;
        this.liveCounts.set(counts);
      },
      error: (err: unknown) => this.toast.error('Failed to load categories', parseProblemDetail(err).detail),
    });
  }

  getCount(id: string): number {
    return this.auth.isMockMode() ? this.store.getCourseCountByCategory(id) : (this.liveCounts()[id] ?? 0);
  }

  add(): void {
    if (this.form.invalid) return;
    const v = this.form.getRawValue();
    if (!this.auth.isMockMode()) {
      this.courseApi.createCategory({ name: v.name.trim(), description: v.description.trim(), icon: 'layers', accentColor: v.accentColor }).subscribe({
        next: () => {
          this.form.reset({ name: '', description: '', accentColor: '#3730a3' });
          this.toast.success('Category added');
          this.reloadLive();
        },
        error: (err: unknown) => this.toast.error('Create failed', parseProblemDetail(err).detail),
      });
      return;
    }
    this.store.addCategory({ ...v, icon: 'layers' });
    this.form.reset({ name: '', description: '', accentColor: '#3730a3' });
    this.toast.success('Category added');
  }

  remove(id: string): void {
    if (!this.auth.isMockMode()) {
      this.courseApi.deleteCategory(id).subscribe({
        next: () => {
          this.toast.info('Category deleted');
          this.reloadLive();
        },
        error: (err: unknown) => this.toast.error('Delete failed', parseProblemDetail(err).detail),
      });
      return;
    }
    this.store.deleteCategory(id);
  }
}
