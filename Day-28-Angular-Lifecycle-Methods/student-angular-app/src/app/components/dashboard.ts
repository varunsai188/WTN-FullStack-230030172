
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink],
  styleUrl: './dashboard.css',
  template: `
    <section class="dashboard-page">

      <div class="page-heading">
        <div>
          <span class="eyebrow">STUDENTHUB OVERVIEW</span>
          <h1>Dashboard Overview</h1>
          <p>Monitor your student application and explore Angular lifecycle methods.</p>
        </div>
        <span class="module-tag">DAY 28 · ANGULAR</span>
      </div>

      <section class="stats-grid">
        <div class="stat-card">
          <span>Total Modules</span>
          <strong>02</strong>
          <small>Parent & Child, Lifecycle</small>
        </div>

        <div class="stat-card">
          <span>Completed Modules</span>
          <strong>01</strong>
          <small>Day 27 completed</small>
        </div>

        <div class="stat-card">
          <span>Lifecycle Hooks</span>
          <strong>08</strong>
          <small>Angular lifecycle methods</small>
        </div>

        <div class="stat-card">
          <span>Current Status</span>
          <strong class="active-text">Active</strong>
          <small>Day 28 in progress</small>
        </div>
      </section>

      <section class="welcome-banner">
        <div>
          <span>WELCOME BACK</span>
          <h2>Welcome to StudentHub!</h2>
          <p>
            Explore Angular component lifecycle, initialization,
            change detection, view hooks and component cleanup.
          </p>
        </div>
        <div class="banner-icon">◷</div>
      </section>

      <section class="module-heading">
        <h2>Learning Modules</h2>
        <p>Continue your Angular development journey.</p>
      </section>

      <section class="module-grid">
        <article class="module-card">
          <div class="module-number">01</div>
          <span class="module-status completed">Completed</span>
          <h3>Parent & Child Components</h3>
          <p>
            Learn component communication using @Input(),
            @Output() and EventEmitter.
          </p>
          <a routerLink="/parent-child">View Module →</a>
        </article>

        <article class="module-card current-module">
          <div class="module-number">02</div>
          <span class="module-status in-progress">Current Module</span>
          <h3>Angular Lifecycle Methods</h3>
          <p>
            Understand component initialization, change detection,
            view hooks and component destruction.
          </p>
          <a routerLink="/lifecycle">Explore Lifecycle →</a>
        </article>
      </section>

      <section class="learning-objective">
        <h3>Day 28 Learning Objective</h3>
        <p>
          Understand how Angular manages component lifecycles
          and how lifecycle hooks execute at different stages
          of a component's existence.
        </p>
      </section>

    </section>
  `
})
export class Dashboard {}
