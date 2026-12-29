import { Component, computed, effect, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  extractPageContent,
  mapCourseDto,
  mapCurriculumDto,
  parseProblemDetail,
} from '../../core/mappers/api.mappers';
import type { BackendLessonType } from '../../core/models/api.models';
import { Course, CourseSection } from '../../core/models/lms.models';
import { ContentApiService } from '../../core/services/api/content-api.service';
import { CourseApiService } from '../../core/services/api/course-api.service';
import { AuthService } from '../../core/services/auth.service';
import { LearnSphereStoreService } from '../../core/services/learnsphere-store.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon.component';

@Component({
  selector: 'ls-instructor-curriculum',
  standalone: true,
  imports: [FormsModule, ReactiveFormsModule, IconComponent],
  template: `
    <div class="ls-page-header">
      <div>
        <h1 class="ls-page-title">Course Sections &amp; Lessons</h1>
        <p class="ls-page-subtitle">Organize modules, attach video or document resource links, and mark free previews.</p>
      </div>
      <select class="ls-select" style="width:auto; min-width:260px" [ngModel]="selectedCourse()?.id ?? ''" (ngModelChange)="selectedCourseId.set($event)">
        @for (c of myCourses(); track c.id) {
          <option [value]="c.id">{{ c.title }}</option>
        }
      </select>
    </div>

    @if (selectedCourse(); as course) {
      <div class="ls-grid ls-grid-1-2">
        <div class="ls-card ls-card-pad">
          <h2 style="font-size:1.05rem">Add New Section</h2>
          <form [formGroup]="sectionForm" (ngSubmit)="addSection()" class="ls-flex-col ls-gap-3 ls-mt-4">
            <div class="ls-form-group">
              <label class="ls-label">Section Title</label>
              <input type="text" class="ls-input" formControlName="title" placeholder="e.g. Observability & Deployment" />
            </div>
            <div class="ls-form-group">
              <label class="ls-label">Description</label>
              <textarea class="ls-textarea" rows="2" formControlName="description" placeholder="Brief summary of this module"></textarea>
            </div>
            <button type="submit" class="ls-btn ls-btn-primary ls-btn-sm" [disabled]="sectionForm.invalid">
              <ls-icon name="plus" [size]="15" /> Add Section
            </button>
          </form>

          <hr class="ls-divider" />

          <h2 style="font-size:1.05rem">Add Lesson to Section</h2>
          <form [formGroup]="lessonForm" (ngSubmit)="addLesson()" class="ls-flex-col ls-gap-3 ls-mt-4">
            <div class="ls-form-group">
              <label class="ls-label">Target Section</label>
              <select class="ls-select" formControlName="sectionId">
                @for (s of course.sections; track s.id) {
                  <option [value]="s.id">Section {{ s.order }}: {{ s.title }}</option>
                }
              </select>
            </div>
            <div class="ls-form-group">
              <label class="ls-label">Lesson Title</label>
              <input type="text" class="ls-input" formControlName="title" placeholder="e.g. Setting up Actuator Health Endpoints" />
            </div>
            <div class="ls-form-row">
              <div class="ls-form-group">
                <label class="ls-label">Type</label>
                <select class="ls-select" formControlName="type">
                  <option value="VIDEO">Video</option>
                  <option value="READING">Reading</option>
                  <option value="LAB">Hands-on Lab</option>
                </select>
              </div>
              <div class="ls-form-group">
                <label class="ls-label">Duration (min)</label>
                <input type="number" class="ls-input" formControlName="durationMinutes" min="1" />
              </div>
            </div>
            <div class="ls-form-group">
              <label class="ls-label">Video / Resource URL <span class="ls-label-hint">(optional)</span></label>
              <input type="text" class="ls-input" formControlName="videoUrl" placeholder="https://..." />
            </div>
            <div class="ls-form-group">
              <label class="ls-label">Summary</label>
              <textarea class="ls-textarea" rows="2" formControlName="summary" placeholder="What learners will achieve"></textarea>
            </div>
            <label class="ls-flex ls-items-center ls-gap-2 ls-text-sm">
              <input type="checkbox" formControlName="freePreview" /> Allow free preview before enrolment
            </label>
            <button type="submit" class="ls-btn ls-btn-accent ls-btn-sm" [disabled]="lessonForm.invalid || !course.sections.length">
              <ls-icon name="plus" [size]="15" /> Add Lesson
            </button>
          </form>
        </div>

        <div class="ls-flex-col ls-gap-4">
          @for (sec of course.sections; track sec.id) {
            <div class="ls-card">
              <div class="ls-card-header">
                <div>
                  <h3 class="ls-card-title">Section {{ sec.order }}: {{ sec.title }}</h3>
                  <p class="ls-card-subtitle">{{ sec.description }}</p>
                </div>
                <button type="button" class="ls-btn ls-btn-danger-soft ls-btn-sm" (click)="removeSection(course.id, sec.id)">
                  <ls-icon name="trash" [size]="14" />
                </button>
              </div>
              <div class="ls-card-pad ls-flex-col ls-gap-2">
                @for (les of sec.lessons; track les.id) {
                  <div class="ls-flex ls-items-center ls-justify-between ls-gap-3" style="padding:10px 12px; border:1px solid var(--ls-border); border-radius:9px">
                    <div class="ls-flex ls-items-center ls-gap-3">
                      <ls-icon [name]="les.type === 'VIDEO' ? 'play-circle' : les.type === 'LAB' ? 'code' : 'file-text'" [size]="17" />
                      <div>
                        <div class="ls-font-semibold ls-text-sm ls-text-primary">{{ les.title }}</div>
                        <div class="ls-text-xs ls-text-muted">{{ les.type }} · {{ les.durationMinutes }} min {{ les.freePreview ? '· Free Preview' : '' }}</div>
                      </div>
                    </div>
                    <button type="button" class="ls-btn-icon" (click)="removeLesson(course.id, sec.id, les.id)" aria-label="Delete lesson">
                      <ls-icon name="x" [size]="16" />
                    </button>
                  </div>
                } @empty {
                  <p class="ls-text-sm ls-text-muted">No lessons in this section yet.</p>
                }
              </div>
            </div>
          } @empty {
            <div class="ls-card ls-card-pad-lg" style="text-align:center">
              <p class="ls-text-muted">No sections yet. Use the form on the left to add your first course section.</p>
            </div>
          }
        </div>
      </div>
    }
  `,
})
export class InstructorCurriculumComponent implements OnInit {
  readonly store = inject(LearnSphereStoreService);
  private readonly auth = inject(AuthService);
  private readonly courseApi = inject(CourseApiService);
  private readonly contentApi = inject(ContentApiService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);

