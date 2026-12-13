import { Component, computed, input, output } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { apiErrorMessage, ApiError } from '../../../core/api/api-error';
import { AppIconComponent } from '../icon/app-icon.component';

@Component({
  selector: 'app-error-state',
  imports: [TranslocoDirective, AppIconComponent],
  template: `
    <ng-container *transloco="let t">
      <div class="error-state" role="alert">
        <span class="error-state__icon">
          <app-icon name="alert" [size]="24" />
        </span>
        <div class="error-state__body">
          <h3>{{ t(titleKey()) }}</h3>
          <p>{{ t(message().key, message().params ?? {}) }}</p>
        </div>
        @if (showRetry()) {
          <button type="button" class="error-state__retry" (click)="retry.emit()">
            <app-icon name="refresh" [size]="16" />
            {{ t(retryLabelKey()) }}
          </button>
        }
      </div>
    </ng-container>
  `,
  styles: `
    .error-state {
      display: flex;
      align-items: flex-start;
      gap: 14px;
      padding: 20px;
      border: 1px solid var(--app-danger-border);
      border-radius: var(--app-radius-sm);
      background: var(--app-danger-bg);
      color: var(--app-danger-text);
    }

    .error-state__icon {
      flex: none;
      display: inline-flex;
      margin-top: 1px;
    }

    .error-state__body {
      flex: 1;
      min-width: 0;
    }

    h3 {
      margin: 0 0 4px;
      font-size: 0.95rem;
      font-weight: 650;
    }

    p {
      margin: 0;
      font-size: 0.88rem;
      line-height: 1.5;
      overflow-wrap: anywhere;
    }

    .error-state__retry {
      flex: none;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      border: 1px solid currentColor;
      background: transparent;
      color: inherit;
      font: inherit;
      font-size: 0.82rem;
      font-weight: 600;
      padding: 7px 12px;
      border-radius: 8px;
      cursor: pointer;
      transition:
        background-color 0.15s ease,
        transform 0.15s ease;
    }

    .error-state__retry:hover {
      background: rgb(185 28 28 / 0.08);
    }

    .error-state__retry:active {
      transform: translateY(1px);
    }

    @media (max-width: 560px) {
      .error-state {
        flex-wrap: wrap;
      }

      .error-state__retry {
        margin-left: 38px;
      }
    }
  `,
})
export class ErrorStateComponent {
  readonly error = input<ApiError | null>(null);
  readonly titleKey = input('errors.title');
  readonly messageKey = input<string | null>(null);
  readonly retryLabelKey = input('common.retry');
  readonly showRetry = input(true);

  readonly retry = output<void>();

  readonly message = computed(() => {
    const override = this.messageKey();
    if (override !== null) {
      return { key: override };
    }
    const error = this.error();
    return error === null ? { key: 'errors.unknown' } : apiErrorMessage(error);
  });
}
