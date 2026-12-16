import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AiAssistantPanel } from './components/assistant/AiAssistantPanel';
import { AuthGate } from './components/auth/AuthGate';
import { ChallengesView } from './components/challenges/ChallengesView';
import { DesktopBentoDashboard } from './components/desktop/DesktopBentoDashboard';
import { HomeView } from './components/home/HomeView';
import { QuickAddSpendModal } from './components/home/QuickAddSpendModal';
import { BudgetPage } from './components/money/BudgetPage';
import { MoneyPage, MoneyView } from './components/money/MoneyView';
import { SpendingBreakdown } from './components/money/SpendingBreakdown';
import { SettingsPage } from './components/reminders/SettingsPage';
import { SpendReminderBanner } from './components/reminders/SpendReminderBanner';
import { ReviewDeckView } from './components/review/ReviewDeckView';
import { ScenicBackdrop } from './components/shared/ScenicBackdrop';
import { BottomNav } from './components/shared/BottomNav';
import { usePockoStore } from './store/usePockoStore';

function Workspace() {
  const [wide, setWide] = useState(() => window.matchMedia('(min-width: 64rem)').matches);
  useEffect(() => {
    const media = window.matchMedia('(min-width: 64rem)');
    const resize = () => setWide(media.matches);
    media.addEventListener('change', resize);
    return () => media.removeEventListener('change', resize);
  }, []);
  const settingsOpen = usePockoStore((s) => s.settingsOpen);
  const activeTab = usePockoStore((s) => s.activeTab);
  const moneySubView = usePockoStore((s) => s.moneySubView);
  const setMoneySubView = usePockoStore((s) => s.setMoneySubView);
  const darkMode = usePockoStore((s) => s.darkMode);
  const loading = usePockoStore((s) => s.supabaseStatus === 'connecting' && !s.accounts.length);
  const bills = usePockoStore((s) => s.upcomingBills);
  const accounts = usePockoStore((s) => s.accounts);
  const processBills = usePockoStore((s) => s.processDueBills);
  const hydrateFromSupabase = usePockoStore((s) => s.hydrateFromSupabase);
  const checkScheduledReminders = usePockoStore((s) => s.checkScheduledReminders);
  const openLunchReminder = usePockoStore((s) => s.openLunchReminder);

  useEffect(() => {
    void hydrateFromSupabase();
  }, [hydrateFromSupabase]);

  useEffect(() => {
    if (!bills.length) return;
    const run = () => void processBills();
    const start = window.setTimeout(run, 0);
    const timer = window.setInterval(run, 60_000);
    window.addEventListener('focus', run);
    return () => {
      window.clearTimeout(start);
      window.clearInterval(timer);
      window.removeEventListener('focus', run);
    };
  }, [bills, accounts, processBills]);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get('habit') === 'lunch') {
      url.searchParams.delete('habit');
      window.history.replaceState(window.history.state, '', url);
      openLunchReminder();
    }
    const onNotificationClick = (event: MessageEvent) => {
      if (event.data?.type === 'pocko-open-lunch') openLunchReminder();
    };
    const onFocus = () => checkScheduledReminders();
    navigator.serviceWorker?.addEventListener('message', onNotificationClick);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    const timer = window.setTimeout(() => {
      checkScheduledReminders();
    }, 800);
    const interval = window.setInterval(() => {
      checkScheduledReminders();
    }, 60_000);
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
      navigator.serviceWorker?.removeEventListener('message', onNotificationClick);
    };
  }, [checkScheduledReminders, openLunchReminder]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [activeTab, moneySubView, settingsOpen]);

  if (loading) return null;
  if (settingsOpen) return <><SettingsPage /><SpendReminderBanner /><QuickAddSpendModal /></>;

  return (
    <div className="min-h-dvh w-full text-zinc-900 dark:text-white">
      {wide ? <DesktopBentoDashboard /> : (
        <div className="relative min-h-dvh w-full overflow-x-hidden pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] lg:hidden">
          {(activeTab === 'home' || (activeTab === 'money' && moneySubView === 'overview')) && (
            <ScenicBackdrop variant={activeTab === 'money' ? 'peach' : 'meadow'} darkMode={darkMode} />
          )}
          <AnimatePresence mode="wait">
            <motion.div
              key={`${activeTab}-${moneySubView}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
              className="relative z-10"
            >
              {activeTab === 'home' && <HomeView />}
              {activeTab === 'money' && moneySubView === 'overview' && <MoneyView />}
              {activeTab === 'money' && moneySubView === 'budget' && <BudgetPage onBack={() => setMoneySubView('overview')} />}
              {activeTab === 'money' && moneySubView === 'breakdown' && <SpendingBreakdown onBack={() => setMoneySubView('overview')} />}
              {activeTab === 'money' && moneySubView !== 'overview' && moneySubView !== 'budget' && moneySubView !== 'breakdown' && <MoneyPage view={moneySubView} />}
              {activeTab === 'review' && <ReviewDeckView />}
              {activeTab === 'challenges' && <ChallengesView />}
            </motion.div>
          </AnimatePresence>

          <BottomNav />
        </div>
      )}

      {/* SHARED AI ASSISTANT (Mobile Modal / Desktop Right Slide-over Drawer) */}
      <AiAssistantPanel />

      {/* QUICK ADD SPEND MODAL */}
      <QuickAddSpendModal />

      {/* SMART SPEND REMINDERS TOAST */}
      <SpendReminderBanner />
    </div>
  );
}

export function App() {
  return <AuthGate><Workspace /></AuthGate>;
}

export default App;
