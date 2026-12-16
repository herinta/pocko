import { categoryLabel } from '../../data/expenseCategories';
import React from 'react';
import { MessageCircle, Sparkles } from 'lucide-react';
import { useDaySnapshots, usePockoStore } from '../../store/usePockoStore';
import { formatIDR, formatIDRCompact } from '../../utils/currency';
import { ChallengesView } from '../challenges/ChallengesView';
import { HomeView } from '../home/HomeView';
import { SpendDatePicker } from '../home/SpendDatePicker';
import { BudgetPage } from '../money/BudgetPage';
import { MoneyPage, MoneyView } from '../money/MoneyView';
import { SpendingBreakdown } from '../money/SpendingBreakdown';
import { ReviewDeckView } from '../review/ReviewDeckView';
import { SettingsButton } from '../shared/SettingsButton';
import { DesktopSidebar } from './DesktopSidebar';

export const DesktopBentoDashboard: React.FC = () => {
  const activeTab = usePockoStore((s) => s.activeTab);
  const moneySubView = usePockoStore((s) => s.moneySubView);
  const setMoneySubView = usePockoStore((s) => s.setMoneySubView);
  const selectedDay = usePockoStore((s) => s.selectedDay);
  const daySnapshots = useDaySnapshots();
  const setAiOpen = usePockoStore((s) => s.setAiOpen);
  const coffeeChallenge = usePockoStore((s) => s.coffeeChallenge);
  const reviewedTransactions = usePockoStore((s) => s.reviewedTransactions);
  const reviewCount = usePockoStore((s) => s.reviewQueue.length);
  const showMoneyDetail = activeTab === 'money' && moneySubView !== 'overview';

  const tabTitles: Record<typeof activeTab, { title: string; subtitle: string }> = {
    home: {
      title: 'Mindful Money Overview',
      subtitle: 'Daily spending, balances and upcoming bills.',
    },
    money: {
      title: 'Accounts & Spending',
      subtitle: 'Balances, budgets, bills and transaction history.',
    },
    review: {
      title: 'Mindful Spend Review Studio',
      subtitle: 'Swipe or use arrow keys (← Regret, ↓ Okay, → Worth it) to reflect on recent spends.',
    },
    challenges: {
      title: 'Saving challenges',
      subtitle: 'Track your coffee and lunch savings.',
    },
  };

  return (
    <div className="hidden min-h-dvh w-full text-zinc-900 lg:flex dark:text-white">
      <DesktopSidebar />

      <main className={'min-w-0 flex-1 px-7 py-6 xl:px-10 ' + (activeTab === 'home' ? 'flex h-dvh flex-col' : '')}>
        {/* Top Desktop Bar */}
        {!showMoneyDetail && <header className="mx-auto flex w-full max-w-[1260px] flex-wrap items-center justify-between gap-4 pb-6">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
              {tabTitles[activeTab].title}
            </h1>
            <p className="mt-0.5 text-xs font-medium text-muted">
              {tabTitles[activeTab].subtitle}
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            {activeTab === 'home' && <SpendDatePicker snapshots={daySnapshots} desktop />}

            {/* Notification pill echoing lockscreen mockup */}
            {coffeeChallenge.title && <div className="tint hidden items-center gap-2 rounded-full px-3.5 py-1.5 text-[11px] font-bold xl:flex">
              <Sparkles className="h-3.5 w-3.5" />
              <span className="tabular-nums">
                Coffee day {coffeeChallenge.currentDay}: {formatIDRCompact(coffeeChallenge.keptSoFar)} kept
              </span>
            </div>}

            <button
              type="button"
              onClick={() => setAiOpen(true)}
              className="btn btn-sm"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>AI Simulator</span>
            </button>
            <SettingsButton />
          </div>
        </header>}

        {/* Bento Views */}
        <div className="mx-auto min-h-0 w-full max-w-[1260px] flex-1">
          {activeTab === 'home' && (
            <div className="desktop-overview grid h-full grid-cols-2 gap-6">
              <section className="pocko-card meadow-panel min-h-0 min-w-0 p-5">
                <HomeView embedded />
              </section>
              <section className="pocko-card peach-panel min-h-0 min-w-0 p-5">
                <MoneyView embedded />
              </section>
            </div>
          )}

          {activeTab === 'money' && moneySubView !== 'overview' && moneySubView !== 'budget' && moneySubView !== 'breakdown' && (
            <MoneyPage key={moneySubView} view={moneySubView} />
          )}
          {activeTab === 'money' && moneySubView === 'budget' && (
            <BudgetPage onBack={() => setMoneySubView('overview')} />
          )}
          {activeTab === 'money' && moneySubView === 'breakdown' && (
            <div className="mx-auto max-w-3xl">
              <SpendingBreakdown embedded onBack={() => setMoneySubView('overview')} />
            </div>
          )}
          {activeTab === 'money' && moneySubView === 'overview' && (
            <div className="grid grid-cols-12 gap-6">
              <div className="pocko-card peach-panel col-span-6 p-6">
                <MoneyView embedded />
              </div>
              <div className="col-span-6">
                <SpendingBreakdown embedded />
              </div>
            </div>
          )}

          {activeTab === 'review' && (
            <div className="grid grid-cols-12 gap-6">
              <div className="pocko-card col-span-7 flex flex-col items-center justify-center p-8">
                <ReviewDeckView embedded />
              </div>

              <div className="col-span-5 space-y-5">
                <div className="pocko-card p-5">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 tone-accent" />
                    <h2 className="text-base font-extrabold text-zinc-900 dark:text-white">
                      Reflection Log
                    </h2>
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    Snapshot: {(daySnapshots.custom ?? daySnapshots[selectedDay]).label} · {reviewCount} spends remaining in queue.
                  </p>

                  {reviewedTransactions.length === 0 ? (
                    <div className="inset-panel text-muted mt-4 p-4 text-xs">
                      Swipe or react to a card on the left to log your first reflection.
                    </div>
                  ) : (
                    <div className="mt-4 divide-y divide-zinc-900/6 dark:divide-white/8">
                      {reviewedTransactions.map((tx) => (
                        <div key={tx.id} className="flex items-center justify-between py-3">
                          <div>
                            <div className="text-xs font-bold text-zinc-900 dark:text-white">
                              {tx.merchant}
                            </div>
                            <div className="text-[11px] text-muted">
                              {formatIDR(tx.amount)} · {categoryLabel(tx.category)}
                            </div>
                          </div>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold capitalize ${
                              tx.reaction === 'worth_it'
                                ? 'tint'
                                : tx.reaction === 'regret'
                                  ? 'bg-rose-100 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300'
                                  : 'bg-zinc-100 text-zinc-600 dark:bg-white/10 dark:text-zinc-300'
                            }`}
                          >
                            {tx.reaction === 'worth_it' ? 'Worth it' : tx.reaction}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'challenges' && (
            <div className="mx-auto max-w-lg">
              <ChallengesView embedded />
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
