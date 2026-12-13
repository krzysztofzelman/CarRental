import { Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';

@Component({
  selector: 'app-not-found-page',
  imports: [MatButtonModule, RouterLink, TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
      <div class="page-load">
        <section class="not-found surface-card">
          <span class="not-found__code">404</span>
          <h1>{{ t('common.notFoundTitle') }}</h1>
          <p>{{ t('common.notFoundMessage') }}</p>
          <a mat-flat-button color="primary" routerLink="/dashboard">
            {{ t('common.backToDashboard') }}
          </a>
        </section>
      </div>
    </ng-container>
  `,
  styles: `
    .not-found {
      max-width: 560px;
      margin: 48px auto;
      padding: 48px 32px;
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
    }

    .not-found__code {
      font-size: 3rem;
      font-weight: 800;
      letter-spacing: -0.04em;
      line-height: 1;
      color: var(--app-primary);
    }

    h1 {
      margin: 14px 0 0;
      font-size: 1.3rem;
      color: var(--app-text);
    }

    p {
      margin: 8px 0 22px;
      color: var(--app-text-muted);
      font-size: 0.92rem;
    }
  `,
})
export class NotFoundPageComponent {}
