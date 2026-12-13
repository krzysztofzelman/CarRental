import { DOCUMENT } from '@angular/common';
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';

export type AppLanguage = 'en' | 'pl';

const STORAGE_KEY = 'carrental.language';
const AVAILABLE_LANGUAGES: readonly AppLanguage[] = ['en', 'pl'];

@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly transloco = inject(TranslocoService);
  private readonly document = inject(DOCUMENT);

  readonly language = signal<AppLanguage>(readInitialLanguage(this.document));
  readonly locale = computed(() => (this.language() === 'pl' ? 'pl-PL' : 'en-US'));

  constructor() {
    effect(() => {
      const language = this.language();
      this.transloco.setActiveLang(language);
      this.document.documentElement.lang = language;
      try {
        this.document.defaultView?.localStorage.setItem(STORAGE_KEY, language);
      } catch {
        // Storage can be blocked; the in-memory preference still works.
      }
    });
  }

  setLanguage(language: AppLanguage): void {
    this.language.set(language);
  }

  toggle(): void {
    this.language.update((current) => (current === 'en' ? 'pl' : 'en'));
  }
}

function readInitialLanguage(document: Document): AppLanguage {
  try {
    const stored = document.defaultView?.localStorage.getItem(STORAGE_KEY);
    if (typeof stored === 'string' && isAppLanguage(stored)) {
      return stored;
    }
  } catch {
    // Ignore unavailable storage.
  }
  return 'en';
}

function isAppLanguage(value: string): value is AppLanguage {
  return (AVAILABLE_LANGUAGES as readonly string[]).includes(value);
}
