/**
 * Prices are always displayed in PLN, but the number itself follows the
 * active locale. Tiny positive decimals (for example 0.001) keep enough
 * fraction digits to remain visible instead of collapsing to 0.00.
 */
export function formatPln(value: number, locale: string): string {
  if (!Number.isFinite(value)) {
    return '';
  }

  const digits = fractionDigitsFor(value);
  const number = new Intl.NumberFormat(locale, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);

  return `${number} PLN`;
}

export function formatNumber(value: number, locale: string): string {
  if (!Number.isFinite(value)) {
    return '';
  }
  return new Intl.NumberFormat(locale).format(value);
}

function fractionDigitsFor(value: number): number {
  const absolute = Math.abs(value);
  if (absolute === 0 || absolute >= 0.01) {
    return 2;
  }

  for (let digits = 4; digits <= 8; digits += 2) {
    if (Number(absolute.toFixed(digits)) > 0) {
      return digits;
    }
  }
  return 8;
}
