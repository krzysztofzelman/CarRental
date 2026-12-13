import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, lastValueFrom, map, of, switchMap, tap } from 'rxjs';
import { ApiError } from '../../../core/api/api-error';
import { CarsApiService } from '../../../core/api/cars-api.service';
import { Car, CarInput } from '../../../core/models/car';

export type VehicleListRequest = { kind: 'list' } | { kind: 'search'; brand: string };

export type AvailabilityFilter = 'all' | 'available' | 'unavailable';

export type MutationState = 'idle' | 'saving' | 'deleting';

export type WriteAction = 'create' | 'update' | 'delete';

/** A write failure that the page can surface even if its dialog was closed. */
export interface WriteIssue {
  action: WriteAction;
  id: number | null;
  error: ApiError;
}

interface ReadCommand {
  request: VehicleListRequest;
  token: number;
}

type ReadResult =
  | { token: number; cars: Car[]; error: null }
  | { token: number; cars: null; error: ApiError };

const LIST_REQUEST: VehicleListRequest = { kind: 'list' };

/**
 * Application-wide state for the Vehicles module.
 *
 * The store deliberately lives for the whole application instead of the
 * Vehicles route. A write that is already on the wire cannot be cancelled, so
 * its lock and its refresh must survive navigation: leaving and re-entering the
 * page must not allow a second, newer write to race the first one.
 *
 * Reads are issued through a single `switchMap` pipeline: a newer list or
 * search request cancels the previous HTTP call, and a token check protects
 * against late responses even if a transport decides to emit after
 * cancellation. Writes are deliberately *never* tied to `DestroyRef` — the API
 * may already be processing them — and only one mutation can run at a time.
 */
