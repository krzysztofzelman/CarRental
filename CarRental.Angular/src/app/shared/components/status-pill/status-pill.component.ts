import { Component, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { AppIconComponent } from '../icon/app-icon.component';

@Component({
  selector: 'app-status-pill',
  imports: [TranslocoDirective, AppIconComponent],
  template: `
    <ng-container *transloco="let t">
      <span
        class="status-pill"
        [class.status-pill--available]="available()"
        [class.status-pill--unavailable]="!available()"
      >
        <app-icon [name]="available() ? 'check' : 'x'" [size]="14" [strokeWidth]="2.2" />
        {{ available() ? t('common.available') : t('common.unavailable') }}
      </span>
    </ng-container>
  `,
  styles: `
    .status-pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 4px 10px 4px 8px;
      border-radius: 999px;
      font-size: 0.78rem;
      font-weight: 600;
      line-height: 1.2;
      white-space: nowrap;
    }

    .status-pill--available {
      background: var(--app-success-bg);
      color: var(--app-success-text);
    }

    .status-pill--unavailable {
      background: var(--app-danger-bg);
      color: var(--app-danger-text);
    }
  `,
})
export class StatusPillComponent {
  readonly available = input.required<boolean>();
}
