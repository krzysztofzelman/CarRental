import { TestBed } from '@angular/core/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import { CarsApiService } from '../../../core/api/cars-api.service';
import { ApiError } from '../../../core/api/api-error';
import { Car, CarInput } from '../../../core/models/car';
import { VehiclesStore } from './vehicles.store';

const BMW: Car = {
  id: 1,
  brand: 'BMW',
  model: 'X5',
  dailyPrice: 300,
  isAvailable: true,
};

const AUDI: Car = {
  id: 2,
  brand: 'Audi',
  model: 'A4',
  dailyPrice: 200,
  isAvailable: false,
};

const INPUT: CarInput = {
  brand: 'BMW',
  model: 'X5',
  dailyPrice: 300,
  isAvailable: true,
};

function createMockApi() {
  return {
    getCars: vi.fn((): Observable<Car[]> => of([])),
    getStatistics: vi.fn((): Observable<number> => of(0)),
    getCar: vi.fn((_id: number): Observable<Car> => of(BMW)),
    searchCars: vi.fn((_brand: string): Observable<Car[]> => of([])),
    createCar: vi.fn((_input: CarInput): Observable<Car> => of(BMW)),
    updateCar: vi.fn((_id: number, _input: CarInput): Observable<Car> => of(BMW)),
    deleteCar: vi.fn((_id: number): Observable<void> => of(undefined)),
  };
}

type MockApi = ReturnType<typeof createMockApi>;

