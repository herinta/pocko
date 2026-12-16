import { expenseCategoryKey } from '../data/expenseCategories';
import type { ReviewTransaction, SpendDateRange } from '../types/pocko';
import { addCalendarDays, calendarDayDifference, formatExpenseDate } from './expenseDate';

export function isDailySpend(entry: ReviewTransaction) {
  // Both scheduled payments and Pay early use the same stable ledger ID prefix.
  return !entry.id.startsWith('paid-') && expenseCategoryKey(entry.category) !== 'installments';
}

export function weekStart(day: string) {
  return addCalendarDays(day, -((new Date(day).getUTCDay() + 6) % 7));
}

const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'UTC' });
const month = new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'UTC' });

export function spendingBars(expenses: { date: string; entry: ReviewTransaction }[], today: string, range: SpendDateRange | null) {
  const start = range?.start ?? weekStart(today);
  const end = range?.end ?? addCalendarDays(start, 6);
  const days = calendarDayDifference(start, end) + 1;
  const interval = days <= 7 ? 'day' : days <= 56 ? 'week' : 'month';
  const totals = new Map<string, number>();
  const bucket = (date: string) => interval === 'month' ? date.slice(0, 7)
    : interval === 'week' ? String(Math.floor(calendarDayDifference(start, date) / 7)) : date;
  for (const { date, entry } of expenses) {
    if (date < start || date > end || date > today || !isDailySpend(entry)) continue;
    const key = bucket(date);
    totals.set(key, (totals.get(key) ?? 0) + entry.amount);
  }

  const bars = [];
  for (let cursor = start; cursor <= end;) {
    const first = cursor;
    const next = new Date(cursor);
    if (interval === 'month') next.setUTCMonth(next.getUTCMonth() + 1, 1);
    else next.setUTCDate(next.getUTCDate() + (interval === 'week' ? 7 : 1));
    const boundary = next.toISOString().slice(0, 10);
    const last = boundary > end ? end : addCalendarDays(boundary, -1);
    const amount = totals.get(bucket(first)) ?? 0;
    if (boundary <= cursor) break;
    cursor = boundary;
    const label: string = interval === 'day' ? weekday.format(new Date(first))
      : interval === 'week' ? 'Week ' + (bars.length + 1) : month.format(new Date(first));
    const detail = first === last ? formatExpenseDate(first) : formatExpenseDate(first) + ' – ' + formatExpenseDate(last);
    bars.push({ label, detail, amount, current: first <= today && today <= last });
  }
  return bars;
}
