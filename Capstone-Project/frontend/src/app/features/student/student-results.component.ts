import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { extractPageContent, parseProblemDetail } from '../../core/mappers/api.mappers';
import { AssessmentApiService } from '../../core/services/api/assessment-api.service';
import { EnrollmentApiService } from '../../core/services/api/enrollment-api.service';
import { AuthService } from '../../core/services/auth.service';
import { LearnSphereStoreService } from '../../core/services/learnsphere-store.service';
import { ToastService } from '../../core/services/toast.service';
import { BarChartComponent, ChartDataPoint } from '../../shared/components/charts.component';
import { StatCardComponent } from '../../shared/components/stat-card.component';

@Component({
  selector: 'ls-student-results',
  standalone: true,
  imports: [StatCardComponent, BarChartComponent],
  template: `
    <div class="ls-page-header">
      <div>
        <h1 class="ls-page-title">Marks &amp; Results</h1>
        <p class="ls-page-subtitle">Consolidated view of graded assignments, quiz scores, and instructor feedback.</p>
      </div>
    </div>

    <div class="ls-grid ls-grid-3 ls-mb-6">
      <ls-stat-card label="Average Score" [value]="avgScore() + '%'" icon="trending-up" tone="success" hint="Across published assessments" />
      <ls-stat-card label="Graded Assignments" [value]="gradedSubmissions().length" icon="clipboard" tone="indigo" />
      <ls-stat-card label="Quizzes Taken" [value]="quizAttempts().length" icon="check-square" tone="blue" />
    </div>

    @if (chartData().length) {
      <div class="ls-card ls-mb-6">
        <div class="ls-card-header">
          <div>
            <h2 class="ls-card-title">Assessment Score Comparison (%)</h2>
            <p class="ls-card-subtitle">Published assignment grades and quiz percentages</p>
          </div>
        </div>
        <div class="ls-card-pad">
          <ls-bar-chart [data]="chartData()" suffix="%" color="#2563eb" [height]="220" />
        </div>
      </div>
    }

    <div class="ls-card">
      <div class="ls-card-header">
        <h2 class="ls-card-title">Gradebook Ledger</h2>
      </div>
      <div class="ls-table-wrap">
        <table class="ls-table">
          <thead>
            <tr>
              <th>Assessment</th>
              <th>Type</th>
              <th>Course</th>
              <th>Date</th>
              <th>Score</th>
              <th>Standing</th>
            </tr>
          </thead>
          <tbody>
            @for (row of ledgerRows(); track row.id) {
              <tr>
                <td class="ls-font-semibold ls-text-primary">{{ row.title }}</td>
                <td><span class="ls-badge ls-badge-neutral">{{ row.type }}</span></td>
                <td>{{ row.course }}</td>
                <td>{{ row.date }}</td>
                <td class="ls-font-bold">{{ row.scoreLabel }}</td>
                <td>
                  <span class="ls-badge" [class]="row.percent >= 70 ? 'ls-badge-success' : 'ls-badge-warning'">
                    {{ row.percent >= 85 ? 'Distinction' : row.percent >= 70 ? 'Passed' : 'Review' }}
                  </span>
                </td>
              </tr>
            } @empty {
              <tr><td colspan="6" style="text-align:center; padding:32px" class="ls-text-muted">No published grades yet.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
})
export class StudentResultsComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly store = inject(LearnSphereStoreService);
  private readonly assessmentApi = inject(AssessmentApiService);
  private readonly enrollmentApi = inject(EnrollmentApiService);
  private readonly toast = inject(ToastService);

  private readonly liveRows = signal<{ id: string; title: string; type: string; course: string; date: string; scoreLabel: string; percent: number }[]>([]);
  private readonly liveGradedCount = signal(0);
  private readonly liveQuizCount = signal(0);

  readonly gradedSubmissions = computed(() => {
    if (!this.auth.isMockMode()) return new Array(this.liveGradedCount());
    const u = this.auth.currentUser();
    if (!u) return [];
    return this.store.submissions().filter((s) => s.studentId === u.id && s.status === 'GRADED' && s.published);
  });

  readonly quizAttempts = computed(() => {
    if (!this.auth.isMockMode()) return new Array(this.liveQuizCount());
    const u = this.auth.currentUser();
    if (!u) return [];
    return this.store.quizAttempts().filter((q) => q.studentId === u.id);
  });

  readonly ledgerRows = computed(() => {
    if (!this.auth.isMockMode()) return this.liveRows();
    const subs = this.gradedSubmissions().map((s: any) => {
      const asg = this.store.assignments().find((a) => a.id === s.assignmentId);
      const pct = s.maxPoints > 0 ? Math.round(((s.score ?? 0) / s.maxPoints) * 100) : 0;
      return {
        id: s.id,
        title: asg?.title ?? 'Assignment',
        type: 'Assignment',
        course: this.store.getCourseById(s.courseId)?.title ?? 'Course',
        date: (s.gradedAt ?? s.submittedAt).slice(0, 10),
        scoreLabel: `${s.score} / ${s.maxPoints} (${pct}%)`,
        percent: pct,
      };
    });

    const quizzes = this.quizAttempts().map((q: any) => ({
      id: q.id,
      title: this.store.quizzes().find((qz) => qz.id === q.quizId)?.title ?? 'Quiz',
      type: 'Quiz',
      course: this.store.getCourseById(q.courseId)?.title ?? 'Course',
      date: q.completedAt.slice(0, 10),
      scoreLabel: `${q.scorePercent}%`,
      percent: q.scorePercent,
    }));

    return [...subs, ...quizzes];
  });

  readonly avgScore = computed(() => {
    const rows = this.ledgerRows();
    if (!rows.length) return 0;
    return Math.round(rows.reduce((acc, r) => acc + r.percent, 0) / rows.length);
  });

  readonly chartData = computed<ChartDataPoint[]>(() =>
    this.ledgerRows().slice(0, 6).map((r) => ({
      label: r.title.length > 12 ? r.title.slice(0, 11) + '…' : r.title,
      value: r.percent,
      color: r.type === 'Quiz' ? '#3730a3' : '#2563eb',
    }))
  );

  ngOnInit(): void {
    if (this.auth.isMockMode()) return;
    forkJoin({
      submissions: this.assessmentApi.listMySubmissions().pipe(catchError(() => of([]))),
      enrolments: this.enrollmentApi.listMyEnrollments(0, 100).pipe(catchError(() => of(null))),
    }).subscribe({
      next: ({ submissions, enrolments }) => {
        const list = enrolments ? extractPageContent(enrolments) : [];
        const courseMap: Record<string, string> = {};
        for (const e of list) courseMap[e.courseId] = e.courseTitle;

        const graded = submissions.filter((s) => s.status === 'GRADED' && s.published);
        const subRows = graded.map((s) => ({
          id: s.id,
          title: `Assignment`,
          type: 'Assignment',
          course: courseMap[s.courseId] ?? 'Course',
          date: (s.gradedAt ?? s.submittedAt).slice(0, 10),
          scoreLabel: `${s.marks ?? 0}`,
          percent: Number(s.marks ?? 0),
        }));
        this.liveGradedCount.set(graded.length);

        if (!list.length) {
          this.liveQuizCount.set(0);
          this.liveRows.set(subRows);
          return;
        }
        forkJoin(
          list.map((e) => this.assessmentApi.listCourseQuizzes(e.courseId).pipe(catchError(() => of([]))))
        ).subscribe((quizLists) => {
          const quizRows: { id: string; title: string; type: string; course: string; date: string; scoreLabel: string; percent: number }[] = [];
          let totalAttempts = 0;
          list.forEach((e, idx) => {
            for (const q of quizLists[idx]) {
              if (q.attemptsUsed > 0 && q.bestScore != null) {
                totalAttempts += q.attemptsUsed;
                quizRows.push({
                  id: q.id,
                  title: q.title,
                  type: 'Quiz',
                  course: e.courseTitle,
                  date: 'Best attempt',
                  scoreLabel: `${q.bestScore}%`,
                  percent: Number(q.bestScore),
                });
              }
            }
          });
          this.liveQuizCount.set(totalAttempts);
          this.liveRows.set([...subRows, ...quizRows]);
        });
      },
      error: (err: unknown) => this.toast.error('Failed to load results', parseProblemDetail(err).detail),
    });
  }
}
