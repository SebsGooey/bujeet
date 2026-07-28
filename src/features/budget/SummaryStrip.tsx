import { formatMoney } from './money';

interface SummaryStripProps {
  income: number;
  planned: number;
  unallocated: number;
  actualSurplus: number;
  currency: string;
}

type Tone = 'neutral' | 'pos' | 'neg';

function toneClass(tone: Tone): string {
  if (tone === 'pos') return ' budget-stat-value--pos';
  if (tone === 'neg') return ' budget-stat-value--neg';
  return '';
}

/** The four headline numbers for the month. */
export default function SummaryStrip({
  income,
  planned,
  unallocated,
  actualSurplus,
  currency,
}: SummaryStripProps) {
  const tiles: { label: string; value: number; tone: Tone; hint: string }[] = [
    {
      label: 'Total income',
      value: income,
      tone: 'neutral',
      hint: 'Sum of all income entries this month',
    },
    {
      label: 'Total planned',
      value: planned,
      tone: 'neutral',
      hint: 'Sum of all category budgets',
    },
    {
      label: 'Unallocated',
      value: unallocated,
      tone: unallocated < 0 ? 'neg' : unallocated > 0 ? 'pos' : 'neutral',
      hint: 'Income minus planned — negative means you planned more than you earn',
    },
    {
      label: 'Actual surplus',
      value: actualSurplus,
      tone: actualSurplus < 0 ? 'neg' : 'pos',
      hint: 'Income minus what was actually spent so far',
    },
  ];

  return (
    <div className="budget-summary">
      {tiles.map((t) => (
        <div key={t.label} className="card budget-stat" title={t.hint}>
          <span className="budget-stat-label">{t.label}</span>
          <span className={`budget-stat-value${toneClass(t.tone)}`}>
            {formatMoney(t.value, currency)}
          </span>
        </div>
      ))}
    </div>
  );
}
