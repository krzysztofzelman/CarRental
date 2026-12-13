import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { TranslocoDirective } from '@jsverse/transloco';
import { ApiError } from '../../../../core/api/api-error';
import {
  decimalInputIsExact,
  formatDecimalInput,
  parseDecimalInput,
} from '../../../../core/formatting/decimal';
import { LanguageService } from '../../../../core/i18n/language.service';
import { Car, CarInput } from '../../../../core/models/car';
import { AppIconComponent } from '../../../../shared/components/icon/app-icon.component';
import { ErrorStateComponent } from '../../../../shared/components/error-state/error-state.component';
import { positivePrice, trimmedRequired } from '../../data/car-form.validators';
import { VehiclesStore } from '../../data/vehicles.store';

export interface CarFormDialogData {
  car?: Car;
  store: VehiclesStore;
}

export interface CarFormDialogResult {
  car: Car;
  mode: 'create' | 'update';
}

type Verification = 'applied' | 'changed' | 'missing' | 'found' | 'none';

@Component({
  selector: 'app-car-form-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatSlideToggleModule,
    MatProgressSpinnerModule,
    TranslocoDirective,
    AppIconComponent,
    ErrorStateComponent,
  ],
  templateUrl: './car-form-dialog.component.html',
  styleUrl: './car-form-dialog.component.scss',
})
export class CarFormDialogComponent {
  private readonly dialogRef =
    inject<MatDialogRef<CarFormDialogComponent, CarFormDialogResult>>(MatDialogRef);
  private readonly language = inject(LanguageService);
  private readonly formBuilder = inject(NonNullableFormBuilder);

  readonly data = inject<CarFormDialogData>(MAT_DIALOG_DATA);
  private readonly store = this.data.store;
  readonly locale = this.language.locale;
  readonly isEdit = this.data.car !== undefined;

  readonly submitting = signal(false);
  readonly error = signal<ApiError | null>(null);
  /** The write may have reached the API even though no confirmation arrived. */
  readonly unconfirmed = signal(false);
  /** The vehicle no longer exists; keep the content but never save it again. */
  readonly missing = signal(false);
  readonly checking = signal(false);
  readonly verification = signal<Verification | null>(null);
  readonly precisionWarning = signal(false);

  readonly form = this.formBuilder.group({
    brand: [this.data.car?.brand ?? '', [trimmedRequired]],
    model: [this.data.car?.model ?? '', [trimmedRequired]],
    dailyPrice: [
      this.data.car ? formatDecimalInput(this.data.car.dailyPrice, this.locale()) : '',
      [positivePrice],
    ],
    isAvailable: [this.data.car?.isAvailable ?? true],
  });

  readonly canSubmit = computed(
    () => !this.submitting() && !this.unconfirmed() && !this.missing(),
  );

  readonly noticeTitleKey = computed(() => {
    if (this.missing() || this.verification() === 'missing') {
      return 'vehicles.goneTitle';
    }
    return 'vehicles.writeUnconfirmedTitle';
  });

  readonly noticeMessageKey = computed<string | null>(() => {
    if (this.missing() || this.verification() === 'missing') {
      return 'vehicles.goneMessage';
    }
    switch (this.verification()) {
      case 'changed':
        return 'vehicles.verifyChanged';
      case 'found':
        return 'vehicles.verifyFound';
      case 'none':
        return 'vehicles.verifyNotFound';
      default:
        break;
    }
    if (this.unconfirmed()) {
      return this.isEdit ? 'vehicles.writeUnconfirmedUpdate' : 'vehicles.writeUnconfirmedCreate';
    }
    return null;
  });

  private attemptedInput: CarInput | null = null;

  constructor() {
    this.form.controls.dailyPrice.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((value) => this.refreshPrecisionWarning(value));
    this.refreshPrecisionWarning(this.form.controls.dailyPrice.value);
  }

  async submit(): Promise<void> {
    if (!this.canSubmit()) {
      return;
    }

    this.form.markAllAsTouched();
    if (this.form.invalid) {
      return;
    }

    const raw = this.form.getRawValue();
    const dailyPrice = this.resolvePrice(raw.dailyPrice);
    if (dailyPrice === null) {
      this.form.controls.dailyPrice.markAsTouched();
      return;
    }

    const input: CarInput = {
      brand: raw.brand.trim(),
      model: raw.model.trim(),
      dailyPrice,
      isAvailable: raw.isAvailable,
    };
    this.attemptedInput = input;

    this.submitting.set(true);
    this.error.set(null);
    this.form.disable();
    this.dialogRef.disableClose = true;

    try {
      const car = this.data.car
        ? await this.store.update(this.data.car.id, input)
        : await this.store.create(input);
      this.dialogRef.close({ car, mode: this.data.car ? 'update' : 'create' });
    } catch (error: unknown) {
      const apiError = error instanceof ApiError ? error : new ApiError('unknown');
      this.submitting.set(false);
      this.dialogRef.disableClose = false;

      if (this.isEdit && apiError.isNotFound) {
        // Preserve what the user typed, but this record cannot be saved.
        this.missing.set(true);
        return;
      }

      this.form.enable();
      if (apiError.isWriteOutcomeUnknown) {
        this.unconfirmed.set(true);
      } else {
        this.error.set(apiError);
      }
    }
  }

  async checkOutcome(): Promise<void> {
    if (this.checking() || this.missing()) {
      return;
    }

    this.checking.set(true);
    this.error.set(null);
    this.verification.set(null);

    try {
      if (this.isEdit && this.data.car) {
        const car = await this.store.verifyCar(this.data.car.id);
        if (car === null) {
          this.verification.set('missing');
          this.unconfirmed.set(false);
          this.missing.set(true);
          this.store.refresh();
          return;
        }
        if (this.attemptedInput !== null && this.matches(car, this.attemptedInput)) {
          this.dialogRef.close({ car, mode: 'update' });
          return;
        }
        // PUT is idempotent, so an explicit retry is safe after a mismatch.
        this.verification.set('changed');
        this.unconfirmed.set(false);
        return;
      }

      const matches =
        this.attemptedInput === null
          ? []
          : await this.store.findMatchingCars(this.attemptedInput);
      this.verification.set(matches.length > 0 ? 'found' : 'none');
    } catch (error: unknown) {
      this.error.set(error instanceof ApiError ? error : new ApiError('unknown'));
    } finally {
      this.checking.set(false);
    }
  }

  cancel(): void {
    if (!this.submitting()) {
      this.dialogRef.close();
    }
  }

  private resolvePrice(text: string): number | null {
    const original = this.data.car?.dailyPrice ?? null;
    if (original !== null && text === formatDecimalInput(original, this.locale())) {
      // The user did not touch the price, so send back the exact stored number
      // instead of a value rebuilt from the text field.
      return original;
    }
    const parsed = parseDecimalInput(text);
    return parsed !== null && parsed > 0 ? parsed : null;
  }

  private refreshPrecisionWarning(text: string): void {
    const parsed = parseDecimalInput(text);
    this.precisionWarning.set(parsed !== null && !decimalInputIsExact(text, parsed));
  }

  private matches(car: Car, input: CarInput): boolean {
    return (
      car.brand === input.brand &&
      car.model === input.model &&
      car.dailyPrice === input.dailyPrice &&
      car.isAvailable === input.isAvailable
    );
  }
}
