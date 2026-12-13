import { Component, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { AppIconComponent } from '../../shared/components/icon/app-icon.component';

@Component({
  selector: 'app-coming-soon-page',
  imports: [MatButtonModule, RouterLink, TranslocoDirective, AppIconComponent],
  template: `
    <ng-container *transloco="let t">
      <div class="page-load">
        <section class="soon surface-card">
          <span class="soon__badge">{{ t('comingSoon.eyebrow') }}</span>
          <span class="soon__icon">
            <app-icon name="calendar" [size]="30" />
          </span>
          <h1>{{ t('comingSoon.title', { section: t(comingSoonSection()) }) }}</h1>
          <p>{{ t('comingSoon.message', { section: t(comingSoonSection()) }) }}</p>
          <p class="soon__note">{{ t('comingSoon.note') }}</p>
          <a mat-stroked-button routerLink="/dashboard">
            <span class="button-content">
              <app-icon name="arrow-left" [size]="16" />
              {{ t('comingSoon.back') }}
            </span>
          </a>
        </section>
      </div>
    </ng-container>
  `,
  styles: `
    .soon {
      max-width: 640px;
      margin: 40px auto;
      padding: 44px 36px;
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
    }

    .soon__badge {
      font-size: 0.68rem;
      font-weight: 700;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: var(--app-primary);
      background: var(--app-primary-soft);
      padding: 4px 10px;
      border-radius: 999px;
    }

    .soon__icon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 64px;
      height: 64px;
      margin: 18px 0 4px;
      border-radius: 18px;
      background: var(--app-card-subtle);
      border: 1px solid var(--app-border);
      color: var(--app-text-muted);
    }

    h1 {
      margin: 8px 0 0;
      font-size: 1.4rem;
      font-weight: 700;
      letter-spacing: -0.02em;
      color: var(--app-text);
    }

    p {
      margin: 10px 0 0;
      max-width: 52ch;
      font-size: 0.92rem;
      line-height: 1.6;
      color: var(--app-text-muted);
    }

    .soon__note {
      font-size: 0.82rem;
    }

    a {
      margin-top: 22px;
    }

    .button-content {
      display: inline-flex;
      align-items: center;
      gap: 7px;
    }

    @media (max-width: 600px) {
      .soon {
        margin: 16px auto;
        padding: 32px 20px;
      }
    }
  `,
})
export class ComingSoonPageComponent {
  readonly comingSoonSection = input('nav.rentals');
}
