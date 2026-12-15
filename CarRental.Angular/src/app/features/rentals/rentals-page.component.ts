import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslocoDirective } from '@jsverse/transloco';
import { finalize, takeUntil } from 'rxjs';
import { environment } from '../../../environments/environment';
import { API_BASE_URL } from '../../core/config/api.config';
import { parseDecimalInput } from '../../core/formatting/decimal';
import { LanguageService } from '../../core/i18n/language.service';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { PlnPipe } from '../../shared/pipes/pln.pipe';
import { positivePrice } from '../vehicles/data/car-form.validators';

const pricingFields = ['price', 'deposit', 'initialPayment', 'lateFee', 'finalPrice'] as const;
type PricingResponse = Record<(typeof pricingFields)[number], number>;

function dayValidators(minimum: number) {
  return [
    Validators.required,
    Validators.pattern(/^\d+$/),
    Validators.min(minimum),
    Validators.max(2147483647),
  ];
}

@Component({
  selector: 'app-rentals-page',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    TranslocoDirective,
    PageHeaderComponent,
    PlnPipe,
  ],
  templateUrl: './rentals-page.component.html',
  styleUrl: './rentals-page.component.scss',
})
export class RentalsPageComponent {
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);
  private readonly url = `${inject(API_BASE_URL).replace(/\/+$/, '')}/Pricing`;

  readonly locale = inject(LanguageService).locale;
  readonly fields = pricingFields;
  readonly form = new FormGroup({
    dailyPrice: new FormControl('', { nonNullable: true, validators: positivePrice }),
    days: new FormControl('', { nonNullable: true, validators: dayValidators(1) }),
    lateDays: new FormControl('0', { nonNullable: true, validators: dayValidators(0) }),
  });
  readonly pending = signal(false);
  readonly result = signal<PricingResponse | null>(null);
  readonly errorKey = signal('');

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      this.result.set(null);
      this.errorKey.set('');
    });
  }

  calculate(): void {
    if (this.form.invalid || this.pending()) {
      return;
    }

    const { dailyPrice, days, lateDays } = this.form.getRawValue();
    const body = {
      dailyPrice: parseDecimalInput(dailyPrice),
      days: Number(days),
      lateDays: Number(lateDays),
    };
    this.pending.set(true);
    this.result.set(null);
    this.errorKey.set('');

    this.http
      .post<PricingResponse>(this.url, body, { timeout: environment.requestTimeoutMs })
      .pipe(
        takeUntil(this.form.valueChanges),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.pending.set(false)),
      )
      .subscribe({
        next: (result) => {
          if (pricingFields.every((field) => Number.isFinite(result?.[field]))) {
            this.result.set(result);
          } else {
            this.errorKey.set('pricing.error');
          }
        },
        error: (error: HttpErrorResponse) => {
          this.errorKey.set(error.status === 400 ? 'pricing.invalidValues' : 'pricing.error');
        },
      });
  }
}
