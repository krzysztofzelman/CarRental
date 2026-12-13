import { DestroyRef, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { forkJoin } from 'rxjs';
import { ApiError } from '../../core/api/api-error';
import { CarsApiService } from '../../core/api/cars-api.service';
import { Car } from '../../core/models/car';
import { LanguageService } from '../../core/i18n/language.service';
import { AppIconComponent, IconName } from '../../shared/components/icon/app-icon.component';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { ErrorStateComponent } from '../../shared/components/error-state/error-state.component';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { StatusPillComponent } from '../../shared/components/status-pill/status-pill.component';
import { NumberFormatPipe } from '../../shared/pipes/number-format.pipe';
import { PlnPipe } from '../../shared/pipes/pln.pipe';

interface StatCard {
  key: string;
  labelKey: string;
  captionKey: string;
  value: number;
  icon: IconName;
  tone: 'total' | 'displayed' | 'available' | 'unavailable';
}

@Component({
  selector: 'app-dashboard-page',
  imports: [
    MatTableModule,
    MatButtonModule,
    MatProgressSpinnerModule,
    RouterLink,
    TranslocoDirective,
    AppIconComponent,
    PageHeaderComponent,
    StatusPillComponent,
    EmptyStateComponent,
    ErrorStateComponent,
    PlnPipe,
    NumberFormatPipe,
  ],
  templateUrl: './dashboard-page.component.html',
  styleUrl: './dashboard-page.component.scss',
})
export class DashboardPageComponent {
  private readonly api = inject(CarsApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly language = inject(LanguageService);

  private requestId = 0;

  readonly locale = this.language.locale;
  readonly cars = signal<Car[]>([]);
  readonly totalCars = signal<number | null>(null);
  readonly loading = signal(true);
  readonly error = signal<ApiError | null>(null);

  readonly displayedCars = computed(() => this.cars().length);
  readonly availableCars = computed(
    () => this.cars().filter((car) => car.isAvailable).length,
  );
  readonly unavailableCars = computed(() => this.displayedCars() - this.availableCars());

  readonly stats = computed<StatCard[]>(() => [
    {
      key: 'total',
      labelKey: 'totalCars',
      captionKey: 'totalCaption',
      value: this.totalCars() ?? 0,
      icon: 'car',
      tone: 'total',
    },
    {
      key: 'displayed',
      labelKey: 'displayedCars',
      captionKey: 'displayedCaption',
      value: this.displayedCars(),
      icon: 'eye',
      tone: 'displayed',
    },
    {
      key: 'available',
      labelKey: 'availableCars',
      captionKey: 'availableCaption',
      value: this.availableCars(),
      icon: 'check',
      tone: 'available',
    },
    {
      key: 'unavailable',
      labelKey: 'unavailableCars',
      captionKey: 'unavailableCaption',
      value: this.unavailableCars(),
      icon: 'x',
      tone: 'unavailable',
    },
  ]);

  readonly displayedColumns = ['id', 'brand', 'model', 'dailyPrice', 'status'] as const;

  constructor() {
    this.load();
  }

  load(): void {
    const requestId = ++this.requestId;
    this.loading.set(true);
    this.error.set(null);

    forkJoin({
      cars: this.api.getCars(),
      total: this.api.getStatistics(),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ cars, total }) => {
          if (requestId !== this.requestId) {
            return;
          }
          this.cars.set(cars);
          this.totalCars.set(total);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          if (requestId !== this.requestId) {
            return;
          }
          this.error.set(error instanceof ApiError ? error : new ApiError('unknown'));
          this.loading.set(false);
        },
      });
  }
}
