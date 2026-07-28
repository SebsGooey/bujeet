/**
 * Pure helpers for the Spending tab. No React, no storage — unit-testable.
 * Derived budget math stays in src/lib/calc.ts; these are presentation-level
 * helpers only (parsing, formatting, progress-bar geometry).
 */

import type { Category, Expense, MonthBudget } from '../../lib/types';

/**
 * Parse a user-typed amount into a safe positive number.
 * Accepts "," as a decimal separator; rejects empty, non-numeric, non-finite,
 * zero and negative input. Returns null on rejection — never NaN.
 */
export function parseAmount(raw: string): number | null {
  const cleaned = raw.trim().replace(',', '.');
  if (cleaned === '') return null;
  const n = Number(cleaned);
  if (!Number.isFinite(n) || n <= 0) return null;
  // Keep two decimals; amounts are plain currency numbers per the contract.
  return Math.round(n * 100) / 100;
}

/** "$12.34" / "-$12.34" — sign leads the currency symbol. */
export function formatMoney(currency: string, amount: number): string {
  const sign = amount < 0 ? '−' : '';
  return `${sign}${currency}${Math.abs(amount).toFixed(2)}`;
}

export interface CategoryProgress {
  /** Bar fill percentage, capped at 100 for rendering. */
  fillPct: number;
  /** Human label, e.g. "42%"; "—" when planned is 0 but money was spent. */
  label: string;
  /** True only when spent strictly exceeds planned (100% exactly is NOT over). */
  over: boolean;
}

export function categoryProgress(spent: number, planned: number): CategoryProgress {
  if (planned <= 0) {
    return spent > 0
      ? { fillPct: 100, label: '—', over: true }
      : { fillPct: 0, label: '0%', over: false };
  }
  const pct = (spent / planned) * 100;
  return {
    fillPct: Math.min(100, pct),
    label: `${Math.round(pct)}%`,
    over: spent > planned,
  };
}

/** Display order for categories (array order is NOT display order). */
export function sortedCategories(month: MonthBudget): Category[] {
  return [...month.categories].sort((a, b) => a.sortOrder - b.sortOrder);
}

/** Month's expenses newest-first (ISO dates sort lexicographically). */
export function sortedExpenses(month: MonthBudget): Expense[] {
  return [...month.expenses].sort((a, b) => b.date.localeCompare(a.date));
}

/** Local today as yyyy-mm-dd (toISOString would shift across midnight UTC). */
export function todayISO(): string {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

/** Short human date for list rows, e.g. "Jul 5". Falls back to raw string. */
export function formatDay(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}