describe('VehiclesStore', () => {
  let api: MockApi;
  let store: VehiclesStore;

  beforeEach(() => {
    api = createMockApi();
    TestBed.configureTestingModule({
      providers: [{ provide: CarsApiService, useValue: api }],
    });
    store = TestBed.runInInjectionContext(() => new VehiclesStore());
  });

  it('switches to the newest read and ignores a superseded response', () => {
    const first = new Subject<Car[]>();
    const second = new Subject<Car[]>();
    api.getCars.mockReturnValueOnce(first).mockReturnValueOnce(second);

    store.load();
    store.refresh();

    expect(store.loading()).toBe(true);

    second.next([AUDI]);
    second.complete();
    expect(store.cars()).toEqual([AUDI]);
    expect(store.loading()).toBe(false);

    first.next([BMW]);
    first.complete();
    expect(store.cars()).toEqual([AUDI]);
  });

  it('ignores repeated Enter for the same brand while it is loading', () => {
    const pending = new Subject<Car[]>();
    api.searchCars.mockReturnValue(of([])).mockReturnValueOnce(pending);

    expect(store.search('BMW')).toBe(true);
    expect(store.search('  BMW  ')).toBe(true);

    expect(api.searchCars).toHaveBeenCalledTimes(1);
    expect(store.activeRequest()).toEqual({ kind: 'search', brand: 'BMW' });

    pending.next([BMW]);
    pending.complete();
    expect(store.cars()).toEqual([BMW]);
  });

  it('rejects an empty search without issuing a request', () => {
    expect(store.search('   ')).toBe(false);
    expect(api.searchCars).not.toHaveBeenCalled();
  });

  it('retries the exact failed request', () => {
    api.searchCars
      .mockReturnValueOnce(throwError(() => new ApiError('http', 500)))
      .mockReturnValueOnce(of([BMW]));

    store.search('BMW');
    expect(store.error()).toMatchObject({ kind: 'http', status: 500 });
    expect(store.loading()).toBe(false);

    store.retry();
    expect(api.searchCars).toHaveBeenNthCalledWith(2, 'BMW');
    expect(store.error()).toBeNull();
    expect(store.cars()).toEqual([BMW]);
  });

  it('blocks a second write while the first one is in flight', async () => {
    const pending = new Subject<Car>();
    api.createCar.mockReturnValueOnce(pending);

    const first = store.create(INPUT);
    await expect(store.create(INPUT)).rejects.toMatchObject({ kind: 'busy' });
    await expect(store.remove(1)).rejects.toMatchObject({ kind: 'busy' });

    pending.next(BMW);
    pending.complete();

    await expect(first).resolves.toEqual(BMW);
    expect(store.mutationState()).toBe('idle');
  });

  it('releases the write lock after a failed mutation', async () => {
    api.updateCar.mockReturnValueOnce(throwError(() => new ApiError('http', 404)));

    await expect(store.update(1, INPUT)).rejects.toMatchObject({ status: 404 });
    expect(store.busy()).toBe(false);
  });

  it('refreshes the active search after a successful write', async () => {
    api.searchCars.mockReturnValue(of([BMW]));
    store.search('BMW');
    api.searchCars.mockClear();
    api.updateCar.mockReturnValue(of({ ...BMW, model: 'X6' }));

    await store.update(BMW.id, INPUT);

    expect(api.searchCars).toHaveBeenCalledWith('BMW');
  });

  it('clears a search back to the fleet list', () => {
    api.searchCars.mockReturnValue(of([BMW]));
    store.search('BMW');
    api.getCars.mockReturnValue(of([BMW, AUDI]));

    store.clearSearch();

    expect(api.getCars).toHaveBeenCalledTimes(1);
    expect(store.activeRequest()).toEqual({ kind: 'list' });
    expect(store.cars()).toEqual([BMW, AUDI]);
  });

  it('keeps result metadata on the last successful read', () => {
    api.searchCars
      .mockReturnValueOnce(of([BMW]))
      .mockReturnValueOnce(throwError(() => new ApiError('http', 500)));

    store.search('BMW');
    expect(store.resultRequest()).toEqual({ kind: 'search', brand: 'BMW' });

    store.search('AUDI');
    expect(store.error()).toMatchObject({ kind: 'http', status: 500 });
    expect(store.resultRequest()).toEqual({ kind: 'search', brand: 'BMW' });
    expect(store.cars()).toEqual([BMW]);
  });

  it('refreshes the active view and reports an update that hit a deleted car', async () => {
    api.searchCars.mockReturnValue(of([BMW]));
    store.search('BMW');

    api.updateCar.mockReturnValueOnce(throwError(() => new ApiError('http', 404)));

    await expect(store.update(BMW.id, INPUT)).rejects.toMatchObject({ status: 404 });

    expect(api.searchCars).toHaveBeenCalledTimes(2);
    expect(store.writeIssue()).toMatchObject({ action: 'update', id: BMW.id });
    expect(store.busy()).toBe(false);
  });

  it('does not refresh or retry after an unconfirmed create', async () => {
    api.createCar.mockReturnValueOnce(throwError(() => new ApiError('timeout')));

    await expect(store.create(INPUT)).rejects.toMatchObject({ kind: 'timeout' });

    expect(api.createCar).toHaveBeenCalledTimes(1);
    expect(api.getCars).not.toHaveBeenCalled();
    expect(store.writeIssue()).toMatchObject({
      action: 'create',
      error: { kind: 'timeout' },
    });
    expect(store.busy()).toBe(false);
  });

  it('treats a delete of an already removed vehicle as success', async () => {
    api.deleteCar.mockReturnValueOnce(throwError(() => new ApiError('http', 404)));

    await expect(store.remove(7)).resolves.toBeUndefined();

    expect(api.getCars).toHaveBeenCalledTimes(1);
    expect(store.writeIssue()).toBeNull();
  });

  it('verifies a vehicle by id and returns null when it no longer exists', async () => {
    api.getCar.mockReturnValueOnce(throwError(() => new ApiError('http', 404)));

    await expect(store.verifyCar(9)).resolves.toBeNull();
  });

  it('finds only exact matches when verifying an unconfirmed create', async () => {
    api.searchCars.mockReturnValue(of([BMW, { ...BMW, id: 3, model: 'X6' }]));

    await expect(store.findMatchingCars(INPUT)).resolves.toEqual([BMW]);
  });
});
