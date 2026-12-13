import { Component, input } from '@angular/core';
import { AppIconComponent, IconName } from '../icon/app-icon.component';

@Component({
  selector: 'app-empty-state',
  imports: [AppIconComponent],
  template: `
    <div class="empty-state">
      <span class="empty-state__icon">
        <app-icon [name]="icon()" [size]="26" />
      </span>
      <h3>{{ title() }}</h3>
      <p>{{ message() }}</p>
      <ng-content />
    </div>
  `,
  styles: `
    .empty-state {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      padding: 44px 24px;
      gap: 6px;
      color: var(--app-text-muted);
    }

    .empty-state__icon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 52px;
      height: 52px;
      border-radius: 14px;
      background: var(--app-primary-soft);
      color: var(--app-primary);
      margin-bottom: 6px;
    }

    h3 {
      margin: 0;
      color: var(--app-text);
      font-size: 1rem;
      font-weight: 650;
    }

    p {
      margin: 0;
      max-width: 52ch;
      font-size: 0.9rem;
      line-height: 1.55;
    }
  `,
})
export class EmptyStateComponent {
  readonly icon = input<IconName>('info');
  readonly title = input.required<string>();
  readonly message = input('');
}
