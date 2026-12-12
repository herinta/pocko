import React from 'react';
import {
  Database,
  Home,
  Layers,
  MessageCircle,
  Moon,
  Plane,
  RotateCcw,
  Sun,
  Trophy,
  Wallet,
} from 'lucide-react';
import { usePockoStore } from '../../store/usePockoStore';
import type { TabId } from '../../types/pocko';
import { formatIDRCompact } from '../../utils/currency';
import { PockoLogo } from '../shared/PockoLogo';

const SIDEBAR_ITEMS: {
  id: TabId;
  label: string;
  subtitle: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'home', label: 'Overview', subtitle: 'Bento workspace', icon: Home },
  { id: 'money', label: 'Money', subtitle: 'Accounts & budgets', icon: Wallet },
  { id: 'review', label: 'Review', subtitle: 'Mindful spend deck', icon: Layers },
  { id: 'challenges', label: 'Challenges', subtitle: 'Habits & goals', icon: Trophy },
];

export const DesktopSidebar: React.FC = () => {
  const activeTab = usePockoStore((s) => s.activeTab);
  const setActiveTab = usePockoStore((s) => s.setActiveTab);
  const darkMode = usePockoStore((s) => s.darkMode);
  const toggleDarkMode = usePockoStore((s) => s.toggleDarkMode);
  const reviewCount = usePockoStore((s) => s.reviewQueue.length);
  const goalBucket = usePockoStore((s) => s.goalBucket);
  const setAiOpen = usePockoStore((s) => s.setAiOpen);
  const reopenOnboarding = usePockoStore((s) => s.reopenOnboarding);
  const supabaseStatus = usePockoStore((s) => s.supabaseStatus);
  const hasSyncError = usePockoStore((s) => Boolean(s.supabaseError));
  const hydrateFromSupabase = usePockoStore((s) => s.hydrateFromSupabase);

  const goalPct = Math.min(
    100,
    Math.round((goalBucket.savedAmount / goalBucket.targetAmount) * 100)
  );

  return (
    <aside className="sticky top-0 flex h-dvh w-[256px] shrink-0 flex-col justify-between border-r border-zinc-900/6 bg-white/75 px-4 py-6 backdrop-blur-xl dark:border-white/8 dark:bg-[#101D27]/85">
      <div>
        {/* Brand */}
        <div className="flex items-center justify-between px-2">
          <div>
            <PockoLogo className="text-[26px]" />
            <p className="mt-0.5 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              See what’s left, not what’s gone
            </p>
          </div>
        </div>

        {/* Navigation */}
        <nav aria-label="Desktop navigation" className="mt-7 space-y-1.5">
          {SIDEBAR_ITEMS.map(({ id, label, subtitle, icon: Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex w-full cursor-pointer items-center justify-between rounded-2xl px-3.5 py-3 text-left transition ${
                  isActive
                    ? 'bg-[#E2F5EA] text-[#15803D] shadow-xs dark:bg-emerald-500/18 dark:text-emerald-300'
                    : 'text-zinc-600 hover:bg-zinc-900/4 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/6 dark:hover:text-white'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon className="h-[18px] w-[18px] stroke-[2.2]" />
                  <div>
                    <div className="text-sm font-bold leading-tight">{label}</div>
                    <div className="text-[10px] font-medium opacity-75">{subtitle}</div>
                  </div>
                </div>

                {id === 'review' && reviewCount > 0 && (
                  <span className="tabular-nums flex h-5 min-w-5 items-center justify-center rounded-full bg-blue-600 px-1.5 text-[10px] font-bold text-white">
                    {reviewCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Mini Goal Card */}
        {goalBucket.title && <button
          type="button"
          onClick={() => setActiveTab('challenges')}
          className="mt-6 w-full cursor-pointer rounded-2xl border border-zinc-900/6 bg-[#F7F6F2] p-3.5 text-left transition hover:border-blue-500/30 dark:border-white/8 dark:bg-[#172633]"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-900 dark:text-white">
              <Plane className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              {goalBucket.title}
            </span>
            <span className="tabular-nums text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
              {goalPct}%
            </span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-white/10">
            <div
              style={{ width: `${goalPct}%` }}
              className="h-full rounded-full bg-gradient-to-r from-blue-600 to-violet-500"
            />
          </div>
          <div className="tabular-nums mt-1.5 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
            {formatIDRCompact(goalBucket.savedAmount)} of {formatIDRCompact(goalBucket.targetAmount)}
          </div>
        </button>}
      </div>

      {/* Bottom Controls */}
      <div className="space-y-2.5">
        {hasSyncError && (
          <button
            type="button"
            disabled={supabaseStatus === 'connecting'}
            onClick={() => void hydrateFromSupabase()}
            className="flex w-full cursor-pointer items-center gap-1.5 rounded-xl border border-zinc-900/6 bg-zinc-50/90 px-3 py-2 text-[11px] font-semibold text-zinc-600 transition hover:bg-zinc-100 disabled:opacity-60 dark:border-white/8 dark:bg-white/5 dark:text-zinc-300"
          >
            <Database aria-hidden="true" className="h-3.5 w-3.5" />
            {supabaseStatus === 'connecting' ? 'Menyambungkan…' : 'Coba sambungkan lagi'}
          </button>
        )}

        <button
          type="button"
          onClick={() => setAiOpen(true)}
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#2563EB] to-[#3B82F6] py-3 text-xs font-bold text-white shadow-md shadow-blue-600/25 transition hover:brightness-105"
        >
          <MessageCircle className="h-4 w-4" />
          <span>Ask Pocko AI</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleDarkMode}
            className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-zinc-900/8 bg-white py-2 text-xs font-bold text-zinc-700 transition hover:bg-zinc-50 dark:border-white/10 dark:bg-white/6 dark:text-zinc-200"
          >
            {darkMode ? (
              <>
                <Sun className="h-3.5 w-3.5 text-amber-300" />
                <span>Light</span>
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5" />
                <span>Dark</span>
              </>
            )}
          </button>

          <button
            type="button"
            title="Replay onboarding screen"
            onClick={reopenOnboarding}
            className="flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-zinc-900/8 bg-white px-3 py-2 text-xs font-semibold text-zinc-500 transition hover:bg-zinc-50 hover:text-zinc-800 dark:border-white/10 dark:bg-white/6 dark:text-zinc-400 dark:hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Intro</span>
          </button>
        </div>
      </div>
    </aside>
  );
};
