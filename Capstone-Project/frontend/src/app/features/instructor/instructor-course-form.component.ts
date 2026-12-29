import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { mapCategoryDto, parseProblemDetail } from '../../core/mappers/api.mappers';
import { Category, CourseLevel, CourseStatus } from '../../core/models/lms.models';
import { CourseApiService } from '../../core/services/api/course-api.service';
import { AuthService } from '../../core/services/auth.service';
import { LearnSphereStoreService } from '../../core/services/learnsphere-store.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon.component';

@Component({
  selector: 'ls-instructor-course-form',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, IconComponent],
  template: `
    <div class="ls-page-header">
      <div>
        <a routerLink="/instructor/courses" class="ls-text-xs ls-font-semibold" style="color:var(--ls-indigo-700); display:inline-flex; align-items:center; gap:5px; margin-bottom:6px">
          <ls-icon name="arrow-left" [size]="14" /> Back to My Courses
        </a>
        <h1 class="ls-page-title">{{ isEdit() ? 'Edit Course' : 'Create New Course' }}</h1>
        <p class="ls-page-subtitle">Define course metadata, learning outcomes, skills, pricing, and submit for catalog approval.</p>
      </div>
    </div>

    <form [formGroup]="form" (ngSubmit)="save('DRAFT')" class="ls-grid ls-grid-2-1">
      <div class="ls-flex-col ls-gap-5">
        <div class="ls-card ls-card-pad-lg ls-flex-col ls-gap-4">
          <h2 style="font-size:1.1rem">Course Basics</h2>
          <div class="ls-form-group">
            <label class="ls-label">Course Title</label>
            <input type="text" class="ls-input" formControlName="title" placeholder="e.g. Modern Spring Cloud & Resilience4J" />
            @if (form.controls.title.touched && form.controls.title.invalid) {
              <span class="ls-field-error">Title is required (min 6 characters).</span>
            }
          </div>
          <div class="ls-form-group">
            <label class="ls-label">Subtitle</label>
            <input type="text" class="ls-input" formControlName="subtitle" placeholder="Concise value proposition shown on course cards" />
          </div>
          <div class="ls-form-group">
            <label class="ls-label">Full Description</label>
            <textarea class="ls-textarea" rows="4" formControlName="description" placeholder="Describe the project scope, audience, and real-world outcomes..."></textarea>
          </div>
          <div class="ls-form-row">
            <div class="ls-form-group">
              <label class="ls-label">Category</label>
              <select class="ls-select" formControlName="categoryId">
                @for (cat of categories(); track cat.id) {
                  <option [value]="cat.id">{{ cat.name }}</option>
                }
              </select>
            </div>
            <div class="ls-form-group">
              <label class="ls-label">Difficulty Level</label>
              <select class="ls-select" formControlName="level">
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>
          </div>
          <div class="ls-form-row">
            <div class="ls-form-group">
              <label class="ls-label">Price (USD — 0 for Free)</label>
              <input type="number" class="ls-input" formControlName="price" min="0" />
            </div>
            <div class="ls-form-group">
              <label class="ls-label">Estimated Duration (Hours)</label>
              <input type="number" class="ls-input" formControlName="durationHours" min="1" />
            </div>
          </div>
        </div>

        <div class="ls-card ls-card-pad-lg ls-flex-col ls-gap-4">
          <h2 style="font-size:1.1rem">Outcomes &amp; Skills</h2>
          <div class="ls-form-group">
            <label class="ls-label">Learning Outcomes <span class="ls-label-hint">(one per line)</span></label>
            <textarea class="ls-textarea" rows="4" formControlName="outcomesText" placeholder="Architect distributed Spring Boot services&#10;Build event pipelines with Apache Kafka"></textarea>
          </div>
          <div class="ls-form-group">
            <label class="ls-label">Skills Covered <span class="ls-label-hint">(comma-separated)</span></label>
            <input type="text" class="ls-input" formControlName="skillsText" placeholder="Java 21, Spring Boot, Kafka, Docker" />
          </div>
          <div class="ls-form-group">
            <label class="ls-label">Prerequisites <span class="ls-label-hint">(one per line)</span></label>
            <textarea class="ls-textarea" rows="2" formControlName="requirementsText" placeholder="Basic Java and REST API experience"></textarea>
          </div>
        </div>
      </div>

      <div class="ls-flex-col ls-gap-5">
        <div class="ls-card ls-card-pad">
          <h3 style="font-size:1rem">Thumbnail Theme</h3>
          <div class="ls-thumb-preview ls-mt-3">
            <img [src]="form.controls.thumbnail.value" alt="Course thumbnail preview" />
          </div>
          <div class="ls-thumb-grid ls-mt-3">
            @for (thumb of thumbnails; track thumb.url) {
              <button
                type="button"
                class="ls-thumb-opt"
                [class.active]="form.controls.thumbnail.value === thumb.url"
                (click)="form.controls.thumbnail.setValue(thumb.url)"
              >
                <img [src]="thumb.url" [alt]="thumb.label" />
                <span>{{ thumb.label }}</span>
              </button>
            }
          </div>
        </div>

        <div class="ls-card ls-card-pad ls-flex-col ls-gap-3">
          <h3 style="font-size:1rem">Publishing Actions</h3>
          <p class="ls-text-xs ls-text-muted">Save as draft to continue building sections, or submit directly to Administrator Course Approval.</p>
          <button type="button" class="ls-btn ls-btn-secondary ls-btn-block" (click)="save('DRAFT')">
            Save as Draft
          </button>
          <button type="button" class="ls-btn ls-btn-primary ls-btn-block" (click)="save('PENDING_APPROVAL')">
            <ls-icon name="upload" [size]="15" />
            Submit for Admin Approval
          </button>
        </div>
      </div>
    </form>
  `,
  styles: [
    `
      .ls-thumb-preview { border-radius: 10px; overflow: hidden; aspect-ratio: 16/9; border: 1px solid var(--ls-border); }
      .ls-thumb-preview img { width: 100%; height: 100%; object-fit: cover; }
      .ls-thumb-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
      .ls-thumb-opt {
        border: 2px solid var(--ls-border); border-radius: 8px; padding: 4px; background: #fff;
        cursor: pointer; text-align: center; font-size: 0.72rem; font-weight: 600; color: var(--ls-text-secondary);
      }
      .ls-thumb-opt img { width: 100%; aspect-ratio: 16/9; object-fit: cover; border-radius: 5px; margin-bottom: 3px; }
      .ls-thumb-opt.active { border-color: var(--ls-indigo-700); background: var(--ls-indigo-50); }
    `,
  ],
})
export class InstructorCourseFormComponent implements OnInit {
  readonly store = inject(LearnSphereStoreService);
  private readonly auth = inject(AuthService);
  private readonly courseApi = inject(CourseApiService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly editId = signal<string | null>(null);
  readonly isEdit = computed(() => !!this.editId());
  private readonly liveCategories = signal<Category[]>([]);

  readonly categories = computed(() =>
    this.auth.isMockMode() ? this.store.categories() : this.liveCategories()
  );

  readonly thumbnails = [
    { label: 'Engineering', url: '/images/course-fullstack.jpg' },
    { label: 'Frontend', url: '/images/course-angular.jpg' },
    { label: 'Data & AI', url: '/images/course-datascience.jpg' },
    { label: 'Cloud', url: '/images/course-cloud.jpg' },
    { label: 'UI/UX', url: '/images/course-uiux.jpg' },
    { label: 'Security', url: '/images/course-security.jpg' },
  ];

  readonly form = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.minLength(6)]],
    subtitle: ['', Validators.required],
    description: ['', [Validators.required, Validators.minLength(20)]],
    categoryId: ['cat-fullstack', Validators.required],
    level: ['Intermediate' as CourseLevel, Validators.required],
    price: [0, [Validators.min(0)]],
    durationHours: [12, [Validators.min(1)]],
    thumbnail: ['/images/course-fullstack.jpg'],
    outcomesText: [''],
    skillsText: [''],
    requirementsText: [''],
  });

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!this.auth.isMockMode()) {
      this.courseApi.listCategories().subscribe({
        next: (cats) => {
          const mapped = cats.map((c) => mapCategoryDto(c));
          this.liveCategories.set(mapped);
          if (!id && mapped.length) {
            this.form.controls.categoryId.setValue(mapped[0].id);
          }
        },
        error: () => undefined,
      });
      if (id) {
        this.editId.set(id);
        this.courseApi.getCourseById(id).subscribe({
          next: (course) => {
            this.form.patchValue({
              title: course.title,
              subtitle: course.subtitle,
              description: course.description,
              categoryId: course.categoryId,
              level: course.level,
              price: Number(course.price ?? 0),
              durationHours: course.durationHours,
              thumbnail: course.thumbnailUrl ?? '/images/course-fullstack.jpg',
              outcomesText: (course.outcomes ?? []).join('\n'),
              skillsText: (course.skills ?? []).join(', '),
              requirementsText: (course.requirements ?? []).join('\n'),
            });
          },
          error: (err: unknown) => this.toast.error('Failed to load course', parseProblemDetail(err).detail),
        });
      }
      return;
    }

    if (id) {
      const course = this.store.getCourseById(id);
      if (course) {
        this.editId.set(id);
        this.form.patchValue({
          title: course.title,
          subtitle: course.subtitle,
          description: course.description,
          categoryId: course.categoryId,
          level: course.level,
          price: course.price,
          durationHours: course.durationHours,
          thumbnail: course.thumbnail,
          outcomesText: course.outcomes.join('\n'),
          skillsText: course.skills.join(', '),
          requirementsText: course.requirements.join('\n'),
        });
      }
    }
  }

  save(status: CourseStatus): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast.error('Please check required fields', 'Title, subtitle, and description are required.');
      return;
    }
    const u = this.auth.currentUser();
    if (!u) return;

    const v = this.form.getRawValue();
    const outcomes = v.outcomesText.split('\n').map((s) => s.trim()).filter(Boolean);
    const skills = v.skillsText.split(',').map((s) => s.trim()).filter(Boolean);
    const requirements = v.requirementsText.split('\n').map((s) => s.trim()).filter(Boolean);
    const existingId = this.editId();

    if (!this.auth.isMockMode()) {
      const req = {
        title: v.title.trim(),
        subtitle: v.subtitle.trim(),
        description: v.description.trim(),
        categoryId: v.categoryId,
        level: v.level,
        price: Number(v.price) || 0,
        durationHours: Number(v.durationHours) || 1,
        thumbnailUrl: v.thumbnail,
        language: 'English',
        instructorName: u.name,
        outcomes,
        skills,
        requirements,
      };
      const op$ = existingId
        ? this.courseApi.updateCourse(existingId, req)
        : this.courseApi.createCourse(req);
      op$.subscribe({
        next: (saved) => {
          if (status === 'PENDING_APPROVAL') {
            this.courseApi.submitForApproval(saved.id).subscribe({
              next: () => {
                this.toast.success('Submitted for review!', 'Queued in Admin Course Approval.');
                this.router.navigateByUrl('/instructor/courses');
              },
              error: (err: unknown) => this.toast.error('Saved but submit failed', parseProblemDetail(err).detail),
            });
          } else {
            this.toast.success(existingId ? 'Course updated' : 'Course created!', 'Saved as draft.');
            this.router.navigateByUrl('/instructor/courses');
          }
        },
        error: (err: unknown) => this.toast.error('Could not save course', parseProblemDetail(err).detail),
      });
      return;
    }

    const cat = this.store.getCategoryById(v.categoryId);
    const payload = {
      title: v.title.trim(),
      subtitle: v.subtitle.trim(),
      description: v.description.trim(),
      categoryId: v.categoryId,
      categoryName: cat?.name ?? 'General',
      level: v.level,
      price: Number(v.price) || 0,
      durationHours: Number(v.durationHours) || 1,
      thumbnail: v.thumbnail,
      language: 'English',
      outcomes,
      skills,
      requirements,
      status,
    };

    if (existingId) {
      this.store.updateCourse(existingId, payload);
      if (status === 'PENDING_APPROVAL') {
        this.store.submitCourseForApproval(u, existingId);
      }
      this.toast.success('Course updated', status === 'PENDING_APPROVAL' ? 'Submitted for administrator review.' : 'Changes saved.');
    } else {
      this.store.createCourse(u, payload);
      this.toast.success('Course created!', status === 'PENDING_APPROVAL' ? 'Queued in Admin Course Approval.' : 'Saved as draft.');
    }

    this.router.navigateByUrl('/instructor/courses');
  }
}
