import { useState } from 'react';
import { formatIDR, formatIDRCompact } from '../../utils/currency';
import type { spendingBars } from '../../utils/homeSpending';

export function SpendChart({ data }: { data: ReturnType<typeof spendingBars> }) {
  const [selected, setSelected] = useState<string>();
  const active = data.find((bar) => bar.detail === selected) ?? data.find((bar) => bar.current);
  const max = Math.max(1, ...data.map((bar) => bar.amount));

  return (
    <div className="spend-chart" role="group" aria-label="Spending by period">
      <div className="text-muted flex h-6 items-center justify-center gap-2 text-[11px] font-semibold" aria-live="polite">
        {active && <><span>{active.detail}</span><strong className="tone-accent tabular-nums">{formatIDR(active.amount)}</strong></>}
      </div>
      <div className="flex h-[calc(100%-1.5rem)] overflow-x-auto">
        {data.map((bar) => {
          const highlighted = bar === active;
          return (
            <button key={bar.detail} type="button" aria-pressed={highlighted}
              aria-label={bar.detail + ', ' + formatIDR(bar.amount)}
              onClick={() => setSelected(highlighted ? undefined : bar.detail)}
              className="flex min-w-8 flex-1 flex-col items-center gap-1 rounded-lg text-[10px] font-semibold focus-visible:-outline-offset-2">
              <span className="flex min-h-0 w-full flex-1 flex-col items-center justify-end">
                {bar.amount > 0 && <span className="text-muted tabular-nums text-[9px]">{formatIDRCompact(bar.amount).slice(2)}</span>}
                <span className="w-[55%] max-w-7 shrink-0 rounded-t-md rounded-b-sm transition-[height]"
                  style={{ height: bar.amount ? 'max(4px, ' + (bar.amount / max * 76) + '%)' : 3,
                    background: highlighted ? 'var(--pine)' : bar.amount ? 'var(--chart-secondary)' : 'var(--line)' }} />
              </span>
              <span className={highlighted ? 'solid-accent rounded-full px-1.5 py-0.5' : 'text-muted py-0.5'}>{bar.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
