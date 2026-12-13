/**
 * Parses a price typed by a user in either English or Polish notation.
 * Both `1234.56` and `1234,56` are accepted regardless of the active locale.
 *
 * Only leading and trailing whitespace is ignored. Whitespace inside the
 * number is rejected instead of being silently stripped, because `1 2,3 4`
 * must not become `12.34`.
 */
export function parseDecimalInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0 || /[\s\u00a0\u202f]/.test(trimmed)) {
    return null;
  }

  const normalised = trimmed.replace(',', '.');
  if (!/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(normalised)) {
    return null;
  }

  const value = Number(normalised);
  return Number.isFinite(value) ? value : null;
}

/**
 * Formats an existing decimal for an editable text input, without grouping.
 *
 * The text is the shortest representation that converts back to the same
 * JavaScript number, so an untouched price is not rounded (for example
 * `123.123456789` stays intact instead of becoming `123.12345679`).
 */
export function formatDecimalInput(value: number, locale: string): string {
  if (!Number.isFinite(value)) {
    return '';
  }
  const plain = toPlainDecimal(value);
  return locale.startsWith('pl') ? plain.replace('.', ',') : plain;
}

/**
 * Tells whether the typed text can be stored exactly as entered.
 *
 * JavaScript numbers cannot represent every decimal, so for example
 * `1000000.00000000001` is silently stored as `1000000`. The form uses this
 * check to warn before sending a value that would change on save.
 */
export function decimalInputIsExact(raw: string, value: number): boolean {
  const typed = decimalParts(raw.trim().replace(',', '.'));
  const stored = decimalParts(formatDecimalInput(value, 'en-US'));
  return (
    typed !== null &&
    stored !== null &&
    typed.negative === stored.negative &&
    typed.digits === stored.digits &&
    typed.scale === stored.scale
  );
}

function toPlainDecimal(value: number): string {
  const text = String(value);
  const match = /^(-?)(\d)(?:\.(\d+))?e([+-]\d+)$/i.exec(text);
  if (match === null) {
    return text;
  }

  const negative = match[1] === '-';
  const fraction = match[3] ?? '';
  const digits = match[2] + fraction;
  const exponent = Number(match[4]);

  let plain: string;
  if (exponent >= 0) {
    const shift = exponent - fraction.length;
    plain =
      shift >= 0
        ? digits + '0'.repeat(shift)
        : `${digits.slice(0, exponent)}.${digits.slice(exponent)}`;
  } else {
    plain = `0.${'0'.repeat(-exponent - 1)}${digits}`;
  }

  return negative ? `-${plain}` : plain;
}

interface DecimalParts {
  negative: boolean;
  digits: string;
  scale: number;
}

/** Splits a plain decimal into (digits, scale) with trailing zeros removed. */
function decimalParts(text: string): DecimalParts | null {
  const match = /^([+-]?)(\d*)(?:\.(\d*))?$/.exec(text);
  if (match === null) {
    return null;
  }

  const fraction = match[3] ?? '';
  const integer = match[2] === '' ? '0' : match[2];
  if (integer === '0' && fraction.replace(/0/g, '') === '') {
    return { negative: false, digits: '0', scale: 0 };
  }

  let digits = `${integer}${fraction}`.replace(/^0+(?=\d)/, '');
  let scale = fraction.length;
  while (digits.length > 1 && digits.endsWith('0')) {
    digits = digits.slice(0, -1);
    scale -= 1;
  }

  return { negative: match[1] === '-', digits, scale };
}