  private readonly liveCourses = signal<Course[]>([]);
  private readonly liveSections = signal<CourseSection[]>([]);

  readonly myCourses = computed(() => {
    if (!this.auth.isMockMode()) return this.liveCourses();
    const u = this.auth.currentUser();
    return u ? this.store.courses().filter((c) => c.instructorId === u.id) : [];
  });

  readonly selectedCourseId = signal('');
  readonly selectedCourse = computed(() => {
    const list = this.myCourses();
    const id = this.selectedCourseId() || list[0]?.id || '';
    if (!id) return null;
    if (!this.auth.isMockMode()) {
      const base = list.find((c) => c.id === id);
      return base ? { ...base, sections: this.liveSections() } : null;
    }
    return this.store.getCourseById(id) ?? null;
  });

  readonly sectionForm = this.fb.nonNullable.group({
    title: ['', Validators.required],
    description: [''],
  });

  readonly lessonForm = this.fb.nonNullable.group({
    sectionId: ['', Validators.required],
    title: ['', Validators.required],
    type: ['VIDEO' as 'VIDEO' | 'READING' | 'LAB'],
    durationMinutes: [15, [Validators.min(1)]],
    videoUrl: [''],
    summary: [''],
    freePreview: [false],
  });

  constructor() {
    effect(() => {
      const course = this.selectedCourse();
      const sections = course?.sections ?? [];
      const currentSec = this.lessonForm.controls.sectionId.value;
      if (sections.length && (!currentSec || !sections.some((s) => s.id === currentSec))) {
        this.lessonForm.controls.sectionId.setValue(sections[0].id);
      } else if (!sections.length && currentSec) {
        this.lessonForm.controls.sectionId.setValue('');
      }
    });
    effect(() => {
      const id = this.selectedCourseId();
      if (!this.auth.isMockMode() && id) {
        this.loadLiveCurriculum(id);
      }
    });
  }

