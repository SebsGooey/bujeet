import type { MonthBudget } from './types';

/**
 * All derived budget math lives here. Feature modules must NOT reimplement
 * these sums — import them. (Frozen by src/CONTRACT.md.)
 */

export function totalIncome(month: MonthBudget): number {
  return month.incomes.reduce((sum, i) => sum + i.amount, 0);
}

export function totalPlanned(month: MonthBudget): number {
  return month.categories.reduce((sum, c) => sum + c.planned, 0);
}

/** Actual spend per category id. Categories with no expenses map to 0. */
export function spentByCategory(month: MonthBudget): Record<string, number> {
  const result: Record<string, number> = {};
  for (const c of month.categories) result[c.id] = 0;
  for (const e of month.expenses) {
    result[e.categoryId] = (result[e.categoryId] ?? 0) + e.amount;
  }
  return result;
}

export function totalSpent(month: MonthBudget): number {
  return month.expenses.reduce((sum, e) => sum + e.amount, 0);
}

/** Money left this month: total income minus total actually spent. */
export function surplus(month: MonthBudget): number {
  return totalIncome(month) - totalSpent(month);
}
