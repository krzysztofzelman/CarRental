import { Component, inject, input, output } from '@angular/core';
import { MatTooltipModule } from '@angular/material/tooltip';
import { TranslocoDirective } from '@jsverse/transloco';
import { AppLanguage, LanguageService } from '../../core/i18n/language.service';
import { ThemeService } from '../../core/theme/theme.service';
import { AppIconComponent } from '../../shared/components/icon/app-icon.component';

@Component({
  selector: 'app-topbar',
  imports: [TranslocoDirective, MatTooltipModule, AppIconComponent],
  templateUrl: './topbar.component.html',
  styleUrl: './topbar.component.scss',
})
export class TopbarComponent {
  readonly sectionTitleKey = input.required<string>();
  readonly isMobile = input(false);

  readonly menuClick = output<void>();

  readonly language = inject(LanguageService);
  readonly theme = inject(ThemeService);

  setLanguage(language: AppLanguage): void {
    this.language.setLanguage(language);
  }
}
