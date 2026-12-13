import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { apiErrorMessage } from '../../core/api/api-error';
import { LanguageService } from '../../core/i18n/language.service';
import { Car } from '../../core/models/car';
import { AppIconComponent } from '../../shared/components/icon/app-icon.component';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { ErrorStateComponent } from '../../shared/components/error-state/error-state.component';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import {
  CarFormDialogComponent,
  CarFormDialogData,
  CarFormDialogResult,
} from './components/car-form-dialog/car-form-dialog.component';
import {
  CarDetailsDialogComponent,
  CarDetailsDialogData,
  CarDetailsDialogResult,
} from './components/car-details-dialog/car-details-dialog.component';
import {
  DeleteCarDialogComponent,
  DeleteCarDialogData,
} from './components/delete-car-dialog/delete-car-dialog.component';
import { VehicleTableComponent } from './components/vehicle-table/vehicle-table.component';
import { AvailabilityFilter, VehiclesStore } from './data/vehicles.store';

interface AvailabilityOption {
  value: AvailabilityFilter;
  labelKey: string;
}

@Component({
  selector: 'app-vehicles-page',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatProgressSpinnerModule,
    MatTooltipModule,
    TranslocoDirective,
    PageHeaderComponent,
    VehicleTableComponent,
    EmptyStateComponent,
    ErrorStateComponent,
    AppIconComponent,
  ],
  templateUrl: './vehicles-page.component.html',
  styleUrl: './vehicles-page.component.scss',
})
export class VehiclesPageComponent {
  private readonly store = inject(VehiclesStore);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly transloco = inject(TranslocoService);
  private readonly language = inject(LanguageService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly formBuilder = inject(NonNullableFormBuilder);

  readonly locale = this.language.locale;

  readonly searchForm = this.formBuilder.group({ brand: [''] });
  readonly searchControl = this.searchForm.controls.brand;
  readonly searchError = signal(false);

  readonly availability = signal<AvailabilityFilter>('all');
  readonly availabilityOptions: readonly AvailabilityOption[] = [
    { value: 'all', labelKey: 'vehicles.filterAll' },
    { value: 'available', labelKey: 'vehicles.filterAvailable' },
    { value: 'unavailable', labelKey: 'vehicles.filterUnavailable' },
  ];

  readonly cars = this.store.cars;
  readonly loading = this.store.loading;
  readonly error = this.store.error;
  readonly busy = this.store.busy;
  readonly resultRequest = this.store.resultRequest;
  readonly tableOverflow = signal(false);
  readonly showMeta = computed(() => !this.loading() && this.error() === null);

  readonly searchBrand = computed(() => {
    const request = this.resultRequest();
    return request.kind === 'search' ? request.brand : null;
  });

  readonly visibleCars = computed(() => {
    const filter = this.availability();
    const cars = this.cars();
    if (filter === 'all') {
      return cars;
    }
    return cars.filter((car) => (filter === 'available' ? car.isAvailable : !car.isAvailable));
  });

  readonly actionsDisabled = computed(() => this.loading() || this.busy());
  readonly canAdd = computed(() => !this.loading() && !this.busy());
  readonly showFilteredEmpty = computed(
    () =>
      !this.loading() &&
      this.error() === null &&
      this.cars().length > 0 &&
      this.visibleCars().length === 0,
  );

  private formRef: MatDialogRef<CarFormDialogComponent> | null = null;
  private formCarId: number | null = null;
  private detailsRef: MatDialogRef<CarDetailsDialogComponent> | null = null;
  private detailsCarId: number | null = null;
  private deleteRef: MatDialogRef<DeleteCarDialogComponent> | null = null;

  constructor() {
    this.store.load();

    // A write can finish after its dialog was closed by a route change. Report
    // it once, but stay silent when the dialog is still open and already shows
    // the same failure inline.
    effect(() => {
      const issue = this.store.writeIssue();
      if (issue === null) {
        return;
      }
      queueMicrotask(() => {
        if (this.store.writeIssue() === issue) {
          this.store.clearWriteIssue();
        }
      });

      if (this.formRef !== null || this.deleteRef !== null) {
        return;
      }

      if (issue.error.isNotFound && issue.action !== 'create' && issue.id !== null) {
        this.notify(this.transloco.translate('vehicles.goneSnackbar', { id: issue.id }), 'error');
        return;
      }

      if (issue.error.isWriteOutcomeUnknown) {
        this.notify(this.transloco.translate('errors.writeUnconfirmed'), 'error');
        return;
      }

      const message = apiErrorMessage(issue.error);
      this.notify(this.transloco.translate(message.key, message.params ?? {}), 'error');
    });

    this.destroyRef.onDestroy(() => {
      this.formRef?.close();
      this.detailsRef?.close();
      this.deleteRef?.close();
    });
  }

  submitSearch(): void {
    if (this.busy()) {
      return;
    }
    const accepted = this.store.search(this.searchControl.value);
    this.searchError.set(!accepted);
  }

  onSearchInput(): void {
    this.searchError.set(false);
  }

  setAvailability(filter: AvailabilityFilter): void {
    this.availability.set(filter);
  }

  onClear(): void {
    if (this.busy()) {
      return;
    }
    this.searchControl.setValue('');
    this.searchError.set(false);
    this.availability.set('all');
    this.store.clearSearch();
  }

  refresh(): void {
    if (this.loading() || this.busy()) {
      return;
    }
    this.store.refresh();
  }

  retry(): void {
    this.store.retry();
  }

  openAdd(): void {
    if (!this.canAdd() || this.formRef !== null) {
      return;
    }

    const ref = this.dialog.open<CarFormDialogComponent, CarFormDialogData, CarFormDialogResult>(
      CarFormDialogComponent,
      {
        width: '540px',
        maxWidth: '94vw',
        autoFocus: 'first-tabbable',
        restoreFocus: true,
        ariaModal: true,
        data: { store: this.store },
      },
    );

    this.formRef = ref;
    this.formCarId = null;

    ref
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((result: CarFormDialogResult | undefined) => {
        if (this.formRef === ref) {
          this.formRef = null;
          this.formCarId = null;
        }
        if (result) {
          const key = result.mode === 'create' ? 'vehicles.created' : 'vehicles.updated';
          this.notify(this.transloco.translate(key, { id: result.car.id }), 'success');
        }
      });
  }

  openEdit(car: Car): void {
    if (!this.canAdd() || this.formRef !== null) {
      return;
    }

    if (this.detailsRef !== null) {
      const details = this.detailsRef;
      this.detailsRef = null;
      this.detailsCarId = null;
      details.close();
    }

    const ref = this.dialog.open<CarFormDialogComponent, CarFormDialogData, CarFormDialogResult>(
      CarFormDialogComponent,
      {
        width: '540px',
        maxWidth: '94vw',
        autoFocus: 'first-tabbable',
        restoreFocus: true,
        ariaModal: true,
        data: { car, store: this.store },
      },
    );

    this.formRef = ref;
    this.formCarId = car.id;

    ref
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((result: CarFormDialogResult | undefined) => {
        if (this.formRef === ref) {
          this.formRef = null;
          this.formCarId = null;
        }
        if (result) {
          const key = result.mode === 'create' ? 'vehicles.created' : 'vehicles.updated';
          this.notify(this.transloco.translate(key, { id: result.car.id }), 'success');
        }
      });
  }

  openDetails(car: Car): void {
    if (this.detailsRef !== null) {
      const previous = this.detailsRef;
      this.detailsRef = null;
      this.detailsCarId = null;
      previous.close();
    }

    const ref = this.dialog.open<
      CarDetailsDialogComponent,
      CarDetailsDialogData,
      CarDetailsDialogResult
    >(CarDetailsDialogComponent, {
      width: '560px',
      maxWidth: '94vw',
      autoFocus: 'first-tabbable',
      restoreFocus: true,
      ariaModal: true,
      data: { car },
    });

    this.detailsRef = ref;
    this.detailsCarId = car.id;

    ref
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((result: CarDetailsDialogResult | undefined) => {
        if (this.detailsRef !== ref) {
          return;
        }
        this.detailsRef = null;
        this.detailsCarId = null;

        if (result?.action === 'edit') {
          this.openEdit(result.car);
        } else if (result?.action === 'delete') {
          this.openDelete(result.car);
        }
      });
  }

  openDelete(car: Car): void {
    if (!this.canAdd() || this.deleteRef !== null) {
      return;
    }

    const ref = this.dialog.open<DeleteCarDialogComponent, DeleteCarDialogData, boolean>(
      DeleteCarDialogComponent,
      {
        width: '460px',
        maxWidth: '94vw',
        autoFocus: 'first-tabbable',
        restoreFocus: true,
        ariaModal: true,
        data: { car, store: this.store },
      },
    );

    this.deleteRef = ref;

    ref
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((deleted: boolean | undefined) => {
        if (this.deleteRef !== ref) {
          return;
        }
        this.deleteRef = null;

        if (deleted !== true) {
          return;
        }

        this.notify(this.transloco.translate('vehicles.deleted', { id: car.id }), 'success');

        if (this.formCarId === car.id) {
          const form = this.formRef;
          this.formRef = null;
          this.formCarId = null;
          form?.close();
        }

        if (this.detailsCarId === car.id) {
          const details = this.detailsRef;
          this.detailsRef = null;
          this.detailsCarId = null;
          details?.close();
        }
      });
  }

  private notify(message: string, tone: 'success' | 'error'): void {
    this.snackBar.open(message, this.transloco.translate('common.close'), {
      duration: tone === 'success' ? 4000 : 7000,
      horizontalPosition: 'right',
      verticalPosition: 'bottom',
      panelClass: tone === 'success' ? 'snack-success' : 'snack-error',
    });
  }
}