@Injectable({ providedIn: 'root' })
export class VehiclesStore {
  private readonly api = inject(CarsApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly readCommands = new Subject<ReadCommand>();

  private nextToken = 0;
  private activeToken = 0;
  private lastFailedRequest: VehicleListRequest | null = null;

  readonly cars = signal<Car[]>([]);
  readonly loading = signal(false);
  readonly hasLoaded = signal(false);
  readonly error = signal<ApiError | null>(null);
  /** The request the user asked for (drives loading, retry and the spinner). */
  readonly activeRequest = signal<VehicleListRequest>(LIST_REQUEST);
  /** The request whose results are currently displayed. */
  readonly resultRequest = signal<VehicleListRequest>(LIST_REQUEST);
  readonly mutationState = signal<MutationState>('idle');
  /** Last failed write, kept so a new page instance can still report it. */
  readonly writeIssue = signal<WriteIssue | null>(null);

  readonly busy = computed(() => this.mutationState() !== 'idle');

  constructor() {
    this.readCommands
      .pipe(
        tap(({ request }) => {
          this.loading.set(true);
          this.error.set(null);
          this.activeRequest.set(request);
        }),
        switchMap(({ request, token }) =>
          this.fetch(request).pipe(
            map(
              (cars): ReadResult => ({ token, cars, error: null }),
            ),
            catchError((error: unknown) =>
              of<ReadResult>({ token, cars: null, error: toApiError(error) }),
            ),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((result) => this.applyReadResult(result));
  }

  /** Loads the default fleet preview unless it is already being loaded. */
  load(): void {
    if (this.loading() && this.activeRequest().kind === 'list') {
      return;
    }
    this.issue(LIST_REQUEST);
  }

  /**
   * Runs an exact-brand search. Repeated submits for the same brand while the
   * request is in flight are ignored, so hammering Enter sends one GET.
   */
  search(brandInput: string): boolean {
    const brand = brandInput.trim();
    if (brand.length === 0) {
      return false;
    }

    const active = this.activeRequest();
    if (this.loading() && active.kind === 'search' && active.brand === brand) {
      return true;
    }

    this.issue({ kind: 'search', brand });
    return true;
  }

  clearSearch(): void {
    this.issue(LIST_REQUEST);
  }

  /** Repeats the exact request that failed, not a freshly computed one. */
  retry(): void {
    if (this.loading() || this.busy()) {
      return;
    }
    this.issue(this.lastFailedRequest ?? this.activeRequest());
  }

  /**
   * Re-fetches the currently active view. Used after writes so the table never
   * keeps a stale row while preserving the active search.
   */
  refresh(): void {
    this.issue(this.activeRequest());
  }

  async create(input: CarInput): Promise<Car> {
    this.ensureIdle();
    this.beginWrite('saving');
    try {
      const car = await lastValueFrom(this.api.createCar(input));
      this.refresh();
      return car;
    } catch (error: unknown) {
      throw this.registerWriteFailure('create', null, error);
    } finally {
      this.mutationState.set('idle');
    }
  }

  async update(id: number, input: CarInput): Promise<Car> {
    this.ensureIdle();
    this.beginWrite('saving');
    try {
      const car = await lastValueFrom(this.api.updateCar(id, input));
      this.refresh();
      return car;
    } catch (error: unknown) {
      const apiError = toApiError(error);
      if (apiError.isNotFound) {
        // The vehicle was removed elsewhere: drop it from the active view.
        this.refresh();
      }
      throw this.setWriteIssue('update', id, apiError);
    } finally {
      this.mutationState.set('idle');
    }
  }

  async remove(id: number): Promise<void> {
    this.ensureIdle();
    this.beginWrite('deleting');
    try {
      await lastValueFrom(this.api.deleteCar(id));
      this.refresh();
    } catch (error: unknown) {
      const apiError = toApiError(error);
      if (apiError.isNotFound) {
        // Already gone elsewhere; the requested end state is reached.
        this.refresh();
        return;
      }
      throw this.setWriteIssue('delete', id, apiError);
    } finally {
      this.mutationState.set('idle');
    }
  }

  /**
   * Reads a single vehicle after an unconfirmed write. Returns `null` when the
   * API answers 404, so callers can tell "deleted" from "transport failed".
   */
  async verifyCar(id: number): Promise<Car | null> {
    try {
      return await lastValueFrom(this.api.getCar(id));
    } catch (error: unknown) {
      const apiError = toApiError(error);
      if (apiError.isNotFound) {
        return null;
      }
      throw apiError;
    }
  }

  /** Searches the brand of an unconfirmed create and returns exact matches. */
  async findMatchingCars(input: CarInput): Promise<Car[]> {
    const cars = await lastValueFrom(this.api.searchCars(input.brand));
    return cars.filter(
      (car) =>
        car.model === input.model &&
        car.dailyPrice === input.dailyPrice &&
        car.isAvailable === input.isAvailable,
    );
  }

  clearWriteIssue(): void {
    this.writeIssue.set(null);
  }

  private beginWrite(state: MutationState): void {
    this.writeIssue.set(null);
    this.mutationState.set(state);
  }

  private registerWriteFailure(
    action: WriteAction,
    id: number | null,
    error: unknown,
  ): ApiError {
    return this.setWriteIssue(action, id, toApiError(error));
  }

  private setWriteIssue(action: WriteAction, id: number | null, error: ApiError): ApiError {
    this.writeIssue.set({ action, id, error });
    return error;
  }

  private issue(request: VehicleListRequest): void {
    const token = ++this.nextToken;
    this.activeToken = token;
    this.readCommands.next({ request, token });
  }

  private fetch(request: VehicleListRequest) {
    return request.kind === 'list'
      ? this.api.getCars()
      : this.api.searchCars(request.brand);
  }

  private applyReadResult(result: ReadResult): void {
    if (result.token !== this.activeToken) {
      return;
    }

    this.loading.set(false);

    if (result.error !== null) {
      this.lastFailedRequest = this.activeRequest();
      this.error.set(result.error);
      return;
    }

    this.lastFailedRequest = null;
    this.error.set(null);
    this.cars.set(result.cars);
    // Metadata (brand and count) must describe the visible rows, not a request
    // that is still loading or one that failed.
    this.resultRequest.set(this.activeRequest());
    this.hasLoaded.set(true);
  }

  private ensureIdle(): void {
    if (this.busy()) {
      throw new ApiError('busy');
    }
  }
}

function toApiError(error: unknown): ApiError {
  return error instanceof ApiError ? error : new ApiError('unknown');
}
