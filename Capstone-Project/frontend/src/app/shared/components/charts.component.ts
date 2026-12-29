import { Component, computed, input } from '@angular/core';

export interface ChartDataPoint {
  label: string;
  value: number;
  secondary?: number;
  color?: string;
}

@Component({
  selector: 'ls-bar-chart',
  standalone: true,
  template: `
    <div class="ls-chart-wrap" [style.height.px]="height()">
      <svg viewBox="0 0 600 220" preserveAspectRatio="none" class="ls-chart-svg">
        @for (line of gridLines; track line) {
          <line
            x1="36"
            [attr.y1]="line"
            x2="588"
            [attr.y2]="line"
            stroke="#e2e8f0"
            stroke-dasharray="4 4"
            stroke-width="1"
          />
        }
        @for (bar of bars(); track bar.label; let i = $index) {
          <g class="ls-bar-group">
            <rect
              [attr.x]="bar.x"
              [attr.y]="bar.y"
              [attr.width]="bar.w"
              [attr.height]="bar.h"
              rx="6"
              [attr.fill]="bar.color"
            />
            <text
              [attr.x]="bar.cx"
              y="206"
              text-anchor="middle"
              fill="#64748b"
              font-size="11"
              font-weight="500"
            >
              {{ bar.label }}
            </text>
            <text
              [attr.x]="bar.cx"
              [attr.y]="bar.y - 6"
              text-anchor="middle"
              fill="#334155"
              font-size="10.5"
              font-weight="700"
            >
              {{ bar.value }}{{ suffix() }}
            </text>
          </g>
        }
        @for (tick of yTicks(); track tick.y) {
          <text
            x="30"
            [attr.y]="tick.y + 4"
            text-anchor="end"
            fill="#94a3b8"
            font-size="10"
          >
            {{ tick.label }}
          </text>
        }
      </svg>
    </div>
  `,
  styles: [
    `
      .ls-chart-wrap {
        width: 100%;
        position: relative;
      }
      .ls-chart-svg {
        width: 100%;
        height: 100%;
        display: block;
      }
      .ls-bar-group rect {
        transition: opacity 150ms ease;
      }
      .ls-bar-group:hover rect {
        opacity: 0.85;
      }
    `,
  ],
})
export class BarChartComponent {
  readonly data = input.required<ChartDataPoint[]>();
  readonly height = input<number>(220);
  readonly color = input<string>('#3730a3');
  readonly suffix = input<string>('');

  readonly gridLines = [28, 70, 112, 154, 184];

  readonly maxValue = computed(() => {
    const m = Math.max(...this.data().map((d) => d.value), 1);
    return Math.ceil(m * 1.15);
  });

  readonly yTicks = computed(() => {
    const max = this.maxValue();
    return [
      { y: 28, label: `${max}` },
      { y: 106, label: `${Math.round(max / 2)}` },
      { y: 184, label: '0' },
    ];
  });

  readonly bars = computed(() => {
    const items = this.data();
    if (!items.length) return [];
    const chartWidth = 540;
    const startX = 44;
    const slot = chartWidth / items.length;
    const w = Math.min(44, Math.max(16, slot * 0.56));
    const max = this.maxValue();
    const base = 184;
    const plotH = 154;

    return items.map((d, idx) => {
      const h = Math.max(4, (d.value / max) * plotH);
      const cx = startX + idx * slot + slot / 2;
      return {
        label: d.label,
        value: d.value,
        x: cx - w / 2,
        y: base - h,
        w,
        h,
        cx,
        color: d.color ?? this.color(),
      };
    });
  });
}

@Component({
  selector: 'ls-line-chart',
  standalone: true,
  template: `
    <div class="ls-chart-wrap" [style.height.px]="height()">
      <svg viewBox="0 0 600 220" preserveAspectRatio="none" class="ls-chart-svg">
        <defs>
          <linearGradient [id]="gradId" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" [attr.stop-color]="color()" stop-opacity="0.22" />
            <stop offset="100%" [attr.stop-color]="color()" stop-opacity="0.01" />
          </linearGradient>
        </defs>
        @for (line of gridLines; track line) {
          <line x1="38" [attr.y1]="line" x2="586" [attr.y2]="line" stroke="#e2e8f0" stroke-dasharray="4 4" />
        }
        <path [attr.d]="areaPath()" [attr.fill]="'url(#' + gradId + ')'" />
        <path [attr.d]="linePath()" fill="none" [attr.stroke]="color()" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" />
        @for (pt of points(); track pt.label) {
          <circle [attr.cx]="pt.x" [attr.cy]="pt.y" r="4.5" fill="#ffffff" [attr.stroke]="color()" stroke-width="2.5" />
          <text [attr.x]="pt.x" y="206" text-anchor="middle" fill="#64748b" font-size="11" font-weight="500">{{ pt.label }}</text>
        }
        @for (tick of yTicks(); track tick.y) {
          <text x="32" [attr.y]="tick.y + 4" text-anchor="end" fill="#94a3b8" font-size="10">{{ tick.label }}</text>
        }
      </svg>
    </div>
  `,
  styles: [
    `
      .ls-chart-wrap { width: 100%; }
      .ls-chart-svg { width: 100%; height: 100%; display: block; }
    `,
  ],
})
export class LineChartComponent {
  readonly data = input.required<ChartDataPoint[]>();
  readonly height = input<number>(220);
  readonly color = input<string>('#2563eb');
  readonly gradId = `lsArea_${Math.random().toString(36).slice(2, 8)}`;
  readonly gridLines = [28, 80, 132, 184];

