import { FormControl } from '@angular/forms';
import { positivePrice, trimmedRequired } from './car-form.validators';

describe('trimmedRequired', () => {
  it('rejects empty and whitespace-only text', () => {
    expect(trimmedRequired(new FormControl(''))).toEqual({ required: true });
    expect(trimmedRequired(new FormControl('   '))).toEqual({ required: true });
  });

  it('accepts a real value', () => {
    expect(trimmedRequired(new FormControl('Toyota'))).toBeNull();
  });
});

describe('positivePrice', () => {
  it('accepts dot and comma notation', () => {
    expect(positivePrice(new FormControl('120.50'))).toBeNull();
    expect(positivePrice(new FormControl('120,50'))).toBeNull();
    expect(positivePrice(new FormControl('0,001'))).toBeNull();
  });

  it('reports missing, malformed and non-positive values', () => {
    expect(positivePrice(new FormControl(''))).toEqual({ required: true });
    expect(positivePrice(new FormControl('   '))).toEqual({ required: true });
    expect(positivePrice(new FormControl('abc'))).toEqual({ priceFormat: true });
    expect(positivePrice(new FormControl('1 2,3 4'))).toEqual({ priceFormat: true });
    expect(positivePrice(new FormControl('0'))).toEqual({ pricePositive: true });
    expect(positivePrice(new FormControl('-3'))).toEqual({ pricePositive: true });
  });

  it('does not impose a limit the API does not have', () => {
    expect(positivePrice(new FormControl('1000001'))).toBeNull();
    expect(positivePrice(new FormControl('12345678901234567.89'))).toBeNull();
  });
});
