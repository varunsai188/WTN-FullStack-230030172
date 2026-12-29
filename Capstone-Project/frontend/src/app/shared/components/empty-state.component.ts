import { Component, input, output } from '@angular/core';
import { IconComponent } from './icon.component';

@Component({
  selector: 'ls-empty-state',
  standalone: true,
  imports: [IconComponent],
  template: `
    <div class="ls-empty">
      <div class="ls-empty-icon">
        <ls-icon [name]="icon()" [size]="26" />
      </div>
      <h3 class="ls-empty-title">{{ title() }}</h3>
      <p class="ls-empty-desc">{{ description() }}</p>
      @if (actionLabel()) {
        <button type="button" class="ls-btn ls-btn-primary ls-btn-sm ls-mt-4" (click)="action.emit()">
          {{ actionLabel() }}
        </button>
      }
    </div>
  `,
  styles: [
    `
      .ls-empty {
        padding: 48px 24px;
        text-align: center;
        display: flex;
        flex-direction: column;
        align-items: center;
      }
      .ls-empty-icon {
        width: 56px;
        height: 56px;
        border-radius: 16px;
        background: var(--ls-indigo-50);
        color: var(--ls-indigo-700);
        display: flex;
        align-items: center;
        justify-content: center;
        margin-bottom: 14px;
      }
      .ls-empty-title {
        font-size: 1.05rem;
        font-weight: 700;
        color: var(--ls-text-primary);
      }
      .ls-empty-desc {
        margin-top: 6px;
        font-size: 0.88rem;
        color: var(--ls-text-muted);
        max-width: 380px;
      }
    `,
  ],
})
export class EmptyStateComponent {
  readonly icon = input<string>('folder');
  readonly title = input.required<string>();
  readonly description = input<string>('Try adjusting your filters or check back soon.');
  readonly actionLabel = input<string>('');
  readonly action = output<void>();
}
