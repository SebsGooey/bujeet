import { surplus, totalIncome, totalPlanned } from '../../lib/calc';
import { addMonths, formatMonthLabel } from '../../lib/month';
import { useMonth, useMonthKey, useSettings } from '../../state/store';
import CategoriesSection from './CategoriesSection';
import IncomeSection from './IncomeSection';
import SummaryStrip from './SummaryStrip';
import './budget.css';

/**
 * Budget tab: plan the month. Income entries, planned categories (with
 * reordering), copy-from-previous-month, and a live summary strip.
 * All math comes from src/lib/calc.ts; all state flows through the store.
 */
export default function BudgetTab() {
  const { monthKey } = useMonthKey();
  const { currency } = useSettings();
  const {
    month,
    addIncome,
    updateIncome,
    removeIncome,
    addCategory,
    updateCategory,
    removeCategory,
    moveCategory,
    copyFromPreviousMonth,
    getAllData,
  } = useMonth(monthKey);

  const income = totalIncome(month);
  const planned = totalPlanned(month);
  const unallocated = income - planned;
  const actualSurplus = surplus(month);

  const prevKey = addMonths(monthKey, -1);
  const prevMonth = getAllData().months[prevKey];
  const prevHasPlan =
    prevMonth !== undefined &&
    (prevMonth.incomes.length > 0 || prevMonth.categories.length > 0);
  const monthHasData =
    month.incomes.length > 0 || month.categories.length > 0 || month.expenses.length > 0;

  function handleCopyFromPrevious() {
    if (!prevHasPlan) return;
    if (monthHasData) {
      const ok = window.confirm(
        `Copy the plan from ${formatMonthLabel(prevKey)}?\n\n` +
          `This REPLACES ${formatMonthLabel(monthKey)}'s income entries and categories, ` +
          `and DELETES all expenses already logged this month.`,
      );
      if (!ok) return;
    }
    copyFromPreviousMonth();
  }

  function handleRemoveCategory(id: string) {
    const category = month.categories.find((c) => c.id === id);
    const expenseCount = month.expenses.filter((e) => e.categoryId === id).length;
    if (expenseCount > 0) {
      const ok = window.confirm(
        `Remove "${category?.name ?? 'this category'}"? The ${expenseCount} expense${
          expenseCount === 1 ? '' : 's'
        } logged against it will be deleted too.`,
      );
      if (!ok) return;
    }
    removeCategory(id);
  }

  return (
    <div className="budget-tab">
      <div className="budget-toolbar">
        <h2>Budget for {formatMonthLabel(monthKey)}</h2>
        <button
          type="button"
          className="btn"
          onClick={handleCopyFromPrevious}
          disabled={!prevHasPlan}
          title={
            prevHasPlan
              ? `Copy income and categories from ${formatMonthLabel(prevKey)}`
              : `No plan found in ${formatMonthLabel(prevKey)}`
          }
        >
          Copy from previous month
        </button>
      </div>

      <SummaryStrip
        income={income}
        planned={planned}
        unallocated={unallocated}
        actualSurplus={actualSurplus}
        currency={currency}
      />

      <IncomeSection
        incomes={month.incomes}
        total={income}
        currency={currency}
        onAdd={addIncome}
        onUpdate={updateIncome}
        onRemove={removeIncome}
      />

      <CategoriesSection
        categories={month.categories}
        planned={planned}
        currency={currency}
        onAdd={addCategory}
        onUpdate={updateCategory}
        onRemove={handleRemoveCategory}
        onMove={moveCategory}
      />
    </div>
  );
}
