import { categoryLabel } from '../../data/expenseCategories';
import React, { useCallback, useEffect } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useTransform,
  type PanInfo,
} from 'framer-motion';
import {
  Car,
  ChevronLeft,
  Coffee,
  Croissant,
  Heart,
  Minus,
  ShoppingBasket,
  Sparkles,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { usePockoStore } from '../../store/usePockoStore';
import type { ReactionType, ReviewTransaction } from '../../types/pocko';
import { formatIDR } from '../../utils/currency';
import { formatExpenseDateTime } from '../../utils/expenseDate';

interface ReviewDeckViewProps {
  embedded?: boolean;
}

const TxBadgeArt: React.FC<{ iconKey: ReviewTransaction['iconKey'] }> = ({ iconKey }) => {
  switch (iconKey) {
    case 'noodles':
      return (
        <div className="icon-tile h-16 w-16">
          {/* Takeout box + chopsticks SVG matching mockup */}
          <svg className="h-10 w-10" viewBox="0 0 48 48" fill="none">
            <path d="M18 8 L23 18" stroke="#92400E" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M29 7 L25 18" stroke="#92400E" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M12 19 L36 19 L33 38 C32.7 39.5 31.4 40.5 29.8 40.5 H18.2 C16.6 40.5 15.3 39.5 15 38 L12 19 Z" fill="#F59E0B" />
            <path d="M11 19 C11 16.5 14 15 24 15 C34 15 37 16.5 37 19 H11 Z" fill="#FBBF24" />
            <rect x="17" y="25" width="14" height="8" rx="3" fill="#FEF3C7" />
          </svg>
        </div>
      );
    case 'coffee':
      return (
        <div className="icon-tile h-16 w-16">
          <Coffee className="h-8 w-8" />
        </div>
      );
    case 'groceries':
      return (
        <div className="icon-tile h-16 w-16">
          <ShoppingBasket className="h-8 w-8" />
        </div>
      );
    case 'ride':
      return (
        <div className="icon-tile h-16 w-16">
          <Car className="h-8 w-8" />
        </div>
      );
    case 'bakery':
      return (
        <div className="icon-tile h-16 w-16">
          <Croissant className="h-8 w-8" />
        </div>
      );
  }
};

interface SwipeCardProps {
  tx: ReviewTransaction;
  onDecide: (reaction: ReactionType) => void;
}

const SwipeCard: React.FC<SwipeCardProps> = ({ tx, onDecide }) => {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-180, 0, 180], [-10, 0, 10]);
  const regretOpacity = useTransform(x, [-120, -35, 0], [1, 0.35, 0]);
  const worthOpacity = useTransform(x, [0, 35, 120], [0, 0.35, 1]);

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.x < -85 || info.velocity.x < -450) {
      onDecide('regret');
    } else if (info.offset.x > 85 || info.velocity.x > 450) {
      onDecide('worth_it');
    }
  };

  return (
    <motion.div
      style={{ x, rotate }}
      drag="x"
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.85}
      onDragEnd={handleDragEnd}
      initial={{ scale: 0.94, opacity: 0, y: 12 }}
      animate={{ scale: 1, opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.18 } }}
      whileDrag={{ cursor: 'grabbing' }}
      className="pocko-card relative z-20 flex w-full cursor-grab flex-col items-center px-6 py-7 text-center select-none"
    >
      {/* Live Swipe Stamps */}
      <motion.span
        style={{ opacity: regretOpacity }}
        className="pointer-events-none absolute top-5 left-5 rounded-full border-2 border-rose-500 bg-rose-50 px-3 py-1 text-xs font-extrabold tracking-wide text-rose-600 uppercase"
      >
        Regret
      </motion.span>
      <motion.span
        style={{ opacity: worthOpacity }}
        className="pointer-events-none absolute top-5 right-5 rounded-full border-2 border-emerald-500 bg-emerald-50 px-3 py-1 text-xs font-extrabold tracking-wide text-emerald-600 uppercase"
      >
        Worth it
      </motion.span>

      <TxBadgeArt iconKey={tx.iconKey} />

      <h3 className="mt-4 text-lg font-extrabold tracking-tight text-zinc-900 dark:text-white">
        {tx.merchant}
      </h3>
      <p className="mt-0.5 text-xs font-medium text-muted">
        {formatExpenseDateTime(tx.dateTime)} · {categoryLabel(tx.category)}
      </p>

      <div className="tabular-nums mt-3 text-[34px] font-extrabold leading-none tracking-tight text-zinc-900 dark:text-white">
        {formatIDR(tx.amount)}
      </div>

      {/* Contextual Note */}
      <div className="inset-panel mt-5 flex w-full items-start gap-2.5 px-3.5 py-3 text-left">
        <UtensilsCrossed className="tone-accent mt-0.5 h-4 w-4 shrink-0" />
        <p className="text-xs font-medium leading-relaxed text-zinc-700 dark:text-zinc-200">
          {tx.note}
        </p>
      </div>
    </motion.div>
  );
};

