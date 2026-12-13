import { AbstractControl, ValidationErrors } from '@angular/forms';
import { parseDecimalInput } from '../../../core/formatting/decimal';

export function trimmedRequired(control: AbstractControl): ValidationErrors | null {
  const value = control.value;
  return typeof value === 'string' && value.trim().length > 0 ? null : { required: true };
}

/**
 * Mirrors the API contract: the daily price must be a number greater than zero.
 *
 * The API has no upper bound and no documented precision limit, so the client
 * does not invent one. Values that a JavaScript number cannot represent
 * exactly are allowed but flagged in the form (see `decimalInputIsExact`).
 * Whitespace-only input is reported as missing, which `Validators.required`
 * alone would not catch.
 */
export function positivePrice(control: AbstractControl): ValidationErrors | null {
  const raw = typeof control.value === 'string' ? control.value : '';
  if (raw.trim().length === 0) {
    return { required: true };
  }

  const value = parseDecimalInput(raw);
  if (value === null) {
    return { priceFormat: true };
  }
  if (value <= 0) {
    return { pricePositive: true };
  }
  return null;
}
