import { useState } from 'react';
import { useMonthKey, useSettings } from './state/store';
import { formatMonthLabel } from './lib/month';
import BudgetTab from './features/budget/index';
import TrackingTab from './features/tracking/index';
import ExportTab from './features/export/index';

const CURRENCIES = ['$', '€', '£', '¥', '₹', 'CHF', 'kr'];

type TabId = 'budget' | 'spending' | 'export';

const TABS: { id: TabId; label: string }[] = [
  { id: 'budget', label: 'Budget' },
  { id: 'spending', label: 'Spending' },
  { id: 'export', label: 'Export' },
];

export default function App() {
  const { currency, setCurrency } = useSettings();
  const { monthKey, nextMonth, prevMonth } = useMonthKey();
  const [tab, setTab] = useState<TabId>('budget');

  return (
    <div className="app-shell">
      <header className="app-header">
        <h1 className="app-title">Bujeet</h1>
        <nav className="month-nav" aria-label="Month">
          <button type="button" className="btn" onClick={prevMonth} aria-label="Previous month">
            &larr;
          </button>
          <span className="month-nav-label">{formatMonthLabel(monthKey)}</span>
          <button type="button" className="btn" onClick={nextMonth} aria-label="Next month">
            &rarr;
          </button>
        </nav>
        <select
          className="input"
          value={currency}
          onChange={(e) => setCurrency(e.target.value)}
          aria-label="Currency"
        >
          {(CURRENCIES.includes(currency) ? CURRENCIES : [currency, ...CURRENCIES]).map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </header>

      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={`tab${tab === t.id ? ' active' : ''}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <main className="tab-panel">
        {tab === 'budget' && <BudgetTab />}
        {tab === 'spending' && <TrackingTab />}
        {tab === 'export' && <ExportTab />}
      </main>
    </div>
  );
}
