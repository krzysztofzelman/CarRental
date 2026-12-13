import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { TranslocoDirective } from '@jsverse/transloco';
import { ApiError } from '../../../../core/api/api-error';
import { Car } from '../../../../core/models/car';
import { AppIconComponent } from '../../../../shared/components/icon/app-icon.component';
import { ErrorStateComponent } from '../../../../shared/components/error-state/error-state.component';
import { VehiclesStore } from '../../data/vehicles.store';

export interface DeleteCarDialogData {
  car: Car;
  store: VehiclesStore;
}

type Verification = 'exists' | 'missing';

@Component({
  selector: 'app-delete-car-dialog',
  imports: [
    MatDialogModule,
    MatButtonModule,
    MatProgressSpinnerModule,
    TranslocoDirective,
    AppIconComponent,
    ErrorStateComponent,
  ],
  templateUrl: './delete-car-dialog.component.html',
  styleUrl: './delete-car-dialog.component.scss',
})
export class DeleteCarDialogComponent {
  private readonly dialogRef =
    inject<MatDialogRef<DeleteCarDialogComponent, boolean>>(MatDialogRef);

  readonly data = inject<DeleteCarDialogData>(MAT_DIALOG_DATA);
  private readonly store = this.data.store;
  readonly deleting = signal(false);
  readonly error = signal<ApiError | null>(null);
  /** The DELETE may have reached the API even though no confirmation arrived. */
  readonly unconfirmed = signal(false);
  readonly checking = signal(false);
  readonly verification = signal<Verification | null>(null);

  readonly noticeMessageKey = computed<string | null>(() => {
    if (this.verification() === 'exists') {
      return 'vehicles.verifyStillExists';
    }
    if (this.unconfirmed()) {
      return 'vehicles.writeUnconfirmedDelete';
    }
    return null;
  });

  async confirm(): Promise<void> {
    if (this.deleting() || this.unconfirmed()) {
      return;
    }

    this.deleting.set(true);
    this.error.set(null);
    this.verification.set(null);
    this.dialogRef.disableClose = true;

    try {
      await this.store.remove(this.data.car.id);
      this.dialogRef.close(true);
    } catch (error: unknown) {
      const apiError = error instanceof ApiError ? error : new ApiError('unknown');
      this.deleting.set(false);
      this.dialogRef.disableClose = false;

      if (apiError.isWriteOutcomeUnknown) {
        this.unconfirmed.set(true);
      } else {
        this.error.set(apiError);
      }
    }
  }

  async checkOutcome(): Promise<void> {
    if (this.checking() || this.deleting()) {
      return;
    }

    this.checking.set(true);
    this.error.set(null);

    try {
      const car = await this.store.verifyCar(this.data.car.id);
      if (car === null) {
        this.store.refresh();
        this.dialogRef.close(true);
        return;
      }
      // DELETE is idempotent, so an explicit retry is safe once we know the
      // vehicle still exists.
      this.verification.set('exists');
      this.unconfirmed.set(false);
    } catch (error: unknown) {
      this.error.set(error instanceof ApiError ? error : new ApiError('unknown'));
    } finally {
      this.checking.set(false);
    }
  }

  cancel(): void {
    if (!this.deleting()) {
      this.dialogRef.close(false);
    }
  }
}
