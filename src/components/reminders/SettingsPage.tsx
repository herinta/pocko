import { AmountInput } from '../shared/AmountInput';
import React, { useState } from 'react';
import { SalarySettings } from '../money/IncomePanel';
import { SwipeRow } from '../shared/SwipeRow';
import { Bell, BellRing, Play, Plus, ChevronLeft } from 'lucide-react';
import { EXPENSE_CATEGORIES } from '../../data/expenseCategories';
import { usePockoStore } from '../../store/usePockoStore';
import type { ReminderScheduleType, SpendTimeSlot } from '../../types/pocko';
import { formatIDRCompact } from '../../utils/currency';

const SCHEDULE_LABELS: Record<ReminderScheduleType, string> = {
  weekday: 'Mon–Fri',
  weekend: 'Sat–Sun',
  daily: 'Every day',
};

export const SettingsPage: React.FC = () => {
  const [salary, setSalary] = useState(false);
  const setOpen = usePockoStore((s) => s.setSettingsOpen);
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
  const [quickCategory, setQuickCategory] = useState('Coffee');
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
    const hour = Math.min(23, Math.max(0, Number(hhRaw) || 0));
    const minute = Math.min(59, Math.max(0, Number(mmRaw) || 0));
    const timeSlot: SpendTimeSlot =
      hour < 11 ? 'morning' : hour < 16 ? 'afternoon' : hour < 20 ? 'evening' : 'late_night';

    addReminderRule({
      title,
      message: message || `Time for ${title.trim()}. Any expenses to log?`,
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
    <main className="mx-auto min-h-dvh w-full max-w-xl px-4 pt-[calc(1.25rem+env(safe-area-inset-top))] pb-24">
      <header className="mb-5 flex items-center gap-3">
        <button type="button" onClick={() => setOpen(false)} aria-label="Back"
          className="icon-btn">
          <ChevronLeft className="h-5 w-5" />
        </button>
        <h1 className="text-xl font-extrabold">Settings</h1>
      </header>
      <div className="segments mb-4">
        {['Notifications', 'Automatic salary'].map((label, index) => (
          <button type="button" key={label} aria-pressed={salary === Boolean(index)} onClick={() => setSalary(Boolean(index))}
            className="w-1/2">{label}</button>
        ))}
      </div>
      {salary ? <SalarySettings /> : (
        <section className="pocko-card p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="icon-tile h-9 w-9">
                  <BellRing className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-base font-extrabold text-zinc-900 dark:text-white">
                    Reminders
                  </h3>
                </div>
              </div>
            </div>

            {/* Browser Push Notification Permission Banner */}
            {notifPerm !== 'unsupported' && notifPerm !== 'granted' && (
              <div className="inset-panel mt-4 flex items-center justify-between gap-3 px-3.5 py-2.5">
                <div className="text-muted text-xs font-medium">
                  Allow system notifications while Pocko is open.
                </div>
                <button
                  type="button"
                  onClick={() => void requestPushPermission()}
                  className="btn btn-sm shrink-0"
                >
                  Allow
                </button>
              </div>
            )}

            {/* Reminder List */}
            <div className="mt-4 space-y-2.5">
              {reminderRules.map((rule) => {
                const timeValue = `${String(rule.hour).padStart(2, '0')}:${String(rule.minute).padStart(2, '0')}`;
                return (
                  <SwipeRow key={rule.id} label={rule.title} onDelete={() => {
                    if (window.confirm(`Delete reminder ${rule.title}?`)) deleteReminderRule(rule.id);
                  }}>
                  <div
                    className="inset-panel p-3.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5">
                        <span className="mt-0.5 text-lg">{rule.emoji}</span>
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-extrabold text-zinc-900 dark:text-white">
                              {rule.title}
                            </span>
                            <span className="tint rounded-full px-2 py-0.5 text-[10px] font-bold">
                              {SCHEDULE_LABELS[rule.scheduleType]}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] leading-snug text-muted">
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
                              className="field field-compact max-w-32 tabular-nums"
                            />
                            {rule.kind === 'saving_lunch' ? (
                              <span className="text-[10px] font-semibold text-muted">WIB</span>
                            ) : (
                              <span className="tabular-nums text-[10px] font-semibold text-muted">
                                Quick log: {rule.quickMerchant} ({formatIDRCompact(rule.quickAmount)})
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          title="Preview notification"
                          onClick={() => {
                            triggerReminderPreview(rule);
                            setOpen(false);
                          }}
                          className="btn-secondary btn-sm"
                        >
                          <Play className="h-2.5 w-2.5 fill-current" />
                          Test
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleReminderRule(rule.id)}
                          aria-pressed={rule.enabled} className="btn-secondary btn-sm"
                        >
                          {rule.enabled ? 'On' : 'Off'}
                        </button>
                      </div>
                    </div>
                  </div>
                  </SwipeRow>
                );
              })}
            </div>

            {/* Add Custom Reminder */}
            {!adding ? (
              <button
                type="button"
                onClick={() => setAdding(true)}
                className="btn mt-4 w-full"
              >
                <Plus className="h-4 w-4" />
                Add reminder
              </button>
            ) : (
              <form
                onSubmit={handleAddRule}
                className="inset-panel mt-4 space-y-2.5 p-3.5"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-800 dark:text-white">
                    <Bell className="tone-accent h-4 w-4" />
                    New reminder
                  </span>
                  <button
                    type="button"
                    onClick={() => setAdding(false)}
                    className="text-action"
                  >
                    Cancel
                  </button>
                </div>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Title (e.g. Afternoon coffee)"
                  className="field field-compact"
                />
                <input
                  type="text"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Reminder message"
                  className="field field-compact"
                />
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  <input
                    type="time"
                    aria-label="Reminder time"
                    value={timeStr}
                    onChange={(e) => setTimeStr(e.target.value)}
                    className="field field-compact"
                  />
                  <select
                    aria-label="Reminder schedule"
                    value={scheduleType}
                    onChange={(e) => setScheduleType(e.target.value as ReminderScheduleType)}
                    className="field field-compact"
                  >
                    <option value="weekday">Mon–Fri</option>
                    <option value="weekend">Sat–Sun</option>
                    <option value="daily">Every day</option>
                  </select>
                  <AmountInput
                    min="5000"
                    step="5000"
                    value={quickAmount}
                    onValueChange={setQuickAmount}
                    placeholder="Rp" aria-label="Reminder amount"
                    className="field field-compact col-span-2 sm:col-span-1"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={quickMerchant}
                    onChange={(e) => setQuickMerchant(e.target.value)}
                    placeholder="Merchant (e.g. Coffee shop)"
                    className="field field-compact"
                  />
                  <select
                    aria-label="Reminder category"
                    value={quickCategory}
                    onChange={(e) => setQuickCategory(e.target.value)}
                    className="field field-compact"
                  >
                    {EXPENSE_CATEGORIES.map((option) => (
                      <option className="text-zinc-900" key={option} value={option}>{option}</option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  className="btn w-full"
                >
                  Save reminder
                </button>
              </form>
            )}
        </section>
      )}
    </main>
  );
};
