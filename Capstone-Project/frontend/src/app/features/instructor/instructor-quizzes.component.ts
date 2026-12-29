import { Component, computed, effect, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { extractPageContent, mapCourseDto, parseProblemDetail } from '../../core/mappers/api.mappers';
import { Course } from '../../core/models/lms.models';
import { AssessmentApiService } from '../../core/services/api/assessment-api.service';
import { CourseApiService } from '../../core/services/api/course-api.service';
import { AuthService } from '../../core/services/auth.service';
import { LearnSphereStoreService } from '../../core/services/learnsphere-store.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon.component';

@Component({
  selector: 'ls-instructor-quizzes',
  standalone: true,
  imports: [ReactiveFormsModule, IconComponent],
  template: `
    <div class="ls-page-header">
      <div>
        <h1 class="ls-page-title">Quiz Management</h1>
        <p class="ls-page-subtitle">Author timed knowledge checks with automatic grading and answer explanations.</p>
      </div>
    </div>

    <div class="ls-grid ls-grid-1-2">
      <div class="ls-card ls-card-pad">
        <h2 style="font-size:1.05rem">Create Quiz</h2>
        <form [formGroup]="form" (ngSubmit)="createQuiz()" class="ls-flex-col ls-gap-3 ls-mt-4">
          <div class="ls-form-group">
            <label class="ls-label">Course</label>
            <select class="ls-select" formControlName="courseId">
              @if (!myCourses().length) {
                <option value="">No courses created yet</option>
              }
              @for (c of myCourses(); track c.id) {
                <option [value]="c.id">{{ c.title }}</option>
              }
            </select>
          </div>
          <div class="ls-form-group">
            <label class="ls-label">Quiz Title</label>
            <input type="text" class="ls-input" formControlName="title" placeholder="e.g. Kafka Partitioning Checkpoint" />
          </div>
          <div class="ls-form-group">
            <label class="ls-label">Description</label>
            <textarea class="ls-textarea" rows="2" formControlName="description"></textarea>
          </div>
          <div class="ls-form-row">
            <div class="ls-form-group">
              <label class="ls-label">Time Limit (min)</label>
              <input type="number" class="ls-input" formControlName="timeLimitMinutes" min="1" />
            </div>
            <div class="ls-form-group">
              <label class="ls-label">Passing Score (%)</label>
              <input type="number" class="ls-input" formControlName="passingScore" min="30" max="100" />
            </div>
          </div>
          <hr class="ls-divider" />
          <div class="ls-font-bold ls-text-xs" style="color:var(--ls-indigo-700); text-transform:uppercase">Sample First Question</div>
          <div class="ls-form-group">
            <label class="ls-label">Question Prompt</label>
            <input type="text" class="ls-input" formControlName="qPrompt" placeholder="What does Eureka manage?" />
          </div>
          <div class="ls-form-group">
            <label class="ls-label">Option A</label>
            <input type="text" class="ls-input" formControlName="opt0" />
          </div>
          <div class="ls-form-group">
            <label class="ls-label">Option B</label>
            <input type="text" class="ls-input" formControlName="opt1" />
          </div>
          <div class="ls-form-group">
            <label class="ls-label">Correct Option</label>
            <select class="ls-select" formControlName="correctIndex">
              <option [ngValue]="0">Option A</option>
              <option [ngValue]="1">Option B</option>
            </select>
          </div>
          <button type="submit" class="ls-btn ls-btn-primary ls-btn-sm" [disabled]="form.invalid">
            <ls-icon name="plus" [size]="15" /> Create Quiz
          </button>
        </form>
      </div>

      <div class="ls-flex-col ls-gap-4">
        @for (qz of myQuizzes(); track qz.id) {
          <div class="ls-card ls-card-pad">
            <div class="ls-flex ls-items-center ls-justify-between ls-gap-2">
              <div>
                <div class="ls-text-xs ls-font-bold" style="color:var(--ls-indigo-600)">{{ courseTitle(qz.courseId) }}</div>
                <h3 style="font-size:1.02rem">{{ qz.title }}</h3>
              </div>
              <button type="button" class="ls-btn ls-btn-danger-soft ls-btn-sm" (click)="remove(qz.id, qz.title)" aria-label="Delete quiz">
                <ls-icon name="trash" [size]="14" />
              </button>
            </div>
            <p class="ls-text-sm ls-text-muted ls-mt-2">{{ qz.description }}</p>
            <div class="ls-flex ls-gap-4 ls-mt-3 ls-text-xs ls-text-muted">
              <span><strong>{{ qz.questions.length }}</strong> questions</span>
              <span><strong>{{ qz.timeLimitMinutes }} min</strong></span>
              <span>Pass: <strong>{{ qz.passingScore }}%</strong></span>
            </div>
          </div>
        } @empty {
          <div class="ls-card ls-card-pad-lg" style="text-align:center">
            <p class="ls-text-muted">No quizzes created yet for your courses.</p>
          </div>
        }
      </div>
    </div>
  `,
})
export class InstructorQuizzesComponent implements OnInit {
  readonly store = inject(LearnSphereStoreService);
  private readonly auth = inject(AuthService);
  private readonly courseApi = inject(CourseApiService);
  private readonly assessmentApi = inject(AssessmentApiService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);

  private readonly liveCourses = signal<Course[]>([]);
  private readonly liveQuizzes = signal<{ id: string; courseId: string; title: string; description: string; questions: unknown[]; timeLimitMinutes: number; passingScore: number }[]>([]);

  readonly myCourses = computed(() => {
    if (!this.auth.isMockMode()) return this.liveCourses();
    const u = this.auth.currentUser();
    return u ? this.store.courses().filter((c) => c.instructorId === u.id) : [];
  });

  readonly myQuizzes = computed(() => {
    if (!this.auth.isMockMode()) return this.liveQuizzes();
    const ids = new Set(this.myCourses().map((c) => c.id));
    return this.store.quizzes().filter((q) => ids.has(q.courseId));
  });

  readonly form = this.fb.nonNullable.group({
    courseId: ['', Validators.required],
    title: ['', Validators.required],
    description: [''],
    timeLimitMinutes: [10, Validators.min(1)],
    passingScore: [70, [Validators.min(30), Validators.max(100)]],
    qPrompt: ['', Validators.required],
    opt0: ['', Validators.required],
    opt1: ['', Validators.required],
    correctIndex: [0],
  });

  constructor() {
    effect(() => {
      const courses = this.myCourses();
      const current = this.form.controls.courseId.value;
      if (courses.length && (!current || !courses.some((c) => c.id === current))) {
        this.form.controls.courseId.setValue(courses[0].id);
      } else if (!courses.length && current) {
        this.form.controls.courseId.setValue('');
      }
    });
  }

  ngOnInit(): void {
    if (!this.auth.isMockMode()) {
      this.reloadLive();
    }
  }

  private reloadLive(): void {
    this.courseApi.listMyCourses(0, 100).subscribe({
      next: (page) => {
        const courses = extractPageContent(page).map((c) => mapCourseDto(c));
        this.liveCourses.set(courses);
        if (!courses.length) {
          this.liveQuizzes.set([]);
          return;
        }
        forkJoin(
          courses.map((c) => this.assessmentApi.listCourseQuizzes(c.id).pipe(catchError(() => of([]))))
        ).subscribe((lists) => {
          this.liveQuizzes.set(
            lists.flat().map((q) => ({
              id: q.id,
              courseId: q.courseId,
              title: q.title,
              description: q.description ?? '',
              questions: new Array(q.questionCount),
              timeLimitMinutes: q.durationMinutes,
              passingScore: Number(q.passingScore ?? 70),
            }))
          );
        });
      },
      error: (err: unknown) => this.toast.error('Failed to load quizzes', parseProblemDetail(err).detail),
    });
  }

  courseTitle(id: string): string {
    return this.myCourses().find((c) => c.id === id)?.title ?? 'Course';
  }

  remove(id: string, title: string): void {
    if (!this.auth.isMockMode()) {
      this.toast.info('Not available', 'Quiz deletion endpoint is not yet implemented on assessment-service.');
      return;
    }
    this.store.deleteQuiz(id);
    this.toast.info('Quiz deleted', title);
  }

  createQuiz(): void {
    const u = this.auth.currentUser();
    if (!u || this.form.invalid) return;
    const v = this.form.getRawValue();
    if (!this.auth.isMockMode()) {
      this.assessmentApi
        .createQuiz({
          courseId: v.courseId,
          title: v.title.trim(),
          description: v.description.trim() || 'Course knowledge check.',
          durationMinutes: Number(v.timeLimitMinutes) || 10,
          maxAttempts: 3,
          passingScore: Number(v.passingScore) || 70,
          mandatory: true,
          questions: [
            {
              prompt: v.qPrompt.trim(),
              options: [v.opt0.trim(), v.opt1.trim()],
              correctIndex: Number(v.correctIndex),
              explanation: 'Verified by instructor.',
            },
          ],
        })
        .subscribe({
          next: () => {
            this.form.patchValue({ title: '', description: '', qPrompt: '', opt0: '', opt1: '' });
            this.toast.success('Quiz created (max 3 attempts)');
            this.reloadLive();
          },
          error: (err: unknown) => this.toast.error('Failed to create quiz', parseProblemDetail(err).detail),
        });
      return;
    }
    this.store.createQuiz({
      courseId: v.courseId,
      title: v.title.trim(),
      description: v.description.trim() || 'Course knowledge check.',
      timeLimitMinutes: Number(v.timeLimitMinutes) || 10,
      passingScore: Number(v.passingScore) || 70,
      createdBy: u.id,
      questions: [
        {
          id: `q-${Date.now()}`,
          prompt: v.qPrompt.trim(),
          options: [v.opt0.trim(), v.opt1.trim()],
          correctIndex: Number(v.correctIndex),
          explanation: 'Verified by instructor.',
        },
      ],
    });
    this.form.patchValue({ title: '', description: '', qPrompt: '', opt0: '', opt1: '' });
    this.toast.success('Quiz created!');
  }
}
