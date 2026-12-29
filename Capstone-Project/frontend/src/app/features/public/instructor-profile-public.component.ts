import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { isCapabilityAvailable } from '../../core/config/api.config';
import { AuthService } from '../../core/services/auth.service';
import { LearnSphereStoreService } from '../../core/services/learnsphere-store.service';
import { CourseCardComponent } from '../../shared/components/course-card.component';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { IconComponent } from '../../shared/components/icon.component';

@Component({
  selector: 'ls-instructor-public-profile',
  standalone: true,
  imports: [RouterLink, CourseCardComponent, EmptyStateComponent, IconComponent],
  template: `
    @if (instructor(); as ins) {
      <section class="ls-ip-hero">
        <div class="ls-container">
          <a routerLink="/instructors" class="ls-ip-back">
            <ls-icon name="arrow-left" [size]="15" /> All Instructors
          </a>
          <div class="ls-ip-head ls-mt-4">
            <div class="ls-avatar ls-avatar-xl" style="width:92px;height:92px;font-size:1.8rem" [style.background]="ins.avatarColor">
              {{ ins.avatarInitials }}
            </div>
            <div>
              <div class="ls-flex ls-items-center ls-gap-2 ls-flex-wrap">
                <h1>{{ ins.name }}</h1>
                @if (ins.verified) {
                  <span class="ls-badge ls-badge-success"><ls-icon name="shield-check" [size]="12" /> Verified Faculty</span>
                }
              </div>
              <p class="ls-ip-headline">{{ ins.headline }}</p>
              <div class="ls-flex ls-gap-5 ls-mt-3 ls-flex-wrap ls-ip-stats">
                <span><strong>{{ ins.rating?.toFixed(1) }}</strong> Avg Rating</span>
                <span><strong>{{ (ins.totalStudents ?? 0).toLocaleString() }}</strong> Learners</span>
                <span><strong>{{ courses().length }}</strong> Published Courses</span>
                <span><ls-icon name="map-pin" [size]="14" /> {{ ins.location }}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section class="ls-section" style="padding-top: 36px;">
        <div class="ls-container ls-flex-col ls-gap-6">
          <div class="ls-card ls-card-pad-lg">
            <h2>About {{ ins.name }}</h2>
            <p class="ls-text-muted ls-mt-3" style="line-height:1.7; max-width:820px">{{ ins.bio }}</p>
            <div class="ls-flex ls-gap-2 ls-flex-wrap ls-mt-4">
              @for (s of ins.specializations ?? []; track s) {
                <span class="ls-badge ls-badge-primary">{{ s }}</span>
              }
            </div>
          </div>

          <div>
            <h2 class="ls-mb-4">Courses by {{ ins.name }}</h2>
            @if (courses().length) {
              <div class="ls-grid ls-grid-3">
                @for (course of courses(); track course.id) {
                  <ls-course-card [course]="course" />
                }
              </div>
            } @else if (!available) {
      <div class="ls-container ls-section">
        <div class="ls-card">
          <ls-empty-state icon="user" title="Public instructor profiles are not enabled" description="The live backend does not expose a public instructor profile endpoint yet. Browse published courses to explore course offerings." />
        </div>
      </div>
    } @else {
              <div class="ls-card">
                <ls-empty-state icon="book-open" title="No published courses yet" description="Check back soon for new releases." />
              </div>
            }
          </div>
        </div>
      </section>
    } @else if (!available) {
      <div class="ls-container ls-section">
        <div class="ls-card">
          <ls-empty-state icon="user" title="Public instructor profiles are not enabled" description="The live backend does not expose a public instructor profile endpoint yet. Browse published courses to explore course offerings." />
        </div>
      </div>
    } @else {
      <div class="ls-container ls-section">
        <div class="ls-card">
          <ls-empty-state icon="user" title="Instructor not found" description="This instructor profile could not be located." />
        </div>
      </div>
    }
  `,
  styles: [
    `
      .ls-ip-hero {
        background: linear-gradient(120deg, #0f172a 0%, #1e1b4b 70%, #312e81 100%);
        color: #ffffff;
        padding: 42px 0;
      }
      .ls-ip-back { display: inline-flex; align-items: center; gap: 6px; font-size: 0.86rem; color: #c7d2fe; }
      .ls-ip-head { display: flex; gap: 24px; align-items: center; flex-wrap: wrap; }
      .ls-ip-hero h1 { color: #ffffff; font-size: clamp(1.65rem, 2.8vw, 2.25rem); }
      .ls-ip-headline { margin-top: 4px; color: #e2e8f0; font-size: 1rem; }
      .ls-ip-stats { font-size: 0.88rem; color: #c7d2fe; }
      .ls-ip-stats strong { color: #ffffff; }
      .ls-ip-stats span { display: inline-flex; align-items: center; gap: 5px; }
    `,
  ],
})
export class InstructorPublicProfileComponent implements OnInit {
  private readonly store = inject(LearnSphereStoreService);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  readonly available = isCapabilityAvailable('publicInstructorDirectory', this.auth.isMockMode());
  private readonly instructorId = signal('');

  readonly instructor = computed(() =>
    this.available ? this.store.getUserById(this.instructorId()) : undefined
  );
  readonly courses = computed(() =>
    this.available ? this.store.publishedCourses().filter((c) => c.instructorId === this.instructorId()) : []
  );

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      this.instructorId.set(params.get('id') ?? '');
    });
  }
}
