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
        className="glass bottom-nav pointer-events-auto flex w-full max-w-[380px] items-center justify-between px-2 py-1.5"
      >
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id;
          return (
            <React.Fragment key={id}>
              {id === 'review' && (
                <button type="button" aria-label="Add expense" onClick={() => quickAdd(true)}
                  className="btn btn-round mx-1">
                  <Plus aria-hidden className="h-6 w-6" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setActiveTab(id)}
                aria-label={label}
                aria-current={isActive ? 'page' : undefined}
                className="nav-item relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full py-1.5 text-[10px] font-bold min-[380px]:text-[11px]"
              >
                <div className="relative">
                  <Icon className={`h-[18px] w-[18px] ${isActive ? 'stroke-[2.3]' : 'stroke-[1.9]'}`} />
                  {id === 'review' && reviewCount > 0 && (
                    <span aria-hidden className="solid-accent tabular-nums absolute -top-1.5 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-bold">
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
