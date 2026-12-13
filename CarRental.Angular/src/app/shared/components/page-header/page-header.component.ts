import { Component, input } from '@angular/core';

@Component({
  selector: 'app-page-header',
  template: `
    <header class="page-header">
      <div class="page-header__text">
        <h1>{{ title() }}</h1>
        @if (subtitle()) {
          <p>{{ subtitle() }}</p>
        }
      </div>
      <div class="page-header__actions">
        <ng-content />
      </div>
    </header>
  `,
  styles: `
    .page-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 20px;
      margin-bottom: 24px;
    }

    .page-header__text {
      min-width: 0;
    }

    h1 {
      margin: 0;
      font-size: clamp(1.45rem, 1.2rem + 0.7vw, 1.85rem);
      font-weight: 700;
      letter-spacing: -0.02em;
      color: var(--app-text);
    }

    p {
      margin: 6px 0 0;
      max-width: 72ch;
      color: var(--app-text-muted);
      font-size: 0.925rem;
      line-height: 1.55;
      overflow-wrap: anywhere;
    }

    .page-header__actions {
      display: flex;
      align-items: center;
      gap: 10px;
      flex: none;
    }

    @media (max-width: 640px) {
      .page-header {
        flex-direction: column;
        align-items: stretch;
        gap: 14px;
      }

      .page-header__actions {
        width: 100%;
      }
    }
  `,
})
export class PageHeaderComponent {
  readonly title = input.required<string>();
  readonly subtitle = input('');
}
