import { useState, type FormEvent, type KeyboardEvent } from 'react';
import type { IncomeEntry } from '../../lib/types';
import { formatMoney, parseAmount } from './money';

interface IncomeSectionProps {
  incomes: IncomeEntry[];
  total: number;
  currency: string;
  onAdd: (input: { label: string; amount: number }) => void;
  onUpdate: (id: string, patch: Partial<{ label: string; amount: number }>) => void;
  onRemove: (id: string) => void;
}

function blurOnEnter(e: KeyboardEvent<HTMLInputElement>): void {
  if (e.key === 'Enter') e.currentTarget.blur();
}

/**
 * One editable income row. Edits are drafted locally and committed on
 * blur/Enter; empty labels and unparseable amounts quietly revert.
 */
function IncomeRow({
  entry,
  onUpdate,
  onRemove,
}: {
  entry: IncomeEntry;
  onUpdate: IncomeSectionProps['onUpdate'];
  onRemove: IncomeSectionProps['onRemove'];
}) {
  const [label, setLabel] = useState(entry.label);
  const [amount, setAmount] = useState(String(entry.amount));

  const commitLabel = () => {
    const trimmed = label.trim();
    if (trimmed === '') {
      setLabel(entry.label);
      return;
    }
    setLabel(trimmed);
    if (trimmed !== entry.label) onUpdate(entry.id, { label: trimmed });
  };

  const commitAmount = () => {
    const parsed = parseAmount(amount);
    if (parsed === null) {
      setAmount(String(entry.amount));
      return;
    }
    setAmount(String(parsed));
    if (parsed !== entry.amount) onUpdate(entry.id, { amount: parsed });
  };

  return (
    <div className="budget-income-row">
      <input
        className="input"
        aria-label={`Label for income ${entry.label}`}
        value={label}
        onChange={(e) => setLabel(e.target.value)}
        onBlur={commitLabel}
        onKeyDown={blurOnEnter}
      />
      <input
        className="input budget-amount-input"
        aria-label={`Amount for income ${entry.label}`}
        type="number"
        min="0"
        step="0.01"
        inputMode="decimal"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        onBlur={commitAmount}
        onKeyDown={blurOnEnter}
      />
      <button
        type="button"
        className="btn btn-danger budget-icon-btn"
        aria-label={`Remove income ${entry.label}`}
        title="Remove"
        onClick={() => onRemove(entry.id)}
      >
        &times;
      </button>
    </div>
  );
}

export default function IncomeSection({
  incomes,
  total,
  currency,
  onAdd,
  onUpdate,
  onRemove,
}: IncomeSectionProps) {
  const [newLabel, setNewLabel] = useState('');
  const [newAmount, setNewAmount] = useState('');
  const [error, setError] = useState<string | null>(null);

  function handleAdd(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const label = newLabel.trim();
    if (label === '') {
      setError('Give this income a name first.');
      return;
    }
    const amount = parseAmount(newAmount);
    if (amount === null) {
      setError('Enter a valid amount (0 or more).');
      return;
    }
    onAdd({ label, amount });
    setNewLabel('');
    setNewAmount('');
    setError(null);
  }

  return (
    <section className="card budget-section" aria-labelledby="budget-income-heading">
      <div className="budget-section-head">
        <h3 id="budget-income-heading">Income</h3>
        <span className="budget-section-total">Total: {formatMoney(total, currency)}</span>
      </div>

      {incomes.length === 0 ? (
        <p className="budget-empty">No income yet — add your first entry below.</p>
      ) : (
        <div className="budget-rows">
          {incomes.map((entry) => (
            <IncomeRow key={entry.id} entry={entry} onUpdate={onUpdate} onRemove={onRemove} />
          ))}
        </div>
      )}

      <form className="budget-add-form budget-add-form--income" onSubmit={handleAdd}>
        <input
          className="input"
          placeholder="e.g. Salary"
          aria-label="New income label"
          value={newLabel}
          onChange={(e) => setNewLabel(e.target.value)}
        />
        <input
          className="input budget-amount-input"
          placeholder="0.00"
          aria-label="New income amount"
          type="number"
          min="0"
          step="0.01"
          inputMode="decimal"
          value={newAmount}
          onChange={(e) => setNewAmount(e.target.value)}
        />
        <button type="submit" className="btn btn-primary">
          Add income
        </button>
      </form>
      {error !== null && (
        <p className="budget-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
