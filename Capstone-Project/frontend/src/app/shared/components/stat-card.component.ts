import { Component, input } from '@angular/core';
import { IconComponent } from './icon.component';

@Component({
  selector: 'ls-stat-card',
  standalone: true,
  imports: [IconComponent],
  template: `
    <div class="ls-stat-card ls-card">
      <div class="ls-stat-top">
        <span class="ls-stat-label">{{ label() }}</span>
        <span class="ls-stat-icon" [class]="'tone-' + tone()">
          <ls-icon [name]="icon()" [size]="18" />
        </span>
      </div>
      <div class="ls-stat-value">{{ value() }}</div>
      @if (hint() || trend()) {
        <div class="ls-stat-meta">
          @if (trend()) {
            <span class="ls-stat-trend" [class.negative]="trendNegative()">
              {{ trend() }}
            </span>
          }
          @if (hint()) {
            <span class="ls-stat-hint">{{ hint() }}</span>
          }
        </div>
      }
    </div>
  `,
  styles: [
    `
      .ls-stat-card {
        padding: 20px;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .ls-stat-card:hover {
        border-color: var(--ls-border-strong);
        box-shadow: var(--ls-shadow-sm);
      }
      .ls-stat-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }
      .ls-stat-label {
        font-size: 0.84rem;
        font-weight: 600;
        color: var(--ls-text-muted);
      }
      .ls-stat-icon {
        width: 38px;
        height: 38px;
        border-radius: 10px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }
      .tone-indigo { background: #eef2ff; color: #3730a3; }
      .tone-blue { background: #eff6ff; color: #2563eb; }
      .tone-violet { background: #f5f3ff; color: #6d28d9; }
      .tone-success { background: #ecfdf5; color: #059669; }
      .tone-warning { background: #fffbeb; color: #d97706; }
      .ls-stat-value {
        font-family: var(--ls-font-display);
        font-size: 1.75rem;
        font-weight: 800;
        color: var(--ls-text-primary);
        letter-spacing: -0.03em;
        line-height: 1.15;
      }
      .ls-stat-meta {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
        font-size: 0.79rem;
      }
      .ls-stat-trend {
        font-weight: 700;
        color: #059669;
        background: #ecfdf5;
        padding: 2px 7px;
        border-radius: 999px;
      }
      .ls-stat-trend.negative {
        color: #dc2626;
        background: #fef2f2;
      }
      .ls-stat-hint {
        color: var(--ls-text-muted);
      }
    `,
  ],
})
export class StatCardComponent {
  readonly label = input.required<string>();
  readonly value = input.required<string | number>();
  readonly icon = input<string>('bar-chart');
  readonly tone = input<'indigo' | 'blue' | 'violet' | 'success' | 'warning'>('indigo');
  readonly trend = input<string>('');
  readonly trendNegative = input<boolean>(false);
  readonly hint = input<string>('');
}
