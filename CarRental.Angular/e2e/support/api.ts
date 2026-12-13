import { APIRequestContext, expect } from '@playwright/test';

export const API_URL = 'http://127.0.0.1:5133';

export interface CarDto {
  id: number;
  brand: string;
  model: string;
  dailyPrice: number;
  isAvailable: boolean;
}

export type NewCar = Omit<CarDto, 'id'>;

export function uniqueBrand(prefix = 'E2E'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`.toUpperCase();
}

export async function apiGetCars(request: APIRequestContext): Promise<CarDto[]> {
  const response = await request.get(`${API_URL}/Cars`);
  expect(response.status()).toBe(200);
  return (await response.json()) as CarDto[];
}

export async function apiGetStatistics(request: APIRequestContext): Promise<number> {
  const response = await request.get(`${API_URL}/Cars/statistics`);
  expect(response.status()).toBe(200);
  return (await response.json()) as number;
}

export async function apiSearchCars(
  request: APIRequestContext,
  brand: string,
): Promise<CarDto[]> {
  const response = await request.get(`${API_URL}/Cars/search`, { params: { brand } });
  expect(response.status()).toBe(200);
  return (await response.json()) as CarDto[];
}

export async function apiCreateCar(
  request: APIRequestContext,
  car: NewCar,
): Promise<CarDto> {
  const response = await request.post(`${API_URL}/Cars`, { data: car });
  expect(response.status()).toBe(200);
  return (await response.json()) as CarDto;
}

export async function apiDeleteCar(
  request: APIRequestContext,
  id: number,
): Promise<void> {
  const response = await request.delete(`${API_URL}/Cars/${id}`);
  expect(response.status()).toBe(200);
}

export function formatPln(value: number, locale: string): string {
  return `${new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)} PLN`;
}

export function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
