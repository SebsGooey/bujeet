import { useState, type FormEvent, type KeyboardEvent } from 'react';
import type { Category } from '../../lib/types';
import { formatMoney, parseAmount } from './money';

/** Default swatch colors offered for new categories, cycled in order. */
const PALETTE = [
  '#e5484d',
  '#e5943a',
  '#d4b106',
  '#46a758',
  '#12a594',
  '#3a76d6',
  '#8e4ec6',
  '#d6409f',
];

interface CategoriesSectionProps {
  /** Raw store order — this component sorts by sortOrder for display. */
  categories: Category[];
  planned: number;
  currency: string;
  onAdd: (input: { name: string; color: string; planned: number }) => void;
  onUpdate: (
    id: string,
    patch: Partial<{ name: string; color: string; planned: number }>,
  ) => void;
  onRemove: (id: string) => void;
  onMove: (id: string, direction: 'up' | 'down') => void;
}

function blurOnEnter(e: KeyboardEvent<HTMLInputElement>): void {
  if (e.key === 'Enter') e.currentTarget.blur();
}

/**
 * One editable category row: swatch, name, planned amount, reorder, remove.
 * Text/number edits are drafted locally and committed on blur/Enter; color
 * changes commit immediately so the swatch tracks the picker.
 */
function CategoryRow({
  category,
  isFirst,
  isLast,
  onUpdate,
  onRemove,
  onMove,
}: {
  category: Category;
  isFirst: boolean;
  isLast: boolean;
  onUpdate: CategoriesSectionProps['onUpdate'];
  onRemove: CategoriesSectionProps['onRemove'];
  onMove: CategoriesSectionProps['onMove'];
}) {
  const [name, setName] = useState(category.name);
  const [planned, setPlanned] = useState(String(category.planned));

  const commitName = () => {
    const trimmed = name.trim();
    if (trimmed === '') {
      setName(category.name);
      return;
    }
    setName(trimmed);
    if (trimmed !== category.name) onUpdate(category.id, { name: trimmed });
  };

  const commitPlanned = () => {
    const parsed = parseAmount(planned);
    if (parsed === null) {
      setPlanned(String(category.planned));
      return;
    }
    setPlanned(String(parsed));
    if (parsed !== category.planned) onUpdate(category.id, { planned: parsed });
  };

  return (
    <div className="budget-category-row">
      <input
        type="color"
        className="budget-swatch"
        value={category.color}
        onChange={(e) => onUpdate(category.id, { color: e.target.value })}
        aria-label={`Color for ${category.name}`}
        title="Category color"
      />
      <input
        className="input"
        aria-label={`Name for category ${category.name}`}
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={commitName}
        onKeyDown={blurOnEnter}
      />
      <input
        className="input budget-amount-input"
        aria-label={`Planned amount for ${category.name}`}
        type="number"
        min="0"
        step="0.01"
        inputMode="decimal"
        value={planned}
        onChange={(e) => setPlanned(e.target.value)}
        onBlur={commitPlanned}
        onKeyDown={blurOnEnter}
      />
      <button
        type="button"
        className="btn budget-icon-btn"
        aria-label={`Move ${category.name} up`}
        title="Move up"
        disabled={isFirst}
        onClick={() => onMove(category.id, 'up')}
      >
        &uarr;
      </button>
      <button
        type="button"
        className="btn budget-icon-btn"
        aria-label={`Move ${category.name} down`}
        title="Move down"
        disabled={isLast}
        onClick={() => onMove(category.id, 'down')}
      >
        &darr;
      </button>
      <button
        type="button"
        className="btn btn-danger budget-icon-btn"
        aria-label={`Remove category ${category.name}`}
        title="Remove"
        onClick={() => onRemove(category.id)}
      >
        &times;
      </button>
    </div>
  );
}

export default function CategoriesSection({
  categories,
  planned,
  currency,
  onAdd,
  onUpdate,
  onRemove,
  onMove,
}: CategoriesSectionProps) {
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(PALETTE[0]);
  const [newPlanned, setNewPlanned] = useState('');
  const [error, setError] = useState<string | null>(null);

  const sorted = [...categories].sort((a, b) => a.sortOrder - b.sortOrder);

  function handleAdd(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const name = newName.trim();
    if (name === '') {
      setError('Give this category a name first.');
      return;
    }
    const amount = parseAmount(newPlanned);
    if (amount === null) {
      setError('Enter a valid planned amount (0 or more).');
      return;
    }
    onAdd({ name, color: newColor, planned: amount });
    setNewName('');
    setNewPlanned('');
    // Rotate to the next palette color for the next category.
    setNewColor(PALETTE[(PALETTE.indexOf(newColor) + 1) % PALETTE.length]);
    setError(null);
  }

  return (
    <section className="card budget-section" aria-labelledby="budget-categories-heading">
      <div className="budget-section-head">
        <h3 id="budget-categories-heading">Categories</h3>
        <span className="budget-section-total">Planned: {formatMoney(planned, currency)}</span>
      </div>

      {sorted.length === 0 ? (
        <p className="budget-empty">No categories yet — sketch out your plan below.</p>
      ) : (
        <div className="budget-rows">
          {sorted.map((category, i) => (
            <CategoryRow
              key={category.id}
              category={category}
              isFirst={i === 0}
              isLast={i === sorted.length - 1}
              onUpdate={onUpdate}
              onRemove={onRemove}
              onMove={onMove}
            />
          ))}
        </div>
      )}

      <form className="budget-add-form budget-add-form--category" onSubmit={handleAdd}>
        <input
          type="color"
          className="budget-swatch"
          aria-label="New category color"
          title="New category color"
          value={newColor}
          onChange={(e) => setNewColor(e.target.value)}
        />
        <input
          className="input"
          placeholder="e.g. Groceries"
          aria-label="New category name"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
        />
        <input
          className="input budget-amount-input"
          placeholder="0.00"
          aria-label="New category planned amount"
          type="number"
          min="0"
          step="0.01"
          inputMode="decimal"
          value={newPlanned}
          onChange={(e) => setNewPlanned(e.target.value)}
        />
        <button type="submit" className="btn btn-primary">
          Add category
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
