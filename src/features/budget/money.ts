/**
 * Money input/output helpers for the Budget tab.
 * Parsing is deliberately forgiving (decimal commas, thousands separators,
 * stray spaces) but never lets NaN/Infinity into state, and clamps negative
 * amounts to 0 — negative income or planned amounts are nonsensical here.
 */

/** Round to 2 decimal places, avoiding float dust. */
function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/**
 * Parse a user-typed amount string.
 * Returns a non-negative number rounded to 2 dp, or null when the input is
 * unusable (empty, garbage, exponent notation, Infinity).
 */
export function parseAmount(raw: string): number | null {
  let s = raw.trim();
  if (s === '') return null;
  if (s.includes(',')) {
    // A single comma with no dot is a decimal separator ("12,50");
    // otherwise commas are thousands separators ("1,000.50").
    const commas = s.split(',').length - 1;
    s = commas === 1 && !s.includes('.') ? s.replace(',', '.') : s.replace(/,/g, '');
  }
  if (!/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(s)) return null;
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return Math.max(0, round2(n));
}

/** Format an amount with the user's currency symbol, e.g. "$1,234.50". */
export function formatMoney(amount: number, currency: string): string {
  const digits = Math.abs(amount).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${amount < 0 ? '-' : ''}${currency}${digits}`;
}
