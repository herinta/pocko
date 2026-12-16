import React from 'react';
import { Home, Plus, Layers, Trophy, Wallet } from 'lucide-react';
import { usePockoStore } from '../../store/usePockoStore';
import type { TabId } from '../../types/pocko';

const NAV_ITEMS: { id: TabId; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'money', label: 'Money', icon: Wallet },
  { id: 'review', label: 'Review', icon: Layers },
  { id: 'challenges', label: 'Challenges', icon: Trophy },
];

export const BottomNav: React.FC = () => {
  const activeTab = usePockoStore((s) => s.activeTab);
  const setActiveTab = usePockoStore((s) => s.setActiveTab);
  const quickAdd = usePockoStore((s) => s.setQuickAddSpendOpen);
  const reviewCount = usePockoStore((s) => s.reviewQueue.length);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-30 flex justify-center px-4 lg:hidden">
      <nav
        aria-label="Primary navigation"
        className="pointer-events-auto flex w-full max-w-[360px] items-center justify-between rounded-full border border-zinc-900/8 bg-white/92 px-2 py-1.5 shadow-[0_14px_34px_-10px_rgba(24,24,27,0.18)] backdrop-blur-xl dark:border-white/10 dark:bg-[#16232D]/92 dark:shadow-[0_18px_40px_-10px_rgba(0,0,0,0.65)]"
      >
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id;
          return (
            <React.Fragment key={id}>
              {id === 'review' && (
                <button type="button" aria-label="Add expense" onClick={() => quickAdd(true)}
                  className="mx-1 grid h-12 w-12 shrink-0 cursor-pointer place-items-center rounded-full bg-blue-600 text-white shadow-md transition hover:bg-blue-700 active:scale-95">
                  <Plus aria-hidden className="h-6 w-6" />
                </button>
              )}
            <button
              type="button"
              onClick={() => setActiveTab(id)}
              className={`relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full py-1.5 text-[10px] min-[380px]:text-[11px] font-semibold transition-all ${
                isActive
                  ? 'bg-zinc-900/6 text-zinc-900 dark:bg-white/10 dark:text-white'
                  : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              <div className="relative">
                <Icon className={`h-[18px] w-[18px] ${isActive ? 'stroke-[2.3]' : 'stroke-[1.9]'}`} />
                {id === 'review' && reviewCount > 0 && (
                  <span className="tabular-nums absolute -top-1.5 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-blue-600 px-1 text-[9px] font-bold text-white shadow-sm">
                    {reviewCount}
                  </span>
                )}
              </div>
              <span>{label}</span>
            </button>
            </React.Fragment>
          );
        })}
      </nav>
    </div>
  );
};