  ngOnInit(): void {
    if (this.auth.isMockMode()) return;
    this.courseApi.listMyCourses(0, 100).subscribe({
      next: (page) => {
        const mapped = extractPageContent(page).map((c) => mapCourseDto(c));
        this.liveCourses.set(mapped);
        if (mapped.length && !this.selectedCourseId()) {
          this.selectedCourseId.set(mapped[0].id);
        }
      },
      error: (err: unknown) => this.toast.error('Failed to load courses', parseProblemDetail(err).detail),
    });
  }

  private loadLiveCurriculum(courseId: string): void {
    this.contentApi.getCurriculum(courseId).subscribe({
      next: (dto) => this.liveSections.set(mapCurriculumDto(dto)),
      error: () => this.liveSections.set([]),
    });
  }

  addSection(): void {
    const c = this.selectedCourse();
    if (!c || this.sectionForm.invalid) return;
    const { title, description } = this.sectionForm.getRawValue();
    if (!this.auth.isMockMode()) {
      this.contentApi.createSection(c.id, { title: title.trim(), sortOrder: c.sections.length + 1 }).subscribe({
        next: () => {
          this.sectionForm.reset({ title: '', description: '' });
          this.toast.success('Section added');
          this.loadLiveCurriculum(c.id);
        },
        error: (err: unknown) => this.toast.error('Failed to add section', parseProblemDetail(err).detail),
      });
      return;
    }
    this.store.addSection(c.id, title.trim(), description.trim());
    this.sectionForm.reset({ title: '', description: '' });
    this.toast.success('Section added');
  }

  addLesson(): void {
    const c = this.selectedCourse();
    if (!c || this.lessonForm.invalid) return;
    const v = this.lessonForm.getRawValue();
    if (!this.auth.isMockMode()) {
      const lessonTypeMap: Record<'VIDEO' | 'READING' | 'LAB', BackendLessonType> = {
        VIDEO: 'VIDEO',
        READING: 'ARTICLE',
        LAB: 'DOCUMENT',
      };
      const sec = c.sections.find((s) => s.id === v.sectionId);
      this.contentApi
        .createLesson(v.sectionId, {
          title: v.title.trim(),
          lessonType: lessonTypeMap[v.type],
          durationMinutes: Number(v.durationMinutes) || 10,
          videoUrl: v.videoUrl.trim() || undefined,
          articleContent: v.summary.trim() || undefined,
          freePreview: v.freePreview,
          sortOrder: (sec?.lessons.length ?? 0) + 1,
        })
        .subscribe({
          next: () => {
            this.lessonForm.patchValue({ title: '', videoUrl: '', summary: '', freePreview: false });
            this.toast.success('Lesson added to section');
            this.loadLiveCurriculum(c.id);
          },
          error: (err: unknown) => this.toast.error('Failed to add lesson', parseProblemDetail(err).detail),
        });
      return;
    }
    this.store.addLesson(c.id, v.sectionId, {
      title: v.title.trim(),
      type: v.type,
      durationMinutes: Number(v.durationMinutes) || 10,
      videoUrl: v.videoUrl.trim() || undefined,
      summary: v.summary.trim() || 'Lesson summary',
      content: v.summary.trim() || 'Detailed lesson walkthrough.',
      freePreview: v.freePreview,
      resources: [],
    });
    this.lessonForm.patchValue({ title: '', videoUrl: '', summary: '', freePreview: false });
    this.toast.success('Lesson added to section');
  }

  removeSection(courseId: string, sectionId: string): void {
    if (!this.auth.isMockMode()) {
      this.contentApi.deleteSection(sectionId).subscribe({
        next: () => {
          this.toast.info('Section deleted');
          this.loadLiveCurriculum(courseId);
        },
        error: (err: unknown) => this.toast.error('Delete failed', parseProblemDetail(err).detail),
      });
      return;
    }
    this.store.deleteSection(courseId, sectionId);
  }

  removeLesson(courseId: string, sectionId: string, lessonId: string): void {
    if (!this.auth.isMockMode()) {
      this.contentApi.deleteLesson(lessonId).subscribe({
        next: () => {
          this.toast.info('Lesson deleted');
          this.loadLiveCurriculum(courseId);
        },
        error: (err: unknown) => this.toast.error('Delete failed', parseProblemDetail(err).detail),
      });
      return;
    }
    this.store.deleteLesson(courseId, sectionId, lessonId);
  }
}
