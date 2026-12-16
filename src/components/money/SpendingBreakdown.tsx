import { useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts';
import { useSpendingBreakdown } from '../../store/usePockoStore';
import { formatIDR } from '../../utils/currency';

interface SpendingBreakdownProps {
  embedded?: boolean;
  onBack?: () => void;
}

export function SpendingBreakdown({ embedded = false, onBack }: SpendingBreakdownProps) {
  const [period, setPeriod] = useState<'week' | 'month'>('month');
  const [selected, setSelected] = useState<string | null>(null);
  const data = useSpendingBreakdown(period);
  const activeCategory = data.categories.find((category) => category.id === selected);

  return (
    <div className={embedded ? 'w-full' : 'mx-auto w-full max-w-[430px] px-4 pt-4 pb-28'}>
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {onBack && (
            <button type="button" aria-label="Back to Money" onClick={onBack}
              className="icon-btn">
              <ChevronLeft className="h-5 w-5" />
            </button>
          )}
          <div>
            <h2 className="text-xl font-extrabold">Spending Breakdown</h2>
            <p className="tabular-nums text-xs text-muted">{data.dateRange}</p>
          </div>
        </div>
        <div className="segments w-full sm:w-auto" aria-label="Spending period">
          {(['week', 'month'] as const).map((option) => (
            <button key={option} type="button" aria-pressed={period === option}
              onClick={() => { setPeriod(option); setSelected(null); }}
              className="capitalize">
              {option === 'week' ? 'Week' : 'Month'}
            </button>
          ))}
        </div>
      </header>

      <div className="pocko-card mt-4 p-4 text-center">
        {data.categories.length > 0 ? (
          <>
            <div className="relative mx-auto h-[210px] w-full max-w-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={data.categories} dataKey="amount" nameKey="name" innerRadius={62} outerRadius={90}
                    paddingAngle={data.categories.length > 1 ? 2 : 0} cornerRadius={4} stroke="none"
                    onClick={(_, index) => {
                      const category = data.categories[index];
                      if (category) setSelected((current) => current === category.id ? null : category.id);
                    }}>
                    {data.categories.map((category) => (
                      <Cell key={category.id} fill={category.color}
                        opacity={activeCategory && activeCategory.id !== category.id ? 0.35 : 1}
                        className="cursor-pointer" />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="max-w-28 truncate text-[11px] font-semibold text-muted">
                  {activeCategory?.name ?? 'Total spending'}
                </span>
                <strong className="tabular-nums text-lg">{formatIDR(activeCategory?.amount ?? data.totalSpent)}</strong>
                {activeCategory && <span className="tabular-nums text-xs text-muted">{activeCategory.percentage.toLocaleString('en-GB')}%</span>}
              </div>
            </div>
            <p className={`tabular-nums text-xs font-semibold ${data.difference && data.difference > 0
              ? 'text-rose-700 dark:text-rose-300' : 'text-muted'}`}>{data.deltaLabel}</p>
          </>
        ) : (
          <div className="py-7">
            <strong className="tabular-nums block text-2xl">{formatIDR(0)}</strong>
            <p className="mt-1 text-sm text-muted">No expenses {data.periodLabel.toLowerCase()}.</p>
          </div>
        )}
      </div>

      {data.categories.length > 0 && (
        <ul className="pocko-card mt-3.5 divide-y divide-zinc-900/6 overflow-hidden dark:divide-white/8">
          {data.categories.map((category) => (
            <li key={category.id}>
              <button type="button" aria-pressed={activeCategory?.id === category.id}
                onClick={() => setSelected((current) => current === category.id ? null : category.id)}
                className="choice flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-sm font-bold">
                <span className="flex min-w-0 items-center gap-2">
                  <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: category.color }} />
                  <span className="wrap-break-word">{category.name}</span>
                </span>
                <span className="tabular-nums flex shrink-0 gap-3 text-right">
                  <span className="text-xs text-muted">{category.percentage.toLocaleString('en-GB')}%</span>
                  <span>{formatIDR(category.amount)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
