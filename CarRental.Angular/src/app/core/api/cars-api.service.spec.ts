import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { ApiError } from './api-error';
import { CarsApiService } from './cars-api.service';
import { Car, CarInput } from '../models/car';

const CAR: Car = {
  id: 1,
  brand: 'Toyota',
  model: 'Yaris',
  dailyPrice: 120.5,
  isAvailable: true,
};

describe('CarsApiService', () => {
  let service: CarsApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CarsApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('reads and validates the fleet list', async () => {
    const promise = firstValueFrom(service.getCars());
    const request = http.expectOne('/Cars');
    expect(request.request.method).toBe('GET');
    request.flush([CAR]);
    await expect(promise).resolves.toEqual([CAR]);
  });

  it('rejects a list containing an invalid entry', async () => {
    const promise = firstValueFrom(service.getCars());
    http.expectOne('/Cars').flush([null]);
    await expect(promise).rejects.toBeInstanceOf(ApiError);
  });

  it('reads the fleet statistics as a number', async () => {
    const promise = firstValueFrom(service.getStatistics());
    http.expectOne('/Cars/statistics').flush(12);
    await expect(promise).resolves.toBe(12);
  });

  it('rejects statistics that are not a non-negative integer', async () => {
    const negative = firstValueFrom(service.getStatistics());
    http.expectOne('/Cars/statistics').flush(-1);
    await expect(negative).rejects.toMatchObject({ kind: 'contract' });

    const fractional = firstValueFrom(service.getStatistics());
    http.expectOne('/Cars/statistics').flush(1.5);
    await expect(fractional).rejects.toMatchObject({ kind: 'contract' });
  });

  it('rejects details for a different vehicle id', async () => {
    const promise = firstValueFrom(service.getCar(2));
    http.expectOne('/Cars/2').flush({ ...CAR, id: 5 });
    await expect(promise).rejects.toMatchObject({ kind: 'contract' });
  });

  it('maps an unreadable 2xx body to a contract error', async () => {
    const promise = firstValueFrom(service.getCars());
    http
      .expectOne('/Cars')
      .flush('{"id":1,', { status: 200, statusText: 'OK' });

    await expect(promise).rejects.toMatchObject({ kind: 'contract' });
  });

  it('maps a request that outlives the timeout to a timeout error', async () => {
    vi.useFakeTimers();
    try {
      const promise = firstValueFrom(service.getCars());
      // Attach the rejection assertion before the timer fires so the rejection
      // is never left unhandled.
      const expectation = expect(promise).rejects.toMatchObject({ kind: 'timeout' });
      http.expectOne('/Cars');
      await vi.advanceTimersByTimeAsync(20_001);
      await expectation;
    } finally {
      vi.useRealTimers();
    }
  });

  it('encodes the brand query parameter', async () => {
    const brand = 'Łódź & A+B/#?';
    const promise = firstValueFrom(service.searchCars(brand));

    const request = http.expectOne((candidate) => candidate.url === '/Cars/search');
    expect(request.request.params.get('brand')).toBe(brand);
    expect(request.request.urlWithParams).toContain('%26');
    expect(request.request.urlWithParams).toContain('%2B');
    expect(request.request.urlWithParams).toContain('%23');

    request.flush([CAR]);
    await expect(promise).resolves.toEqual([CAR]);
  });

  it('maps a 404 to a normalised ApiError', async () => {
    const promise = firstValueFrom(service.getCar(99));
    http
      .expectOne('/Cars/99')
      .flush('Car with ID 99 not found.', { status: 404, statusText: 'Not Found' });

    await expect(promise).rejects.toMatchObject({ kind: 'http', status: 404 });
  });

  it('maps a server failure without leaking the response body', async () => {
    const promise = firstValueFrom(service.getCars());
    http.expectOne('/Cars').flush('stack trace', { status: 500, statusText: 'Server Error' });

    const error = await promise.catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ kind: 'http', status: 500 });
    expect((error as ApiError).detail).toBeNull();
  });

  it('maps a transport failure to a network error', async () => {
    const promise = firstValueFrom(service.getCars());
    http.expectOne('/Cars').error(new ProgressEvent('error'));

    await expect(promise).rejects.toMatchObject({ kind: 'network' });
  });

  it('posts the car payload and parses the created entity', async () => {
    const input: CarInput = {
      brand: 'Audi',
      model: 'A4',
      dailyPrice: 199.99,
      isAvailable: false,
    };
    const promise = firstValueFrom(service.createCar(input));

    const request = http.expectOne({ method: 'POST', url: '/Cars' });
    expect(request.request.body).toEqual(input);
    request.flush({ ...input, id: 42 });

    await expect(promise).resolves.toMatchObject({ id: 42, brand: 'Audi' });
  });

  it('sends PUT and rejects a confirmation for a different vehicle', async () => {
    const input: CarInput = {
      brand: 'Toyota',
      model: 'Yaris',
      dailyPrice: 130,
      isAvailable: false,
    };
    const promise = firstValueFrom(service.updateCar(1, input));

    const request = http.expectOne({ method: 'PUT', url: '/Cars/1' });
    expect(request.request.body).toEqual(input);
    request.flush({ ...input, id: 2 });

    await expect(promise).rejects.toMatchObject({ kind: 'contract' });
  });

  it('treats DELETE without a body as success', async () => {
    const promise = firstValueFrom(service.deleteCar(7));
    http.expectOne('/Cars/7').flush(null, { status: 200, statusText: 'OK' });
    await expect(promise).resolves.toBeUndefined();
  });
});
