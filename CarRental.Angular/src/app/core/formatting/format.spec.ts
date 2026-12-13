import { decimalInputIsExact, formatDecimalInput, parseDecimalInput } from './decimal';
import { formatPln } from './format';

describe('parseDecimalInput', () => {
  it('accepts dot and comma decimals', () => {
    expect(parseDecimalInput('120.50')).toBe(120.5);
    expect(parseDecimalInput('120,50')).toBe(120.5);
    expect(parseDecimalInput('0,001')).toBe(0.001);
    expect(parseDecimalInput('.5')).toBe(0.5);
  });

  it('ignores only leading and trailing whitespace', () => {
    expect(parseDecimalInput('  1234.56  ')).toBe(1234.56);
    expect(parseDecimalInput('1 234,56')).toBeNull();
    expect(parseDecimalInput('1 2,3 4')).toBeNull();
    expect(parseDecimalInput('1\u00a0234,56')).toBeNull();
  });

  it('rejects malformed values', () => {
    expect(parseDecimalInput('')).toBeNull();
    expect(parseDecimalInput('   ')).toBeNull();
    expect(parseDecimalInput('abc')).toBeNull();
    expect(parseDecimalInput('1,2,3')).toBeNull();
    expect(parseDecimalInput('1.234,56')).toBeNull();
    expect(parseDecimalInput('Infinity')).toBeNull();
  });
});

describe('formatDecimalInput', () => {
  it('uses the locale separator without grouping', () => {
    expect(formatDecimalInput(1234.5, 'en-US')).toBe('1234.5');
    expect(formatDecimalInput(1234.5, 'pl-PL')).toBe('1234,5');
  });

  it('preserves the exact JavaScript number instead of rounding', () => {
    expect(formatDecimalInput(123.123456789, 'en-US')).toBe('123.123456789');
    expect(formatDecimalInput(0.001, 'en-US')).toBe('0.001');
    expect(formatDecimalInput(0.000000001, 'en-US')).toBe('0.000000001');
    expect(formatDecimalInput(12345678901234568, 'en-US')).toBe('12345678901234568');
  });
});

describe('decimalInputIsExact', () => {
  it('accepts values a JavaScript number can represent exactly', () => {
    expect(decimalInputIsExact('123.123456789', 123.123456789)).toBe(true);
    expect(decimalInputIsExact('120,50', 120.5)).toBe(true);
    expect(decimalInputIsExact('0.001', 0.001)).toBe(true);
  });

  it('flags values that would change on save', () => {
    expect(decimalInputIsExact('1000000.00000000001', 1000000)).toBe(false);
    expect(decimalInputIsExact('12345678901234567.89', 12345678901234568)).toBe(false);
  });
});

describe('formatPln', () => {
  it('always reports PLN with locale-aware numbers', () => {
    expect(formatPln(12345.5, 'en-US')).toBe('12,345.50 PLN');
    expect(formatPln(12345.5, 'pl-PL')).toBe('12\u00a0345,50 PLN');
    expect(formatPln(1234.5, 'pl-PL')).toBe('1234,50 PLN');
  });

  it('keeps tiny positive decimals visible', () => {
    expect(formatPln(0.001, 'en-US')).toBe('0.0010 PLN');
    expect(formatPln(0.001, 'pl-PL')).toBe('0,0010 PLN');
    expect(formatPln(0, 'en-US')).toBe('0.00 PLN');
  });
});