  readonly maxValue = computed(() => Math.ceil(Math.max(...this.data().map((d) => d.value), 1) * 1.15));

  readonly yTicks = computed(() => {
    const max = this.maxValue();
    return [
      { y: 28, label: `${max}` },
      { y: 106, label: `${Math.round(max / 2)}` },
      { y: 184, label: '0' },
    ];
  });

  readonly points = computed(() => {
    const items = this.data();
    if (!items.length) return [];
    const max = this.maxValue();
    const startX = 50;
    const width = 524;
    const step = items.length > 1 ? width / (items.length - 1) : 0;
    return items.map((d, idx) => ({
      label: d.label,
      value: d.value,
      x: startX + idx * step,
      y: 184 - (d.value / max) * 150,
    }));
  });

  readonly linePath = computed(() => {
    const pts = this.points();
    if (!pts.length) return '';
    return pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  });

  readonly areaPath = computed(() => {
    const pts = this.points();
    if (!pts.length) return '';
    const last = pts[pts.length - 1];
    return `${this.linePath()} L ${last.x.toFixed(1)} 184 L ${pts[0].x.toFixed(1)} 184 Z`;
  });
}

@Component({
  selector: 'ls-donut-chart',
  standalone: true,
  template: `
    <div class="ls-donut-layout">
      <div class="ls-donut-svg-wrap">
        <svg viewBox="0 0 180 180" width="164" height="164">
          <circle cx="90" cy="90" r="64" fill="none" stroke="#f1f5f9" stroke-width="20" />
          @for (seg of segments(); track seg.label) {
            <circle
              cx="90"
              cy="90"
              r="64"
              fill="none"
              [attr.stroke]="seg.color"
              stroke-width="20"
              [attr.stroke-dasharray]="seg.dashArray"
              [attr.stroke-dashoffset]="seg.offset"
              transform="rotate(-90 90 90)"
            />
          }
          <text x="90" y="86" text-anchor="middle" fill="#0f172a" font-size="22" font-weight="800">{{ centerValue() }}</text>
          <text x="90" y="106" text-anchor="middle" fill="#64748b" font-size="11" font-weight="500">{{ centerLabel() }}</text>
        </svg>
      </div>
      <div class="ls-donut-legend">
        @for (seg of segments(); track seg.label) {
          <div class="ls-legend-item">
            <span class="ls-legend-dot" [style.background]="seg.color"></span>
            <span class="ls-legend-label">{{ seg.label }}</span>
            <span class="ls-legend-val">{{ seg.value }}</span>
          </div>
        }
      </div>
    </div>
  `,
  styles: [
    `
      .ls-donut-layout {
        display: flex;
        align-items: center;
        gap: 24px;
        flex-wrap: wrap;
        justify-content: center;
      }
      .ls-donut-svg-wrap {
        flex-shrink: 0;
      }
      .ls-donut-legend {
        display: flex;
        flex-direction: column;
        gap: 10px;
        min-width: 150px;
        flex: 1;
      }
      .ls-legend-item {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 0.85rem;
      }
      .ls-legend-dot {
        width: 10px;
        height: 10px;
        border-radius: 3px;
        flex-shrink: 0;
      }
      .ls-legend-label {
        color: var(--ls-text-secondary);
        flex: 1;
      }
      .ls-legend-val {
        font-weight: 700;
        color: var(--ls-text-primary);
      }
    `,
  ],
})
export class DonutChartComponent {
  readonly data = input.required<ChartDataPoint[]>();
  readonly centerValue = input<string>('');
  readonly centerLabel = input<string>('Total');

  private readonly palette = ['#1e1b4b', '#3730a3', '#2563eb', '#6d28d9', '#0d9488', '#d97706'];
  private readonly circumference = 2 * Math.PI * 64;

  readonly segments = computed(() => {
    const items = this.data();
    const total = items.reduce((acc, d) => acc + d.value, 0) || 1;
    let cumulative = 0;
    return items.map((d, idx) => {
      const length = (d.value / total) * this.circumference;
      const offset = -cumulative;
      cumulative += length;
      return {
        label: d.label,
        value: d.value,
        color: d.color ?? this.palette[idx % this.palette.length],
        dashArray: `${length} ${this.circumference}`,
        offset,
      };
    });
  });
}
