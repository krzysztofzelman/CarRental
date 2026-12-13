import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { TranslocoDirective } from '@jsverse/transloco';
import { BehaviorSubject, catchError, map, of, switchMap, tap } from 'rxjs';
import { ApiError } from '../../../../core/api/api-error';
import { CarsApiService } from '../../../../core/api/cars-api.service';
import { LanguageService } from '../../../../core/i18n/language.service';
import { Car } from '../../../../core/models/car';
import { AppIconComponent } from '../../../../shared/components/icon/app-icon.component';
import { ErrorStateComponent } from '../../../../shared/components/error-state/error-state.component';
import { StatusPillComponent } from '../../../../shared/components/status-pill/status-pill.component';
import { PlnPipe } from '../../../../shared/pipes/pln.pipe';

export interface CarDetailsDialogData {
  car: Car;
}

export type CarDetailsDialogResult =
  | { action: 'edit'; car: Car }
  | { action: 'delete'; car: Car };

interface DetailsResult {
  car: Car | null;
  error: ApiError | null;
}

@Component({
  selector: 'app-car-details-dialog',
  imports: [
    MatDialogModule,
    MatButtonModule,
    MatProgressSpinnerModule,
    TranslocoDirective,
    AppIconComponent,
    ErrorStateComponent,
    StatusPillComponent,
    PlnPipe,
  ],
  templateUrl: './car-details-dialog.component.html',
  styleUrl: './car-details-dialog.component.scss',
})
export class CarDetailsDialogComponent {
  private readonly dialogRef =
    inject<MatDialogRef<CarDetailsDialogComponent, CarDetailsDialogResult>>(MatDialogRef);
  private readonly api = inject(CarsApiService);
  private readonly language = inject(LanguageService);

  readonly data = inject<CarDetailsDialogData>(MAT_DIALOG_DATA);
  readonly locale = this.language.locale;

  readonly car = signal<Car | null>(null);
  readonly loading = signal(true);
  readonly error = signal<ApiError | null>(null);

  readonly notFound = computed(() => this.error()?.isNotFound === true);
  readonly displayCar = computed(() => this.car() ?? this.data.car);

  private readonly reload = new BehaviorSubject<void>(undefined);

  constructor() {
    this.reload
      .pipe(
        tap(() => {
          this.loading.set(true);
          this.error.set(null);
        }),
        switchMap(() =>
          this.api.getCar(this.data.car.id).pipe(
            map((car): DetailsResult => ({ car, error: null })),
            catchError((error: unknown) =>
              of<DetailsResult>({
                car: null,
                error: error instanceof ApiError ? error : new ApiError('unknown'),
              }),
            ),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((result) => {
        this.loading.set(false);
        this.error.set(result.error);
        this.car.set(result.car);
      });
  }

  retry(): void {
    this.reload.next();
  }

  edit(car: Car): void {
    this.dialogRef.close({ action: 'edit', car });
  }

  remove(car: Car): void {
    this.dialogRef.close({ action: 'delete', car });
  }

  close(): void {
    this.dialogRef.close();
  }
}
