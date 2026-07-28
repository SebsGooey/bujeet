# Bujeet Feature Contract (v1 — FROZEN)

This file is the interface between the app shell (HMS Victory) and the feature
ships. Code against it exactly. Do not edit shell-owned files
(`package.json`, `vite.config.ts`, `tsconfig*.json`, `index.html`,
`src/main.tsx`, `src/App.tsx`, `src/state/**`, `src/lib/**`, `src/styles/**`,
this file).

## 1. What each feature module must export

Each feature module is a directory with an `index.tsx` whose **default export
is a React component taking no props**. The shell mounts it inside a tab
panel; it must render its full UI and get all data via the hooks below.

| Module | Path | Tab label |
| --- | --- | --- |
| Budget editor | `src/features/budget/index.tsx` | Budget |
| Spending tracker | `src/features/tracking/index.tsx` | Spending |
| Export engine | `src/features/export/index.tsx` | Export |

Feature ships own everything under their own `src/features/<name>/`
directory (subcomponents, feature-local CSS, helpers) — nothing outside it.

Allowed runtime deps (already installed; do not edit package.json):
`react`, `react-dom`, `exceljs`, `file-saver`. No CDN references anywhere.

## 2. Domain model (`src/lib/types.ts`)

```ts
AppData     { schemaVersion: 1; settings: { currency: string };
              months: Record<string /* "YYYY-MM" */, MonthBudget> }
MonthBudget { incomes: IncomeEntry[]; categories: Category[]; expenses: Expense[] }
IncomeEntry { id: string; label: string; amount: number }
Category    { id: string; name: string; color: string; planned: number; sortOrder: number }
Expense     { id: string; categoryId: string; date: string /* yyyy-mm-dd */;
              note: string; amount: number }
```

Notes:
- `Category.color` is any CSS color string (pickers should produce hex).
- `categories` array order is NOT display order — sort by `sortOrder` asc.
- Amounts are plain numbers in the user's currency; no cents-as-integers.

## 3. State hooks (`src/state/store.tsx`)

The shell wraps the app in `<StoreProvider>` — features never mount it.
State is persisted to localStorage automatically after every action; features
never call storage directly.

```ts
useSettings(): { currency: string; setCurrency(c: string): void }

useMonthKey(): { monthKey: string;            // "YYYY-MM", default = current month
                 setMonthKey(k: string): void;
                 nextMonth(): void; prevMonth(): void }

useMonth(monthKey: string): {
  month: MonthBudget;                          // empty MonthBudget if none yet

  addIncome(input: { label: string; amount: number }): void;
  updateIncome(id: string, patch: Partial<{ label: string; amount: number }>): void;
  removeIncome(id: string): void;

  addCategory(input: { name: string; color: string; planned: number }): void;
                                               // sortOrder auto-assigned (max+1)
  updateCategory(id: string, patch: Partial<{ name: string; color: string;
                                              planned: number; sortOrder: number }>): void;
  removeCategory(id: string): void;            // ALSO deletes that category's expenses
  moveCategory(id: string, direction: 'up' | 'down'): void;  // swaps sortOrder with neighbor

  addExpense(input: { categoryId: string; date: string; note: string; amount: number }): void;
  updateExpense(id: string, patch: Partial<{ categoryId: string; date: string;
                                             note: string; amount: number }>): void;
  removeExpense(id: string): void;

  copyFromPreviousMonth(): void;  // replaces this month's incomes+categories with
                                  // fresh-id copies from monthKey-1; clears this
                                  // month's expenses; no-op if prev month absent
  replaceAllData(data: AppData): void;  // JSON import; silently ignored if data
                                        // fails the schema validity check
  getAllData(): AppData;                // full snapshot, e.g. for export/JSON dump
}
```

Ids are generated internally (`id()` in `src/lib/storage.ts`,
crypto.randomUUID with fallback) — never invent ids in feature code.

## 4. Derived math (`src/lib/calc.ts`) — do NOT reimplement

```ts
totalIncome(month: MonthBudget): number
totalPlanned(month: MonthBudget): number
spentByCategory(month: MonthBudget): Record<string /* categoryId */, number>
                                     // every category present, 0 if unspent
totalSpent(month: MonthBudget): number
surplus(month: MonthBudget): number  // totalIncome - totalSpent
```

Month-key helpers in `src/lib/month.ts`:

```ts
monthKeyOf(date: Date): string        // "YYYY-MM"
currentMonthKey(): string
addMonths(monthKey: string, delta: number): string
formatMonthLabel(monthKey: string): string   // "July 2026"
```

## 5. Storage & schema (`src/lib/storage.ts`)

- localStorage key: **`bujeet-data-v1`**; payload is `JSON.stringify(AppData)`
  with `schemaVersion: 1`.
- Corrupt JSON, wrong schemaVersion, or unavailable localStorage all fall
  back to an empty `AppData` — loading never throws.
- Useful exports: `STORAGE_KEY`, `id()`, `emptyMonth()`, `emptyAppData()`,
  `isValidAppData(value): value is AppData`, `parseAppData(raw)` (pure),
  `loadData()`, `saveData(data)`.
- Export ship: use `isValidAppData` to validate user-supplied JSON before
  calling `replaceAllData` if you want error feedback (`replaceAllData`
  itself no-ops on invalid data).

## 6. CSS conventions (`src/styles/global.css`)

Vanilla CSS only. Global tokens adapt to `prefers-color-scheme` — always use
the variables, never hard-coded colors (exception: rendering a
`Category.color` swatch).

Design tokens:

- Colors: `--color-bg`, `--color-surface`, `--color-surface-2`,
  `--color-border`, `--color-text`, `--color-text-muted`, `--color-accent`,
  `--color-accent-contrast`, `--color-positive`, `--color-negative`,
  `--color-warning`
- Spacing: `--space-1` (0.25rem) … `--space-6` (2rem)
- Radius: `--radius-sm`, `--radius-md`; shadow: `--shadow-card`
- Fonts: `--font-body`, `--font-mono`

Utility classes available everywhere:

- `.card` — surfaced, bordered, padded container
- `.btn` — neutral button; variants `.btn-primary`, `.btn-danger`
- `.input` — text/number/date/select styling

Feature-local styles: import a CSS file from your own feature directory and
prefix classes with your feature name (e.g. `.budget-row`) to avoid
collisions. Do not edit `global.css`.

## 7. Ambient rules

- Every byte of user data stays in the browser. No network calls, no
  analytics, no CDN links, no fonts from the network.
- TypeScript strict mode is on; `npm run build` runs `tsc --noEmit` first
  and must stay clean.
- The Export ship saves files via `file-saver`'s `saveAs` with a Blob
  produced by `exceljs` in the browser.
- Service worker (`sw.js`) is owned by the PWA ship; `src/main.tsx` already
  registers `${BASE_URL}sw.js` in prod builds only. Vite `base` is `'./'`.
