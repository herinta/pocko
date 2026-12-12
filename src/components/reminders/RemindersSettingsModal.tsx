import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, BellRing, Play, Plus, Trash2, X } from 'lucide-react';
import { EXPENSE_CATEGORIES } from '../../data/expenseCategories';
import { usePockoStore } from '../../store/usePockoStore';
import type { ReminderScheduleType, SpendTimeSlot } from '../../types/pocko';
import { formatIDRCompact } from '../../utils/currency';

const SCHEDULE_LABELS: Record<ReminderScheduleType, string> = {
  weekday: 'Sen–Jum',
  weekend: 'Sab–Min',
  daily: 'Setiap hari',
};

export const RemindersSettingsModal: React.FC = () => {
  const open = usePockoStore((s) => s.remindersModalOpen);
  const setOpen = usePockoStore((s) => s.setRemindersModalOpen);
  const reminderRules = usePockoStore((s) => s.reminderRules);
  const toggleReminderRule = usePockoStore((s) => s.toggleReminderRule);
  const updateReminderRuleTime = usePockoStore((s) => s.updateReminderRuleTime);
  const addReminderRule = usePockoStore((s) => s.addReminderRule);
  const deleteReminderRule = usePockoStore((s) => s.deleteReminderRule);
  const triggerReminderPreview = usePockoStore((s) => s.triggerReminderPreview);

  const [notifPerm, setNotifPerm] = useState<string>(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported'
  );
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [timeStr, setTimeStr] = useState('15:30');
  const [scheduleType, setScheduleType] = useState<ReminderScheduleType>('weekday');
  const [quickMerchant, setQuickMerchant] = useState('');
  const [quickCategory, setQuickCategory] = useState('Kopi');
  const [quickAmount, setQuickAmount] = useState('30000');

  const requestPushPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    const perm = await Notification.requestPermission();
    setNotifPerm(perm);
  };

  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const [hhRaw, mmRaw] = timeStr.split(':');
    const hour = Math.min(23, Math.max(0, Number(hhRaw) || 9));
    const minute = Math.min(59, Math.max(0, Number(mmRaw) || 0));
    const timeSlot: SpendTimeSlot =
      hour < 11 ? 'morning' : hour < 16 ? 'afternoon' : hour < 20 ? 'evening' : 'late_night';

    addReminderRule({
      title,
      message: message || `Waktunya ${title.trim()} — ada pengeluaran yang perlu dicatat?`,
      hour,
      minute,
      scheduleType,
      quickMerchant: quickMerchant || title,
      quickCategory,
      quickAmount: Number(quickAmount) || 25000,
      timeSlot,
    });

    setTitle('');
    setMessage('');
    setQuickMerchant('');
    setAdding(false);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-4 backdrop-blur-xs sm:items-center"
          onClick={() => setOpen(false)}
        >
          <motion.div
            initial={{ y: 24, opacity: 0, scale: 0.97 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 16, opacity: 0, scale: 0.97 }}
            onClick={(e) => e.stopPropagation()}
            className="pocko-card max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-[28px] p-5"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
                  <BellRing className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-base font-extrabold text-zinc-900 dark:text-white">
                    Pengingat
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-zinc-100 text-zinc-600 dark:bg-white/10 dark:text-zinc-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Browser Push Notification Permission Banner */}
            {notifPerm !== 'unsupported' && notifPerm !== 'granted' && (
              <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-blue-50 px-3.5 py-2.5 dark:bg-blue-500/15">
                <div className="text-xs font-medium text-blue-900 dark:text-blue-200">
                  Izinkan notifikasi sistem saat Pocko terbuka.
                </div>
                <button
                  type="button"
                  onClick={() => void requestPushPermission()}
                  className="shrink-0 cursor-pointer rounded-full bg-blue-600 px-3 py-1.5 text-[11px] font-bold text-white"
                >
                  Izinkan
                </button>
              </div>
            )}

            {/* Reminder List */}
            <div className="mt-4 space-y-2.5">
              {reminderRules.map((rule) => {
                const timeValue = `${String(rule.hour).padStart(2, '0')}:${String(rule.minute).padStart(2, '0')}`;
                return (
                  <div
                    key={rule.id}
                    className={`rounded-2xl border p-3.5 transition ${
                      rule.enabled
                        ? 'border-zinc-900/8 bg-zinc-50/80 dark:border-white/10 dark:bg-white/5'
                        : 'border-zinc-900/5 bg-zinc-50/40 opacity-60 dark:border-white/5 dark:bg-white/[0.02]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5">
                        <span className="mt-0.5 text-lg">{rule.emoji}</span>
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-extrabold text-zinc-900 dark:text-white">
                              {rule.title}
                            </span>
                            <span className="rounded-full bg-zinc-200/75 px-2 py-0.5 text-[10px] font-bold text-zinc-700 dark:bg-white/10 dark:text-zinc-300">
                              {SCHEDULE_LABELS[rule.scheduleType]}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] leading-snug text-zinc-500 dark:text-zinc-400">
                            {rule.message}
                          </p>
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <input
                              type="time"
                              aria-label={`Schedule time for ${rule.title}`}
                              value={timeValue}
                              onChange={(e) => {
                                if (!e.target.value) return;
                                const [h, m] = e.target.value.split(':');
                                updateReminderRuleTime(rule.id, Number(h) || 0, Number(m) || 0);
                              }}
                              className="tabular-nums rounded-xl border border-zinc-900/10 bg-white px-2 py-1 text-[11px] font-bold text-zinc-800 outline-none dark:border-white/10 dark:bg-[#0B151D] dark:text-zinc-100"
                            />
                            {rule.kind === 'saving_lunch' ? (
                              <span className="text-[10px] font-semibold text-zinc-500">WIB</span>
                            ) : (
                              <span className="tabular-nums text-[10px] font-semibold text-zinc-500">
                                Quick log: {rule.quickMerchant} ({formatIDRCompact(rule.quickAmount)})
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          title="Simulasikan notifikasi sekarang"
                          onClick={() => {
                            triggerReminderPreview(rule);
                            setOpen(false);
                          }}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-bold text-amber-800 transition hover:bg-amber-200 dark:bg-amber-500/20 dark:text-amber-300"
                        >
                          <Play className="h-2.5 w-2.5 fill-current" />
                          Tes
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleReminderRule(rule.id)}
                          className={`cursor-pointer rounded-full px-2.5 py-1 text-[10px] font-bold transition ${
                            rule.enabled
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                              : 'bg-zinc-200 text-zinc-600 dark:bg-white/10 dark:text-zinc-400'
                          }`}
                        >
                          {rule.enabled ? 'On' : 'Off'}
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${rule.title}`}
                          onClick={() => deleteReminderRule(rule.id)}
                          className="cursor-pointer rounded-full p-1 text-zinc-400 hover:text-rose-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Add Custom Reminder */}
            {!adding ? (
              <button
                type="button"
                onClick={() => setAdding(true)}
                className="mt-4 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full border border-dashed border-zinc-300 py-3 text-xs font-bold text-zinc-700 transition hover:bg-zinc-50 dark:border-white/15 dark:text-zinc-200 dark:hover:bg-white/5"
              >
                <Plus className="h-4 w-4" />
                Tambah jadwal pengingat baru
              </button>
            ) : (
              <form
                onSubmit={handleAddRule}
                className="mt-4 space-y-2.5 rounded-2xl border border-zinc-900/10 bg-zinc-50 p-3.5 dark:border-white/10 dark:bg-white/5"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-800 dark:text-white">
                    <Bell className="h-3.5 w-3.5 text-amber-500" />
                    Pengingat baru
                  </span>
                  <button
                    type="button"
                    onClick={() => setAdding(false)}
                    className="text-[11px] font-semibold text-zinc-400"
                  >
                    Batal
                  </button>
                </div>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Judul (mis. Ngopi sore / Belanja mingguan)"
                  className="w-full rounded-xl bg-white px-3 py-2 text-xs font-medium text-zinc-900 outline-none dark:bg-[#0B151D] dark:text-white"
                />
                <input
                  type="text"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Pesan notif (mis. Habis beli es kopi? Jangan lupa catat!)"
                  className="w-full rounded-xl bg-white px-3 py-2 text-xs font-medium text-zinc-900 outline-none dark:bg-[#0B151D] dark:text-white"
                />
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="time"
                    value={timeStr}
                    onChange={(e) => setTimeStr(e.target.value)}
                    className="tabular-nums rounded-xl bg-white px-2.5 py-2 text-xs font-bold text-zinc-900 outline-none dark:bg-[#0B151D] dark:text-white"
                  />
                  <select
                    aria-label="Jadwal pengingat"
                    value={scheduleType}
                    onChange={(e) => setScheduleType(e.target.value as ReminderScheduleType)}
                    className="rounded-xl bg-white px-2.5 py-2 text-xs font-bold text-zinc-900 outline-none dark:bg-[#0B151D] dark:text-white"
                  >
                    <option value="weekday">Sen–Jum</option>
                    <option value="weekend">Sab–Min</option>
                    <option value="daily">Setiap hari</option>
                  </select>
                  <input
                    type="number"
                    min="5000"
                    step="5000"
                    value={quickAmount}
                    onChange={(e) => setQuickAmount(e.target.value)}
                    placeholder="Rp"
                    className="tabular-nums rounded-xl bg-white px-2.5 py-2 text-xs font-bold text-zinc-900 outline-none dark:bg-[#0B151D] dark:text-white"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={quickMerchant}
                    onChange={(e) => setQuickMerchant(e.target.value)}
                    placeholder="Merchant cepat (e.g. Kopi Sore)"
                    className="rounded-xl bg-white px-3 py-2 text-xs font-medium text-zinc-900 outline-none dark:bg-[#0B151D] dark:text-white"
                  />
                  <select
                    aria-label="Kategori pengingat"
                    value={quickCategory}
                    onChange={(e) => setQuickCategory(e.target.value)}
                    className="rounded-xl bg-white px-2.5 py-2 text-xs font-bold text-zinc-900 outline-none dark:bg-[#0B151D] dark:text-white"
                  >
                    {EXPENSE_CATEGORIES.map((option) => (
                      <option className="text-zinc-900" key={option} value={option}>{option}</option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  className="w-full cursor-pointer rounded-full bg-blue-600 py-2.5 text-xs font-bold text-white"
                >
                  Simpan pengingat
                </button>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
