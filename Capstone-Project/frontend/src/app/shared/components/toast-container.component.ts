import { Component, inject } from '@angular/core';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from './icon.component';

@Component({
  selector: 'ls-toast-container',
  standalone: true,
  imports: [IconComponent],
  template: `
    <div class="ls-toast-stack" role="status" aria-live="polite">
      @for (toast of toastService.toasts(); track toast.id) {
        <div class="ls-toast" [class]="'ls-toast-' + toast.type">
          <ls-icon
            [name]="
              toast.type === 'success'
                ? 'check-circle'
                : toast.type === 'error'
                  ? 'x-circle'
                  : toast.type === 'warning'
                    ? 'alert-circle'
                    : 'info'
            "
            [size]="18"
          />
          <div class="ls-toast-body">
            <div class="ls-toast-title">{{ toast.title }}</div>
            @if (toast.message) {
              <div class="ls-toast-msg">{{ toast.message }}</div>
            }
          </div>
          <button type="button" class="ls-toast-close" (click)="toastService.dismiss(toast.id)" aria-label="Dismiss">
            <ls-icon name="x" [size]="15" />
          </button>
        </div>
      }
    </div>
  `,
  styles: [
    `
      .ls-toast-stack {
        position: fixed;
        right: 20px;
        bottom: 20px;
        z-index: 2000;
        display: flex;
        flex-direction: column;
        gap: 10px;
        max-width: 380px;
        width: calc(100vw - 40px);
        pointer-events: none;
      }
      .ls-toast {
        pointer-events: auto;
        display: flex;
        align-items: flex-start;
        gap: 10px;
        padding: 13px 14px;
        border-radius: 12px;
        background: #ffffff;
        border: 1px solid var(--ls-border);
        box-shadow: var(--ls-shadow-lg);
        animation: lsSlideUp 180ms ease;
      }
      .ls-toast-success { border-left: 4px solid #059669; color: #059669; }
      .ls-toast-error { border-left: 4px solid #dc2626; color: #dc2626; }
      .ls-toast-warning { border-left: 4px solid #d97706; color: #d97706; }
      .ls-toast-info { border-left: 4px solid #2563eb; color: #2563eb; }
      .ls-toast-body { flex: 1; }
      .ls-toast-title { font-size: 0.87rem; font-weight: 700; color: var(--ls-text-primary); }
      .ls-toast-msg { font-size: 0.8rem; color: var(--ls-text-muted); margin-top: 2px; line-height: 1.35; }
      .ls-toast-close {
        border: none;
        background: transparent;
        color: var(--ls-text-subtle);
        cursor: pointer;
        padding: 2px;
      }
      .ls-toast-close:hover { color: var(--ls-text-primary); }
    `,
  ],
})
export class ToastContainerComponent {
  readonly toastService = inject(ToastService);
}
