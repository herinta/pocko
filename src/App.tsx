import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AiAssistantPanel } from './components/assistant/AiAssistantPanel';
import { AuthGate } from './components/auth/AuthGate';
import { ChallengesView } from './components/challenges/ChallengesView';
import { DesktopBentoDashboard } from './components/desktop/DesktopBentoDashboard';
import { HomeView } from './components/home/HomeView';
import { QuickAddSpendModal } from './components/home/QuickAddSpendModal';
import { BudgetPage } from './components/money/BudgetPage';
import { MoneyView } from './components/money/MoneyView';
import { SpendingBreakdown } from './components/money/SpendingBreakdown';
import { OnboardingScreen } from './components/onboarding/OnboardingScreen';
import { RemindersSettingsModal } from './components/reminders/RemindersSettingsModal';
import { SpendReminderBanner } from './components/reminders/SpendReminderBanner';
import { ReviewDeckView } from './components/review/ReviewDeckView';
import { BottomNav } from './components/shared/BottomNav';
import { ScenicBackdrop } from './components/shared/ScenicBackdrop';
import { usePockoStore } from './store/usePockoStore';

function Workspace() {
  const hasOnboarded = usePockoStore((s) => s.hasOnboarded);
  const activeTab = usePockoStore((s) => s.activeTab);
  const moneySubView = usePockoStore((s) => s.moneySubView);
  const setMoneySubView = usePockoStore((s) => s.setMoneySubView);
  const darkMode = usePockoStore((s) => s.darkMode);
  const hydrateFromSupabase = usePockoStore((s) => s.hydrateFromSupabase);
  const checkScheduledReminders = usePockoStore((s) => s.checkScheduledReminders);
  const openLunchReminder = usePockoStore((s) => s.openLunchReminder);

  useEffect(() => {
    void hydrateFromSupabase();
  }, [hydrateFromSupabase]);

  useEffect(() => {
    if (!hasOnboarded) return;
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
  }, [hasOnboarded, checkScheduledReminders, openLunchReminder]);

  if (!hasOnboarded) {
    return <OnboardingScreen />;
  }

  const showScenicBackdrop =
    activeTab === 'home' || (activeTab === 'money' && moneySubView === 'overview');

  return (
    <div className="min-h-dvh w-full bg-[#F7F6F2] text-zinc-900 dark:bg-[#0B151D] dark:text-white">
      {/* MOBILE / COMPACT VIEW (< 1024px, exact 1:1 mobile design < 768px) */}
      <div className="relative min-h-dvh w-full overflow-x-hidden lg:hidden">
        {showScenicBackdrop && (
          <ScenicBackdrop
            variant={activeTab === 'money' ? 'peach' : 'meadow'}
            darkMode={darkMode}
          />
        )}

        <AnimatePresence mode="wait">
          <motion.div
            key={`${activeTab}-${moneySubView}`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
            className="relative z-10 min-h-dvh"
          >
            {activeTab === 'home' && <HomeView />}
            {activeTab === 'money' && moneySubView === 'overview' && <MoneyView />}
            {activeTab === 'money' && moneySubView === 'budget' && <BudgetPage onBack={() => setMoneySubView('overview')} />}
            {activeTab === 'money' && moneySubView === 'breakdown' && <SpendingBreakdown onBack={() => setMoneySubView('overview')} />}
            {activeTab === 'review' && <ReviewDeckView />}
            {activeTab === 'challenges' && <ChallengesView />}
          </motion.div>
        </AnimatePresence>

        <BottomNav />
      </div>

      {/* DESKTOP BENTO DASHBOARD (>= 1024px) */}
      <DesktopBentoDashboard />

      {/* SHARED AI ASSISTANT (Mobile Modal / Desktop Right Slide-over Drawer) */}
      <AiAssistantPanel />

      {/* QUICK ADD SPEND MODAL */}
      <QuickAddSpendModal />

      {/* SMART SPEND REMINDERS TOAST & SETTINGS MODAL */}
      <SpendReminderBanner />
      <RemindersSettingsModal />
    </div>
  );
}

export function App() {
  return <AuthGate><Workspace /></AuthGate>;
}

export default App;
