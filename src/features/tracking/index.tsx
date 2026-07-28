import { useMemo, useState, type FormEvent } from 'react';
import { useMonth, useMonthKey, useSettings } from '../../state/store';
import {
  spentByCategory,
  surplus,
  totalIncome,
  totalPlanned,
  totalSpent,
} from '../../lib/calc';
import { formatMonthLabel } from '../../lib/month';
import type { Category, Expense } from '../../lib/types';
import {
  categoryProgress,
  formatDay,
  formatMoney,
  parseAmount,
  sortedCategories,
  sortedExpenses,
  todayISO,
} from './lib';
import './tracking.css';

// ---------------------------------------------------------------------------
// Spending tab: month summary strip + planned-vs-actual dashboard + expense log
// ---------------------------------------------------------------------------

export default function TrackingTab() {
  const { monthKey } = useMonthKey();
  const { month, addExpense, updateExpense, removeExpense } = useMonth(monthKey);
  const { currency } = useSettings();

  const categories = useMemo(() => sortedCategories(month), [month]);
  const expenses = useMemo(() => sortedExpenses(month), [month]);
  const spent = useMemo(() => spentByCategory(month), [month]);
  const categoryById = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );

  const income = totalIncome(month);
  const planned = totalPlanned(month);
  const spentTotal = totalSpent(month);
  const remaining = surplus(month);
  const monthLabel = formatMonthLabel(monthKey);

  return (
    <div className="tracking">
      <section className="tracking-summary" aria-label={`Summary for ${monthLabel}`}>
        <SummaryStat label="Income" value={formatMoney(currency, income)} />
        <SummaryStat label="Planned" value={formatMoney(currency, planned)} />
        <SummaryStat label="Spent" value={formatMoney(currency, spentTotal)} />
        <SummaryStat
          label="Remaining"
          value={formatMoney(currency, remaining)}
          tone={remaining < 0 ? 'negative' : 'positive'}
          badge={remaining < 0 ? 'Overspent' : undefined}
        />
      </section>

      <section className="card">
        <h2 className="tracking-heading">Planned vs actual · {monthLabel}</h2>
        {categories.length === 0 ? (
          <p className="tracking-empty">
            No categories yet for this month. Head over to the{' '}
            <strong>Budget</strong> tab to plan some categories, then log your
            spending here.
          </p>
        ) : (
          <ul className="tracking-dash">
            {categories.map((c) => (
              <DashboardRow
                key={c.id}
                category={c}
                spent={spent[c.id] ?? 0}
                currency={currency}
              />
            ))}
          </ul>
        )}
      </section>

      <section className="card">
        <h2 className="tracking-heading">Expense log</h2>
        <ExpenseForm categories={categories} onAdd={addExpense} />
        {expenses.length === 0 ? (
          <p className="tracking-empty">No expenses logged for {monthLabel} yet.</p>
        ) : (
          <ul className="tracking-exp-list">
            {expenses.map((e) => (
              <ExpenseRow
                key={e.id}
                expense={e}
                categories={categories}
                category={categoryById.get(e.categoryId)}
                currency={currency}
                onSave={(patch) => updateExpense(e.id, patch)}
                onDelete={() => removeExpense(e.id)}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Summary strip
// ---------------------------------------------------------------------------

function SummaryStat({
  label,
  value,
  tone,
  badge,
}: {
  label: string;
  value: string;
  tone?: 'positive' | 'negative';
  badge?: string;
}) {
  const toneClass =
    tone === 'negative'
      ? ' tracking-stat--negative'
      : tone === 'positive'
        ? ' tracking-stat--positive'
        : '';
  return (
    <div className={`tracking-stat card${toneClass}`}>
      <span className="tracking-stat-label">{label}</span>
      <span className="tracking-stat-value">{value}</span>
      {badge && <span className="tracking-badge tracking-badge--alarm">{badge}</span>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Dashboard row (one per category)
// ---------------------------------------------------------------------------

function DashboardRow({
  category,
  spent,
  currency,
}: {
  category: Category;
  spent: number;
  currency: string;
}) {
  const prog = categoryProgress(spent, category.planned);
  return (
    <li className="tracking-dash-row">
      <div className="tracking-dash-top">
        <span
          className="tracking-swatch"
          style={{ background: category.color }}
          aria-hidden="true"
        />
        <span className="tracking-dash-name">{category.name}</span>
        {prog.over && (
          <span className="tracking-badge tracking-badge--alarm">Over budget</span>
        )}
        <span className="tracking-dash-amounts">
          <strong className={prog.over ? 'tracking-amount--over' : undefined}>
            {formatMoney(currency, spent)}
          </strong>
          <span className="tracking-muted"> / {formatMoney(currency, category.planned)}</span>
        </span>
      </div>
      <div className="tracking-dash-bar-wrap">
        <div
          className="tracking-bar"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(prog.fillPct)}
          aria-label={`${category.name}: spent ${formatMoney(currency, spent)} of ${formatMoney(currency, category.planned)} planned`}
        >
          <div
            className={`tracking-bar-fill${prog.over ? ' tracking-bar-fill--over' : ''}`}
            style={{
              width: `${prog.fillPct}%`,
              // Over-budget bars use the danger token via CSS; otherwise the
              // category's own color (the one allowed hard-coded color source).
              background: prog.over ? undefined : category.color,
            }}
          />
        </div>
        <span className="tracking-pct">{prog.label}</span>
      </div>
    </li>
  );
}

// ---------------------------------------------------------------------------
// Add-expense form
// ---------------------------------------------------------------------------

function ExpenseForm({
  categories,
  onAdd,
}: {
  categories: Category[];
  onAdd: (input: { categoryId: string; date: string; note: string; amount: number }) => void;
}) {
  const [date, setDate] = useState(todayISO);
  const [categoryId, setCategoryId] = useState('');
  const [note, setNote] = useState('');
  const [amountRaw, setAmountRaw] = useState('');
  const [error, setError] = useState<string | null>(null);

  const disabled = categories.length === 0;
  // If the chosen category vanished (deleted in Budget tab), fall back to first.
  const effectiveCategoryId =
    categoryId && categories.some((c) => c.id === categoryId)
      ? categoryId
      : (categories[0]?.id ?? '');

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (disabled) return;
    const amount = parseAmount(amountRaw);
    if (amount === null) {
      setError('Enter an amount greater than 0.');
      return;
    }
    if (!effectiveCategoryId) {
      setError('Pick a category first.');
      return;
    }
    onAdd({
      categoryId: effectiveCategoryId,
      date: date || todayISO(),
      note: note.trim(),
      amount,
    });
    // Keep date + category for rapid multi-entry; clear the rest.
    setNote('');
    setAmountRaw('');
    setError(null);
  }

  return (
    <form className="tracking-form" onSubmit={handleSubmit}>
      <div className="tracking-form-fields">
        <label className="tracking-field">
          <span className="tracking-field-label">Date</span>
          <input
            className="input"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            disabled={disabled}
          />
        </label>
        <label className="tracking-field">
          <span className="tracking-field-label">Category</span>
          <select
            className="input"
            value={effectiveCategoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            disabled={disabled}
            required
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="tracking-field tracking-field--grow">
          <span className="tracking-field-label">Note</span>
          <input
            className="input"
            type="text"
            placeholder="e.g. groceries at the market"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            disabled={disabled}
          />
        </label>
        <label className="tracking-field tracking-field--amount">
          <span className="tracking-field-label">Amount</span>
          <input
            className="input"
            type="number"
            inputMode="decimal"
            min="0.01"
            step="0.01"
            placeholder="0.00"
            value={amountRaw}
            onChange={(e) => setAmountRaw(e.target.value)}
            disabled={disabled}
          />
        </label>
        <button className="btn btn-primary tracking-form-submit" type="submit" disabled={disabled}>
          Add
        </button>
      </div>
      {disabled && (
        <p className="tracking-form-hint">
          Add categories in the <strong>Budget</strong> tab to start logging expenses.
        </p>
      )}
      {error && !disabled && (
        <p className="tracking-form-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}

// ---------------------------------------------------------------------------
// Expense list row (display + inline edit)
// ---------------------------------------------------------------------------

function ExpenseRow({
  expense,
  categories,
  category,
  currency,
  onSave,
  onDelete,
}: {
  expense: Expense;
  categories: Category[];
  category: Category | undefined;
  currency: string;
  onSave: (patch: Partial<Omit<Expense, 'id'>>) => void;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <ExpenseRowEditor
        expense={expense}
        categories={categories}
        onCancel={() => setEditing(false)}
        onSave={(patch) => {
          onSave(patch);
          setEditing(false);
        }}
      />
    );
  }

  return (
    <li className="tracking-exp-row">
      <span className="tracking-exp-date">{formatDay(expense.date)}</span>
      <span className="tracking-exp-cat">
        <span
          className="tracking-swatch"
          style={{ background: category?.color ?? 'var(--color-border)' }}
          aria-hidden="true"
        />
        {category?.name ?? 'Unknown'}
      </span>
      <span className="tracking-exp-note">{expense.note || <span className="tracking-muted">—</span>}</span>
      <span className="tracking-exp-amount">{formatMoney(currency, expense.amount)}</span>
      <span className="tracking-exp-actions">
        <button className="btn tracking-btn-sm" type="button" onClick={() => setEditing(true)}>
          Edit
        </button>
        <button className="btn btn-danger tracking-btn-sm" type="button" onClick={onDelete}>
          Delete
        </button>
      </span>
    </li>
  );
}

function ExpenseRowEditor({
  expense,
  categories,
  onSave,
  onCancel,
}: {
  expense: Expense;
  categories: Category[];
  onSave: (patch: Partial<Omit<Expense, 'id'>>) => void;
  onCancel: () => void;
}) {
  const [date, setDate] = useState(expense.date);
  const [categoryId, setCategoryId] = useState(expense.categoryId);
  const [note, setNote] = useState(expense.note);
  const [amountRaw, setAmountRaw] = useState(String(expense.amount));
  const [error, setError] = useState<string | null>(null);

  function handleSave(e: FormEvent) {
    e.preventDefault();
    const amount = parseAmount(amountRaw);
    if (amount === null) {
      setError('Enter an amount greater than 0.');
      return;
    }
    onSave({
      date: date || expense.date,
      categoryId,
      note: note.trim(),
      amount,
    });
  }

  return (
    <li className="tracking-exp-row tracking-exp-row--editing">
      <form className="tracking-exp-edit" onSubmit={handleSave}>
        <input
          className="input"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          aria-label="Date"
        />
        <select
          className="input"
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          aria-label="Category"
        >
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <input
          className="input tracking-exp-edit-note"
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          aria-label="Note"
        />
        <input
          className="input tracking-exp-edit-amount"
          type="number"
          inputMode="decimal"
          min="0.01"
          step="0.01"
          value={amountRaw}
          onChange={(e) => setAmountRaw(e.target.value)}
          aria-label="Amount"
        />
        <span className="tracking-exp-actions">
          <button className="btn btn-primary tracking-btn-sm" type="submit">
            Save
          </button>
          <button className="btn tracking-btn-sm" type="button" onClick={onCancel}>
            Cancel
          </button>
        </span>
        {error && (
          <p className="tracking-form-error" role="alert">
            {error}
          </p>
        )}
      </form>
    </li>
  );
}
