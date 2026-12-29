import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../../shared/components/icon.component';

@Component({
  selector: 'ls-not-found-page',
  standalone: true,
  imports: [RouterLink, IconComponent],
  template: `
    <div class="ls-nf-wrap">
      <div class="ls-card ls-nf-card">
        <div class="ls-nf-code">404</div>
        <h1>Page not found</h1>
        <p class="ls-text-muted ls-mt-2">The page you are looking for might have moved or does not exist in this workspace.</p>
        <div class="ls-flex ls-gap-3 ls-mt-5" style="justify-content:center; flex-wrap:wrap">
          <a routerLink="/" class="ls-btn ls-btn-primary"><ls-icon name="home" [size]="16" /> Return Home</a>
          <a routerLink="/courses" class="ls-btn ls-btn-secondary">Browse Courses</a>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .ls-nf-wrap { min-height: calc(100vh - 200px); display: flex; align-items: center; justify-content: center; padding: 48px 20px; }
      .ls-nf-card { max-width: 480px; width: 100%; padding: 44px 32px; text-align: center; }
      .ls-nf-code {
        font-family: var(--ls-font-display); font-size: 4rem; font-weight: 800; line-height: 1;
        background: linear-gradient(135deg, #1e1b4b, #2563eb); -webkit-background-clip: text; background-clip: text; color: transparent;
      }
      .ls-nf-card h1 { margin-top: 12px; font-size: 1.5rem; }
    `,
  ],
})
export class NotFoundPageComponent {}