export const ReviewDeckView: React.FC<ReviewDeckViewProps> = ({ embedded = false }) => {
  const reviewQueue = usePockoStore((s) => s.reviewQueue);
  const reviewedTransactions = usePockoStore((s) => s.reviewedTransactions);
  const reviewTransaction = usePockoStore((s) => s.reviewTransaction);
  const setActiveTab = usePockoStore((s) => s.setActiveTab);


  const totalInitial = reviewQueue.length + reviewedTransactions.length;
  const currentTx = reviewQueue[0];
  const nextTx = reviewQueue[1];
  const thirdTx = reviewQueue[2];

  const handleDecide = useCallback(
    (reaction: ReactionType) => {
      if (!currentTx) return;
      reviewTransaction(currentTx.id, reaction);
    },
    [currentTx, reviewTransaction]
  );

  // Keyboard shortcuts when embedded on Desktop or active on Review screen
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!currentTx) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.key === 'ArrowLeft') {
        handleDecide('regret');
      } else if (e.key === 'ArrowRight') {
        handleDecide('worth_it');
      } else if (e.key === 'ArrowDown') {
        handleDecide('okay');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentTx, handleDecide]);

  const worthCount = reviewedTransactions.filter((t) => t.reaction === 'worth_it').length;
  const okayCount = reviewedTransactions.filter((t) => t.reaction === 'okay').length;
  const regretCount = reviewedTransactions.filter((t) => t.reaction === 'regret').length;

  return (
    <div
      className={
        embedded
          ? 'flex w-full flex-col'
          : 'mx-auto flex min-h-dvh w-full max-w-[430px] flex-col px-4 pt-4 pb-28'
      }
    >
      {/* Mobile Top Bar with Progress Dots */}
      {!embedded && (
        <header className="flex items-center justify-between">
          <button
            type="button"
            aria-label="Back to Home"
            onClick={() => setActiveTab('home')}
            className="icon-btn"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          {/* Progress indicators */}
          <div className="flex items-center gap-1.5">
            {Array.from({ length: totalInitial }).map((_, idx) => {
              const isCompleted = idx < reviewedTransactions.length;
              const isCurrent = idx === reviewedTransactions.length;
              return (
                <span
                  key={idx}
                  className={`h-1.5 rounded-full transition-all ${
                    isCurrent
                      ? 'w-5 bg-[var(--pine)]'
                      : isCompleted
                        ? 'w-1.5 bg-[var(--pine)] opacity-50'
                        : 'w-1.5 bg-zinc-300 dark:bg-white/20'
                  }`}
                />
              );
            })}
          </div>

          <button
            type="button"
            aria-label="Close Review"
            onClick={() => setActiveTab('home')}
            className="icon-btn"
          >
            <X className="h-4 w-4" />
          </button>
        </header>
      )}

      {/* Deck Area */}
      <div className={`relative flex flex-col items-center justify-center ${embedded ? 'mt-2' : 'mt-7 flex-1'}`}>
        {currentTx ? (
          <>
            <div className="relative w-full max-w-[360px] pb-4">
              {/* Background stacked cards */}
              {thirdTx && (
                <div className="pocko-card pointer-events-none absolute inset-x-4 top-4 bottom-0 z-0 translate-y-2 scale-[0.92] opacity-60" />
              )}
              {nextTx && (
                <div className="pocko-card pointer-events-none absolute inset-x-2 top-2 bottom-2 z-10 translate-y-1 scale-[0.96] opacity-85" />
              )}

              <AnimatePresence mode="wait">
                <SwipeCard key={currentTx.id} tx={currentTx} onDecide={handleDecide} />
              </AnimatePresence>
            </div>

            <p className="mt-4 text-xs font-semibold text-muted">
              How do you feel about this one?
            </p>

            {/* 3 Reaction Buttons */}
            <div className="mt-3 grid w-full max-w-[360px] grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => handleDecide('regret')}
                className="btn-secondary btn-review"
              >
                <X className="h-5 w-5 stroke-[2.4]" />
                <span className="text-xs font-bold">Regret</span>
              </button>

              <button
                type="button"
                onClick={() => handleDecide('okay')}
                className="btn-secondary btn-review"
              >
                <Minus className="h-5 w-5 stroke-[2.4]" />
                <span className="text-xs font-bold">Okay</span>
              </button>

              <button
                type="button"
                onClick={() => handleDecide('worth_it')}
                className="btn-secondary btn-review"
              >
                <Heart className="h-5 w-5 stroke-[2.2]" />
                <span className="text-xs font-bold">Worth it</span>
              </button>
            </div>

            <p className="mt-3 text-[11px] font-medium text-muted">
              Or swipe: left for regret, right for worth it
            </p>
          </>
        ) : (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="pocko-card flex w-full max-w-[360px] flex-col items-center p-7 text-center"
          >
            <div className="icon-tile h-14 w-14">
              <Sparkles className="h-7 w-7" />
            </div>
            <h3 className="mt-4 text-lg font-extrabold text-zinc-900 dark:text-white">
              {reviewedTransactions.length > 0 ? 'All expenses reviewed' : 'No expenses'}
            </h3>
            {reviewedTransactions.length > 0 ? (
              <div className="inset-panel mt-5 grid w-full grid-cols-3 gap-2 p-3">
                <div>
                  <div className="tabular-nums text-base font-extrabold text-rose-600 dark:text-rose-300">
                    {regretCount}
                  </div>
                  <div className="text-[10px] font-semibold text-muted">Regret</div>
                </div>
                <div>
                  <div className="tabular-nums text-base font-extrabold text-zinc-700 dark:text-zinc-200">
                    {okayCount}
                  </div>
                  <div className="text-[10px] font-semibold text-muted">Okay</div>
                </div>
                <div>
                  <div className="tabular-nums text-base font-extrabold tone-accent">
                    {worthCount}
                  </div>
                  <div className="text-[10px] font-semibold text-muted">Worth it</div>
                </div>
              </div>
            ) : (
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Expenses you log will appear here.
              </p>
            )}
          </motion.div>
        )}
      </div>
    </div>
  );
};
