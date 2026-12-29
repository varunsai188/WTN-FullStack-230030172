import { Component, input } from '@angular/core';

@Component({
  selector: 'ls-brand-logo',
  standalone: true,
  template: `
    <div class="ls-logo" [class.ls-logo-light]="variant() === 'light'">
      <span class="ls-logo-mark" aria-hidden="true">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
          <path
            d="M12 3L2 8.2L12 13.4L22 8.2L12 3Z"
            fill="currentColor"
            fill-opacity="0.95"
          />
          <path
            d="M5.5 11.4V16.1C5.5 17.8 8.4 19.6 12 19.6C15.6 19.6 18.5 17.8 18.5 16.1V11.4L12 14.8L5.5 11.4Z"
            fill="currentColor"
            fill-opacity="0.7"
          />
          <circle cx="19.5" cy="14" r="1.6" fill="#60A5FA" />
        </svg>
      </span>
      <span class="ls-logo-text">
        <span class="ls-logo-name">Learn<span>Sphere</span></span>
        @if (showTagline()) {
          <span class="ls-logo-tag">Learn. Grow. Achieve.</span>
        }
      </span>
    </div>
  `,
  styles: [
    `
      .ls-logo {
        display: inline-flex;
        align-items: center;
        gap: 10px;
        user-select: none;
      }
      .ls-logo-mark {
        width: 38px;
        height: 38px;
        border-radius: 10px;
        background: linear-gradient(135deg, #1e1b4b 0%, #3730a3 60%, #2563eb 100%);
        color: #ffffff;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 4px 12px rgba(30, 27, 75, 0.24);
      }
      .ls-logo-text {
        display: flex;
        flex-direction: column;
        line-height: 1.1;
      }
      .ls-logo-name {
        font-family: var(--ls-font-display);
        font-size: 1.16rem;
        font-weight: 800;
        color: #0f172a;
        letter-spacing: -0.025em;
      }
      .ls-logo-name span {
        color: #3730a3;
      }
      .ls-logo-tag {
        font-size: 0.68rem;
        font-weight: 500;
        color: #64748b;
        margin-top: 2px;
        letter-spacing: 0.01em;
      }
      .ls-logo-light .ls-logo-name {
        color: #ffffff;
      }
      .ls-logo-light .ls-logo-name span {
        color: #93c5fd;
      }
      .ls-logo-light .ls-logo-tag {
        color: #cbd5e1;
      }
    `,
  ],
})
export class BrandLogoComponent {
  readonly variant = input<'dark' | 'light'>('dark');
  readonly showTagline = input<boolean>(false);
}
