import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Plus, X } from 'lucide-react';
import { defaultSpendAccountId, usePockoStore } from '../../store/usePockoStore';
import { formatIDR, formatIDRCompact } from '../../utils/currency';

interface AddMoneyModalProps {
  open: boolean;
  onClose: () => void;
}

const PRESET_AMOUNTS = [50000, 100000, 250000, 500000];

export const AddMoneyModal: React.FC<AddMoneyModalProps> = ({ open, onClose }) => {
  const [amount, setAmount] = useState<number>(100000);
  const [custom, setCustom] = useState<string>('');
  const addGoalMoney = usePockoStore((s) => s.addGoalMoney);
  const goalBucket = usePockoStore((s) => s.goalBucket);
  const accounts = usePockoStore((s) => s.accounts);
  const source = accounts.find((account) => account.id === defaultSpendAccountId(accounts));

  const effectiveAmount = custom.trim() ? Number(custom) : amount;
  const isValid = Number.isSafeInteger(effectiveAmount) && effectiveAmount > 0 && effectiveAmount <= (source?.balance ?? 0);

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid) return;
    addGoalMoney(effectiveAmount, 'Manual boost');
    setCustom('');
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-4 backdrop-blur-xs sm:items-center"
          onClick={onClose}
        >
          <motion.form
            initial={{ y: 24, opacity: 0, scale: 0.97 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 16, opacity: 0, scale: 0.97 }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleConfirm}
            className="pocko-card w-full max-w-sm rounded-[28px] p-5"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-zinc-900 dark:text-white">
                  Add to {goalBucket.title}
                </h3>
                <p className="tabular-nums text-xs text-zinc-500 dark:text-zinc-400">
                  Currently {formatIDR(goalBucket.savedAmount)} of {formatIDR(goalBucket.targetAmount)}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-zinc-100 text-zinc-600 dark:bg-white/10 dark:text-zinc-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-4 gap-2">
              {PRESET_AMOUNTS.map((preset) => {
                const selected = !custom && amount === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setCustom('');
                      setAmount(preset);
                    }}
                    className={`tabular-nums cursor-pointer rounded-2xl py-2.5 text-xs font-extrabold transition ${
                      selected
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'bg-zinc-100 text-zinc-800 hover:bg-zinc-200 dark:bg-white/8 dark:text-zinc-200'
                    }`}
                  >
                    +{formatIDRCompact(preset)}
                  </button>
                );
              })}
            </div>

            <div className="mt-3">
              <label className="block text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                Or enter custom amount (Rp)
              </label>
              <div className="mt-1 flex items-center rounded-2xl border border-zinc-900/10 bg-zinc-50 px-3.5 py-2.5 dark:border-white/10 dark:bg-white/5">
                <span className="mr-1.5 text-sm font-bold text-zinc-400">Rp</span>
                <input
                  type="number"
                  min="1000"
                  step="5000"
                  placeholder="150000"
                  value={custom}
                  onChange={(e) => setCustom(e.target.value)}
                  className="tabular-nums w-full bg-transparent text-sm font-bold text-zinc-900 outline-none dark:text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={!isValid}
              className="mt-5 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#2563EB] to-[#3B82F6] py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-600/25 transition hover:brightness-105 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              <span className="tabular-nums">
                {source ? `Add from ${source.name}` : 'Tambahkan akun di Money'}
              </span>
            </button>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
