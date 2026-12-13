import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, TimeoutError, catchError, map, timeout, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { API_BASE_URL } from '../config/api.config';
import { ApiError } from './api-error';
import { Car, CarInput } from '../models/car';

const CARS_PATH = 'Cars';

@Injectable({ providedIn: 'root' })
export class CarsApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL).replace(/\/+$/, '');
  private readonly timeoutMs = environment.requestTimeoutMs;

  /** GET /Cars — the API returns at most 10 vehicles. */
  getCars(): Observable<Car[]> {
    return this.getJson(CARS_PATH).pipe(map((body) => parseCarList(body)));
  }

  /** GET /Cars/statistics — total number of cars in the whole fleet. */
  getStatistics(): Observable<number> {
    return this.getJson(`${CARS_PATH}/statistics`).pipe(
      map((body) => {
        if (typeof body !== 'number' || !Number.isInteger(body) || body < 0) {
          throw new ApiError('contract');
        }
        return body;
      }),
    );
  }

  /** GET /Cars/{id} — the response must describe the requested vehicle. */
  getCar(id: number): Observable<Car> {
    return this.getJson(`${CARS_PATH}/${id}`).pipe(map((body) => parseCar(body, id)));
  }

  /** GET /Cars/search?brand=... */
  searchCars(brand: string): Observable<Car[]> {
    const params = new HttpParams().set('brand', brand);
    return this.getJson(`${CARS_PATH}/search`, params).pipe(map((body) => parseCarList(body)));
  }

  /** POST /Cars */
  createCar(input: CarInput): Observable<Car> {
    return this.request<unknown>(this.http.post<unknown>(this.url(CARS_PATH), input)).pipe(
      map((body) => parseCar(body)),
    );
  }

  /** PUT /Cars/{id} — the response must describe the updated vehicle. */
  updateCar(id: number, input: CarInput): Observable<Car> {
    return this.request<unknown>(this.http.put<unknown>(this.url(`${CARS_PATH}/${id}`), input)).pipe(
      map((body) => parseCar(body, id)),
    );
  }

  /** DELETE /Cars/{id} */
  deleteCar(id: number): Observable<void> {
    return this.request<unknown>(this.http.delete<unknown>(this.url(`${CARS_PATH}/${id}`))).pipe(
      map(() => undefined),
    );
  }

  private getJson(path: string, params?: HttpParams): Observable<unknown> {
    return this.request<unknown>(this.http.get<unknown>(this.url(path), { params }));
  }

  private request<T>(source: Observable<T>): Observable<T> {
    return source.pipe(
      timeout(this.timeoutMs),
      catchError((error: unknown) => this.mapError(error)),
    );
  }

  private mapError(error: unknown): Observable<never> {
    if (error instanceof ApiError) {
      return throwError(() => error);
    }
    if (error instanceof TimeoutError) {
      return throwError(() => new ApiError('timeout'));
    }
    if (error instanceof HttpErrorResponse) {
      if (error.status === 0) {
        return throwError(() => new ApiError('network'));
      }
      if (error.status >= 200 && error.status < 300) {
        // A successful status with an unreadable body is a broken contract, not
        // an HTTP failure; surfacing "status 200" would be misleading.
        return throwError(() => new ApiError('contract'));
      }
      return throwError(() => new ApiError('http', error.status));
    }
    return throwError(() => new ApiError('unknown'));
  }

  private url(path: string): string {
    return this.baseUrl === '' ? `/${path}` : `${this.baseUrl}/${path}`;
  }
}

function parseCarList(body: unknown): Car[] {
  if (!Array.isArray(body)) {
    throw new ApiError('contract');
  }
  return body.map((item) => parseCar(item));
}

function parseCar(body: unknown, expectedId?: number): Car {
  if (typeof body !== 'object' || body === null) {
    throw new ApiError('contract');
  }

  const record = body as Record<string, unknown>;
  const id = record['id'];
  const brand = record['brand'];
  const model = record['model'];
  const dailyPrice = record['dailyPrice'];
  const isAvailable = record['isAvailable'];

  if (
    typeof id !== 'number' ||
    !Number.isInteger(id) ||
    id <= 0 ||
    typeof brand !== 'string' ||
    typeof model !== 'string' ||
    typeof dailyPrice !== 'number' ||
    !Number.isFinite(dailyPrice) ||
    dailyPrice <= 0 ||
    typeof isAvailable !== 'boolean'
  ) {
    throw new ApiError('contract');
  }

  if (expectedId !== undefined && id !== expectedId) {
    // A response for a different record would let the UI edit or delete the
    // wrong vehicle, so it is treated as a contract violation.
    throw new ApiError('contract');
  }

  return { id, brand, model, dailyPrice, isAvailable };
}
