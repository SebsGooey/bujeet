import type { AppData, MonthBudget } from './types';

/** The one and only persistence key. Bump the suffix only with a schema migration. */
export const STORAGE_KEY = 'bujeet-data-v1';

export const SCHEMA_VERSION = 1 as const;

/** Generate a unique id. Uses crypto.randomUUID when available. */
export function id(): string {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function emptyMonth(): MonthBudget {
  return { incomes: [], categories: [], expenses: [] };
}

export function emptyAppData(): AppData {
  return { schemaVersion: SCHEMA_VERSION, settings: { currency: '$' }, months: {} };
}

/** Structural sanity check; deliberately shallow but rejects anything unusable. */
export function isValidAppData(value: unknown): value is AppData {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  if (v.schemaVersion !== SCHEMA_VERSION) return false;
  if (typeof v.settings !== 'object' || v.settings === null) return false;
  if (typeof (v.settings as Record<string, unknown>).currency !== 'string') return false;
  if (typeof v.months !== 'object' || v.months === null || Array.isArray(v.months)) return false;
  for (const month of Object.values(v.months as Record<string, unknown>)) {
    if (typeof month !== 'object' || month === null) return false;
    const m = month as Record<string, unknown>;
    if (!Array.isArray(m.incomes) || !Array.isArray(m.categories) || !Array.isArray(m.expenses)) {
      return false;
    }
  }
  return true;
}

/**
 * Parse a raw persisted string into AppData.
 * Pure (no storage access) so it is unit-testable; returns null when the
 * payload is corrupt or from an unknown schema version.
 */
export function parseAppData(raw: string | null): AppData | null {
  if (raw === null) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return isValidAppData(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** Load from localStorage; any failure falls back to a fresh empty AppData. */
export function loadData(): AppData {
  try {
    return parseAppData(localStorage.getItem(STORAGE_KEY)) ?? emptyAppData();
  } catch {
    // localStorage itself unavailable (privacy mode, SSR, etc.)
    return emptyAppData();
  }
}

/** Persist to localStorage. Failures (quota, privacy mode) are swallowed. */
export function saveData(data: AppData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Non-fatal: the app keeps working in-memory.
  }
}
