/**
 * Bujeet domain model. Frozen by src/CONTRACT.md — do not change shapes
 * without a contract revision.
 */

export interface IncomeEntry {
  id: string;
  label: string;
  amount: number;
}

export interface Category {
  id: string;
  name: string;
  color: string;
  planned: number;
  sortOrder: number;
}

export interface Expense {
  id: string;
  categoryId: string;
  /** ISO date, yyyy-mm-dd */
  date: string;
  note: string;
  amount: number;
}

export interface MonthBudget {
  incomes: IncomeEntry[];
  categories: Category[];
  expenses: Expense[];
}

export interface AppSettings {
  currency: string;
}

export interface AppData {
  schemaVersion: 1;
  settings: AppSettings;
  /** Keyed by month key "YYYY-MM" */
  months: Record<string, MonthBudget>;
}
