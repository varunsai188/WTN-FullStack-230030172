import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import {
  extractPageContent,
  mapStudentQuizDetailDto,
  parseProblemDetail,
  StudentQuizView,
} from '../../core/mappers/api.mappers';
import type { QuizAttemptResultDto, QuizSummaryDto } from '../../core/models/api.models';
import { Quiz, QuizAttempt } from '../../core/models/lms.models';
import { AssessmentApiService } from '../../core/services/api/assessment-api.service';
import { EnrollmentApiService } from '../../core/services/api/enrollment-api.service';
import { AuthService } from '../../core/services/auth.service';
import { LearnSphereStoreService } from '../../core/services/learnsphere-store.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon.component';

@Component({
  selector: 'ls-student-quizzes',
  standalone: true,
  imports: [IconComponent],
  template: `
    <div class="ls-page-header">
      <div>
        <h1 class="ls-page-title">Quizzes &amp; Knowledge Checks</h1>
        <p class="ls-page-subtitle">Reinforce course concepts with interactive quizzes and instant explanations.</p>
      </div>
      @if (!activeQuiz() && !activeLiveQuiz()) {
        <div class="ls-tabs">
          <button type="button" class="ls-tab" [class.active]="scope() === 'enrolled'" (click)="scope.set('enrolled')">My Enrolled Courses</button>
          @if (auth.isMockMode()) {
            <button type="button" class="ls-tab" [class.active]="scope() === 'all'" (click)="scope.set('all')">All Quizzes</button>
          }
        </div>
      }
    </div>

    @if (activeLiveQuiz(); as lq) {
      <div class="ls-card ls-card-pad-lg">
        <div class="ls-flex ls-items-center ls-justify-between ls-gap-3 ls-flex-wrap ls-mb-4">
          <div>
            <span class="ls-badge ls-badge-primary">Attempts: {{ lq.attemptsUsed }} / {{ lq.maxAttempts }}</span>
            <h2 class="ls-mt-2">{{ lq.title }}</h2>
            <p class="ls-text-sm ls-text-muted">{{ lq.questions.length }} questions · Passing score {{ lq.passingScore }}% · {{ lq.timeLimitMinutes }} min · {{ lq.attemptsRemaining }} attempts remaining</p>
          </div>
          <button type="button" class="ls-btn ls-btn-ghost ls-btn-sm" (click)="closeQuiz()">
            <ls-icon name="x" [size]="16" /> Exit
          </button>
        </div>

        @if (!liveResult()) {
          <div class="ls-flex-col ls-gap-5">
            @for (question of lq.questions; track question.id; let qi = $index) {
              <div class="ls-q-card">
                <div class="ls-font-bold ls-text-primary ls-mb-3">Q{{ qi + 1 }}. {{ question.prompt }}</div>
                <div class="ls-flex-col ls-gap-2">
                  @for (opt of question.options; track opt; let oi = $index) {
                    <label class="ls-opt-row" [class.selected]="selectedAnswers()[qi] === oi">
                      <input type="radio" [name]="'lq_' + qi" [checked]="selectedAnswers()[qi] === oi" (change)="pick(qi, oi)" />
                      <span>{{ opt }}</span>
                    </label>
                  }
                </div>
              </div>
            }
          </div>

          <div class="ls-flex ls-justify-between ls-items-center ls-mt-6 ls-flex-wrap ls-gap-3">
            <span class="ls-text-sm ls-text-muted">{{ answeredCount() }} / {{ lq.questions.length }} answered</span>
            <button type="button" class="ls-btn ls-btn-primary" [disabled]="answeredCount() < lq.questions.length || submitting()" (click)="submitLiveQuiz(lq)">
              {{ submitting() ? 'Submitting...' : 'Submit Quiz & View Score' }}
            </button>
          </div>
        } @else {
          @let res = liveResult()!;
          <div class="ls-alert ls-mb-5" [class]="res.passed ? 'ls-alert-success' : 'ls-alert-warning'">
            <ls-icon [name]="res.passed ? 'check-circle' : 'alert-circle'" [size]="20" />
            <div>
              <strong>{{ res.passed ? 'Passed!' : 'Needs Review' }} You scored {{ res.scorePercent }}%</strong>
              (Attempt {{ res.attemptNumber }} of {{ res.maxAttempts }} · {{ res.attemptsRemaining }} remaining).
            </div>
          </div>

          <div class="ls-flex-col ls-gap-4">
            @for (fb of res.feedback; track fb.questionId; let qi = $index) {
              <div class="ls-q-card">
                <div class="ls-font-bold ls-text-primary">Q{{ qi + 1 }}. {{ fb.correct ? 'Correct' : 'Incorrect' }}</div>
                <p class="ls-text-xs ls-text-muted ls-mt-2">{{ fb.explanation || '' }}</p>
              </div>
            }
          </div>

          <div class="ls-mt-5">
            <button type="button" class="ls-btn ls-btn-primary" (click)="closeQuiz()">Back to Quizzes</button>
          </div>
        }
      </div>
    } @else if (activeQuiz(); as q) {
      <div class="ls-card ls-card-pad-lg">
        <div class="ls-flex ls-items-center ls-justify-between ls-gap-3 ls-flex-wrap ls-mb-4">
          <div>
            <span class="ls-badge ls-badge-primary">Active Quiz</span>
            <h2 class="ls-mt-2">{{ q.title }}</h2>
            <p class="ls-text-sm ls-text-muted">{{ q.questions.length }} questions · Passing score {{ q.passingScore }}% · {{ q.timeLimitMinutes }} min</p>
          </div>
          <button type="button" class="ls-btn ls-btn-ghost ls-btn-sm" (click)="closeQuiz()">
            <ls-icon name="x" [size]="16" /> Exit
          </button>
        </div>

        @if (!lastAttempt()) {
          <div class="ls-flex-col ls-gap-5">
            @for (question of q.questions; track question.id; let qi = $index) {
              <div class="ls-q-card">
                <div class="ls-font-bold ls-text-primary ls-mb-3">Q{{ qi + 1 }}. {{ question.prompt }}</div>
                <div class="ls-flex-col ls-gap-2">
                  @for (opt of question.options; track opt; let oi = $index) {
                    <label class="ls-opt-row" [class.selected]="selectedAnswers()[qi] === oi">
                      <input type="radio" [name]="'q_' + qi" [checked]="selectedAnswers()[qi] === oi" (change)="pick(qi, oi)" />
                      <span>{{ opt }}</span>
                    </label>
                  }
                </div>
              </div>
            }
          </div>

          <div class="ls-flex ls-justify-between ls-items-center ls-mt-6 ls-flex-wrap ls-gap-3">
            <span class="ls-text-sm ls-text-muted">{{ answeredCount() }} / {{ q.questions.length }} answered</span>
            <button type="button" class="ls-btn ls-btn-primary" [disabled]="answeredCount() < q.questions.length" (click)="submitQuiz(q)">
              Submit Quiz &amp; View Score
            </button>
          </div>
        } @else {
          <div class="ls-alert ls-mb-5" [class]="lastAttempt()!.passed ? 'ls-alert-success' : 'ls-alert-warning'">
            <ls-icon [name]="lastAttempt()!.passed ? 'check-circle' : 'alert-circle'" [size]="20" />
            <div>
              <strong>{{ lastAttempt()!.passed ? 'Passed!' : 'Needs Review' }} You scored {{ lastAttempt()!.scorePercent }}%</strong>
              (Passing score: {{ q.passingScore }}%). Review explanations below.
            </div>
          </div>

          <div class="ls-flex-col ls-gap-4">
            @for (question of q.questions; track question.id; let qi = $index) {
              <div class="ls-q-card">
                <div class="ls-font-bold ls-text-primary">Q{{ qi + 1 }}. {{ question.prompt }}</div>
                <div class="ls-text-sm ls-mt-2">
                  Your answer:
                  <strong [style.color]="lastAttempt()!.answers[qi] === question.correctIndex ? '#059669' : '#dc2626'">
                    {{ question.options[lastAttempt()!.answers[qi]] }}
                  </strong>
                  @if (lastAttempt()!.answers[qi] !== question.correctIndex) {
                    · Correct: <strong style="color:#059669">{{ question.options[question.correctIndex] }}</strong>
                  }
                </div>
                <p class="ls-text-xs ls-text-muted ls-mt-2">{{ question.explanation }}</p>
              </div>
            }
          </div>

          <div class="ls-mt-5">
            <button type="button" class="ls-btn ls-btn-primary" (click)="closeQuiz()">Back to Quizzes</button>
          </div>
        }
      </div>
    } @else if (!auth.isMockMode()) {
      <div class="ls-grid ls-grid-3">
        @for (card of liveQuizCards(); track card.summary.id) {
          <div class="ls-card ls-card-pad ls-flex-col ls-gap-3">
            <div class="ls-flex ls-items-center ls-justify-between">
              <span class="ls-badge ls-badge-primary">{{ card.summary.questionCount }} Questions</span>
              @if (card.summary.bestScore !== null) {
                <span class="ls-badge" [class]="card.summary.passed ? 'ls-badge-success' : 'ls-badge-warning'">
                  Best: {{ card.summary.bestScore }}%
                </span>
              }
            </div>
            <h3 style="font-size:1.05rem">{{ card.summary.title }}</h3>
            <p class="ls-text-xs ls-font-semibold" style="color:var(--ls-indigo-600)">{{ card.courseTitle }}</p>
            <p class="ls-text-sm ls-text-muted" style="flex:1">{{ card.summary.description || '' }}</p>
            <div class="ls-flex ls-gap-4 ls-text-xs ls-text-muted" style="padding-top:10px; border-top:1px solid var(--ls-border)">
              <span><ls-icon name="clock" [size]="13" /> {{ card.summary.durationMinutes }} min</span>
              <span>Attempts: {{ card.summary.attemptsUsed }}/{{ card.summary.maxAttempts }}</span>
              <span>Pass: {{ card.summary.passingScore }}%</span>
            </div>
            <button
              type="button"
              class="ls-btn ls-btn-primary ls-btn-sm ls-btn-block"
              [disabled]="card.summary.attemptsUsed >= card.summary.maxAttempts"
              (click)="startLiveQuiz(card.summary)"
            >
              <ls-icon name="play" [size]="14" />
              {{ card.summary.attemptsUsed >= card.summary.maxAttempts ? 'Max Attempts Reached' : (card.summary.attemptsUsed > 0 ? 'Retake Quiz' : 'Start Quiz') }}
            </button>
          </div>
        } @empty {
          <div class="ls-card ls-card-pad-lg" style="grid-column: 1 / -1; text-align:center">
            <p class="ls-text-muted">No quizzes available for your currently enrolled courses.</p>
          </div>
        }
      </div>
    } @else {
      <div class="ls-grid ls-grid-3">
        @for (item of quizCards(); track item.quiz.id) {
          <div class="ls-card ls-card-pad ls-flex-col ls-gap-3">
            <div class="ls-flex ls-items-center ls-justify-between">
              <span class="ls-badge ls-badge-primary">{{ item.quiz.questions.length }} Questions</span>
              @if (item.bestScore !== null) {
                <span class="ls-badge" [class]="item.bestScore >= item.quiz.passingScore ? 'ls-badge-success' : 'ls-badge-warning'">
                  Best: {{ item.bestScore }}%
                </span>
              }
            </div>
            <h3 style="font-size:1.05rem">{{ item.quiz.title }}</h3>
            <p class="ls-text-xs ls-font-semibold" style="color:var(--ls-indigo-600)">{{ item.courseTitle }}</p>
            <p class="ls-text-sm ls-text-muted" style="flex:1">{{ item.quiz.description }}</p>
            <div class="ls-flex ls-gap-4 ls-text-xs ls-text-muted" style="padding-top:10px; border-top:1px solid var(--ls-border)">
              <span><ls-icon name="clock" [size]="13" /> {{ item.quiz.timeLimitMinutes }} min</span>
              <span>Pass: {{ item.quiz.passingScore }}%</span>
            </div>
            <button type="button" class="ls-btn ls-btn-primary ls-btn-sm ls-btn-block" (click)="startQuiz(item.quiz)">
              <ls-icon name="play" [size]="14" />
              {{ item.bestScore !== null ? 'Retake Quiz' : 'Start Quiz' }}
            </button>
          </div>
        } @empty {
          <div class="ls-card ls-card-pad-lg" style="grid-column: 1 / -1; text-align:center">
            <p class="ls-text-muted">No quizzes available for your currently enrolled courses.</p>
            <button type="button" class="ls-btn ls-btn-soft ls-btn-sm ls-mt-3" (click)="scope.set('all')">View All Quizzes</button>
          </div>
        }
      </div>
    }
  `,
  styles: [
    `
      .ls-q-card {
        padding: 18px; border-radius: 12px; background: var(--ls-surface-muted); border: 1px solid var(--ls-border);
      }
      .ls-opt-row {
        display: flex; align-items: center; gap: 10px; padding: 10px 13px; border-radius: 9px;
        border: 1px solid var(--ls-border); background: #ffffff; cursor: pointer; font-size: 0.9rem;
        transition: all 140ms ease;
      }
      .ls-opt-row:hover { border-color: var(--ls-indigo-500); }
      .ls-opt-row.selected { border-color: var(--ls-indigo-700); background: var(--ls-indigo-50); font-weight: 600; }
    `,
  ],
})
export class StudentQuizzesComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly store = inject(LearnSphereStoreService);
  private readonly enrollmentApi = inject(EnrollmentApiService);
  private readonly assessmentApi = inject(AssessmentApiService);
  private readonly toast = inject(ToastService);

  readonly scope = signal<'enrolled' | 'all'>('enrolled');
  readonly activeQuiz = signal<Quiz | null>(null);
  readonly activeLiveQuiz = signal<StudentQuizView | null>(null);
  readonly liveResult = signal<QuizAttemptResultDto | null>(null);
  readonly submitting = signal(false);
  readonly selectedAnswers = signal<Record<number, number>>({});
  readonly lastAttempt = signal<QuizAttempt | null>(null);
  readonly liveQuizCards = signal<{ summary: QuizSummaryDto; courseTitle: string }[]>([]);
  private startedAt = 0;

  readonly answeredCount = computed(() => Object.keys(this.selectedAnswers()).length);

  readonly quizCards = computed(() => {
    const u = this.auth.currentUser();
    const enrolledIds = new Set(u ? this.store.getStudentEnrolments(u.id).map((e) => e.courseId) : []);
    return this.store
      .quizzes()
      .filter((quiz) => this.scope() === 'all' || enrolledIds.has(quiz.courseId))
      .map((quiz) => {
        const attempts = u ? this.store.quizAttempts().filter((a) => a.quizId === quiz.id && a.studentId === u.id) : [];
        const best = attempts.length ? Math.max(...attempts.map((a) => a.scorePercent)) : null;
        return {
          quiz,
          courseTitle: this.store.getCourseById(quiz.courseId)?.title ?? 'Course',
          bestScore: best,
        };
      });
  });

  ngOnInit(): void {
    if (!this.auth.isMockMode()) {
      this.reloadLiveQuizzes();
    }
  }

  private reloadLiveQuizzes(): void {
    this.enrollmentApi.listMyEnrollments(0, 100).subscribe({
      next: (page) => {
        const list = extractPageContent(page);
        if (!list.length) {
          this.liveQuizCards.set([]);
          return;
        }
        forkJoin(
          list.map((enr) => this.assessmentApi.listCourseQuizzes(enr.courseId).pipe(catchError(() => of([]))))
        ).subscribe((quizLists) => {
          const cards: { summary: QuizSummaryDto; courseTitle: string }[] = [];
          list.forEach((enr, idx) => {
            for (const q of quizLists[idx]) {
              cards.push({ summary: q, courseTitle: enr.courseTitle });
            }
          });
          this.liveQuizCards.set(cards);
        });
      },
      error: (err: unknown) => this.toast.error('Failed to load quizzes', parseProblemDetail(err).detail),
    });
  }

  startLiveQuiz(summary: QuizSummaryDto): void {
    this.assessmentApi.getStudentQuizDetail(summary.id).subscribe({
      next: (dto) => {
        this.activeLiveQuiz.set(mapStudentQuizDetailDto(dto));
        this.selectedAnswers.set({});
        this.liveResult.set(null);
      },
      error: (err: unknown) => this.toast.error('Cannot start quiz', parseProblemDetail(err).detail),
    });
  }

  submitLiveQuiz(quiz: StudentQuizView): void {
    const answers = quiz.questions.map((_, i) => this.selectedAnswers()[i] ?? -1);
    this.submitting.set(true);
    this.assessmentApi.submitQuizAttempt(quiz.id, answers).subscribe({
      next: (res) => {
        this.submitting.set(false);
        this.liveResult.set(res);
        this.toast.success(`Quiz scored ${res.scorePercent}%`, res.passed ? 'Congratulations, you passed!' : `${res.attemptsRemaining} attempts remaining.`);
        this.reloadLiveQuizzes();
      },
      error: (err: unknown) => {
        this.submitting.set(false);
        this.toast.error('Quiz submission failed', parseProblemDetail(err).detail);
      },
    });
  }

  startQuiz(quiz: Quiz): void {
    this.activeQuiz.set(quiz);
    this.selectedAnswers.set({});
    this.lastAttempt.set(null);
    this.startedAt = Date.now();
  }

  pick(questionIndex: number, optionIndex: number): void {
    this.selectedAnswers.update((curr) => ({ ...curr, [questionIndex]: optionIndex }));
  }

  submitQuiz(quiz: Quiz): void {
    const u = this.auth.currentUser();
    if (!u) return;
    const answers = quiz.questions.map((_, i) => this.selectedAnswers()[i] ?? -1);
    const mins = Math.max(1, Math.round((Date.now() - this.startedAt) / 60000));
    const attempt = this.store.recordQuizAttempt(u, quiz, answers, mins);
    this.lastAttempt.set(attempt);
    this.toast.success(`Quiz scored ${attempt.scorePercent}%`, attempt.passed ? 'Congratulations, you passed!' : 'Review the explanations and try again.');
  }

  closeQuiz(): void {
    this.activeQuiz.set(null);
    this.activeLiveQuiz.set(null);
    this.liveResult.set(null);
    this.lastAttempt.set(null);
  }
}
