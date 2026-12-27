import { Component } from '@angular/core';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  styleUrl: './dashboard.css',
  template: `
    <section class="dashboard-page">
      <div class="page-heading">
        <div>
          <h1>Dashboard Overview</h1>
          <p>Here's an overview of your StudentHub application.</p>
        </div>
        <span class="module-tag">DAY 27 · ANGULAR</span>
      </div>

      <div class="stats-grid">
        <div class="stat-card">
          <span>Total Components</span>
          <strong>02</strong>
          <small>Parent and Child</small>
        </div>

        <div class="stat-card">
          <span>Student Profiles</span>
          <strong>01</strong>
          <small>Student information</small>
        </div>

        <div class="stat-card">
          <span>Exercises</span>
          <strong>05</strong>
          <small>Day 27 practical tasks</small>
        </div>

        <div class="stat-card">
          <span>System Status</span>
          <strong class="active-text">Active</strong>
          <small>Application running</small>
        </div>
      </div>

      <div class="welcome-banner">
        <div>
          <h2>Welcome to StudentHub!</h2>
          <p>
            Learn Angular component architecture, parent-child communication,
            data sharing and reusable application design.
          </p>
        </div>
        <div class="banner-icon">⌘</div>
      </div>

      <div class="dashboard-grid">
        <div class="dashboard-card">
          <div class="card-icon">01</div>
          <h3>Parent Component</h3>
          <p>
            Manages student information and passes data to child components.
          </p>
          <span class="card-status">Available</span>
        </div>

        <div class="dashboard-card">
          <div class="card-icon">02</div>
          <h3>Child Component</h3>
          <p>
            Receives and displays student information using Angular @Input.
          </p>
          <span class="card-status">Available</span>
        </div>
      </div>

      <div class="dashboard-note">
        <strong>Learning objective</strong>
        <p>
          Understand how independent Angular components communicate
          and share information in a structured application.
        </p>
      </div>
    </section>
  `
})
export class Dashboard {}