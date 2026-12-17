import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { LanguageService } from '../../core/i18n/language.service';
import { RentalsPageComponent } from './rentals-page.component';

const quote = {
  price: 2000,
  deposit: 400,
  initialPayment: 2400,
  discountPercentage: 10,
  discountAmount: 200,
  priceAfterDiscount: 1800,
  lateFee: 400,
  finalPrice: 2200,
};

describe('RentalsPageComponent', () => {
  let page: RentalsPageComponent;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LanguageService, useValue: { locale: () => 'pl-PL' } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    page = TestBed.runInInjectionContext(() => new RentalsPageComponent());
    http.expectOne('/Cars').flush([]);
    page.setFleetMode(false);
    page.form.patchValue({ dailyPrice: '200,00', days: '10', lateDays: '1' });
  });

  afterEach(() => http.verify());

  it('sends only the rental inputs and clears the quote when they change', () => {
    page.calculate();
    const request = http.expectOne({ method: 'POST', url: '/Pricing' });
    expect(request.request.body).toEqual({ dailyPrice: 200, days: 10, lateDays: 1 });
    request.flush(quote);
    expect(page.result()?.amounts).toEqual(quote);
    page.form.controls.days.setValue('7');
    expect(page.result()).toBeNull();
  });

  it.each(Object.keys(quote))('rejects a response missing %s', (field) => {
    const incomplete: Record<string, number> = { ...quote };
    delete incomplete[field];
    page.calculate();
    http.expectOne('/Pricing').flush(incomplete);
    expect(page.result()).toBeNull();
    expect(page.errorKey()).toBe('pricing.error');
  });

  it('rejects a percentage returned as text', () => {
    page.calculate();
    http.expectOne('/Pricing').flush({ ...quote, discountPercentage: '10' });
    expect(page.result()).toBeNull();
    expect(page.errorKey()).toBe('pricing.error');
  });

  it('cancels an outstanding quote when switching back to the fleet', () => {
    page.calculate();
    const request = http.expectOne('/Pricing');
    page.setFleetMode(true);
    expect(request.cancelled).toBe(true);
    expect(page.pending()).toBe(false);
    expect(page.result()).toBeNull();
  });
});
