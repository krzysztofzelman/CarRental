import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { TranslocoDirective } from '@jsverse/transloco';
import { finalize, takeUntil } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiError } from '../../core/api/api-error';
import { CarsApiService } from '../../core/api/cars-api.service';
import { API_BASE_URL } from '../../core/config/api.config';
import { formatDecimalInput, parseDecimalInput } from '../../core/formatting/decimal';
import { LanguageService } from '../../core/i18n/language.service';
import { Car } from '../../core/models/car';
import { ErrorStateComponent } from '../../shared/components/error-state/error-state.component';
import { AppIconComponent } from '../../shared/components/icon/app-icon.component';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { StatusPillComponent } from '../../shared/components/status-pill/status-pill.component';
import { NumberFormatPipe } from '../../shared/pipes/number-format.pipe';
import { PlnPipe } from '../../shared/pipes/pln.pipe';
import { positivePrice } from '../vehicles/data/car-form.validators';

const upfrontFields = ['deposit', 'initialPayment'] as const;
const pricingFields = [
  ...upfrontFields,
  'price',
  'discountPercentage',
  'discountAmount',
  'priceAfterDiscount',
  'lateFee',
  'finalPrice',
] as const;
type PricingResponse = Record<(typeof pricingFields)[number], number>;

interface Quote {
  dailyPrice: number;
  days: number;
  lateDays: number;
  amounts: PricingResponse;
}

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
    MatProgressSpinnerModule,
    MatSelectModule,
    TranslocoDirective,
    AppIconComponent,
    ErrorStateComponent,
    PageHeaderComponent,
    StatusPillComponent,
    NumberFormatPipe,
    PlnPipe,
  ],
  templateUrl: './rentals-page.component.html',
  styleUrl: './rentals-page.component.scss',
})
export class RentalsPageComponent {
  private readonly http = inject(HttpClient);
  private readonly carsApi = inject(CarsApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly url = `${inject(API_BASE_URL).replace(/\/+$/, '')}/Pricing`;

  readonly locale = inject(LanguageService).locale;
  readonly upfrontFields = upfrontFields;
  readonly fleetMode = signal(true);
  readonly cars = signal<Car[]>([]);
  readonly loadingCars = signal(false);
  readonly carsError = signal<ApiError | null>(null);
  readonly hasAvailableCars = computed(() => this.cars().some((car) => car.isAvailable));
  readonly form = new FormGroup({
    car: new FormControl<Car | null>(null, Validators.required),
    dailyPrice: new FormControl(
      { value: '', disabled: true },
      {
        nonNullable: true,
        validators: positivePrice,
      },
    ),
    days: new FormControl('', { nonNullable: true, validators: dayValidators(1) }),
    lateDays: new FormControl('0', { nonNullable: true, validators: dayValidators(0) }),
  });
  readonly pending = signal(false);
  readonly result = signal<Quote | null>(null);
  readonly formatDecimalInput = formatDecimalInput;
  readonly errorKey = signal('');

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      this.result.set(null);
      this.errorKey.set('');
    });
    this.loadCars();
  }

  loadCars(): void {
    if (this.loadingCars()) return;

    this.form.controls.car.reset();
    this.cars.set([]);
    this.carsError.set(null);
    this.loadingCars.set(true);
    this.carsApi
      .getCars()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingCars.set(false)),
      )
      .subscribe({
        next: (cars) => this.cars.set(cars),
        error: (error: ApiError) => this.carsError.set(error),
      });
  }

  setFleetMode(fleet: boolean): void {
    this.fleetMode.set(fleet);
    const { car, dailyPrice } = this.form.controls;
    const [active, inactive] = fleet ? [car, dailyPrice] : [dailyPrice, car];
    inactive.disable({ emitEvent: false });
    active.enable();
  }

  calculate(): void {
    if (this.form.invalid || this.pending()) {
      return;
    }

    // Disabled controls retain the other mode's input but are excluded from form.value.
    const { car, dailyPrice, days, lateDays } = this.form.value;
    const rate = car?.isAvailable ? car.dailyPrice : parseDecimalInput(dailyPrice ?? '');
    if (rate === null) return;

    const body = {
      dailyPrice: rate,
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
            this.result.set({ ...body, amounts: result });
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
