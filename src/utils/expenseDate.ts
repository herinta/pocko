import type { ReviewTransaction } from '../types/pocko';

const jakartaCalendar = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit',
});
const displayDate = new Intl.DateTimeFormat('id-ID', { timeZone: 'UTC', dateStyle: 'medium' });
const encodedDate = /^(\d{4}-\d{2}-\d{2})(?=$|[\sT])/;
const weekday = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

export function jakartaDate(instant = new Date()): string {
  const parts = jakartaCalendar.formatToParts(instant);
  return ['year', 'month', 'day'].map((type) => parts.find((part) => part.type === type)?.value).join('-');
}

export function addCalendarDays(day: string, count: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

export function isCalendarDate(day: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const date = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(day);
}

export function calendarDayDifference(start: string, end: string): number {
  return (Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000;
}

export function payCycleStart(day: string, offset = 0): string {
  const date = new Date(`${day}T00:00:00Z`);
  const monthOffset = (date.getUTCDate() < 16 ? -1 : 0) + offset;
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + monthOffset, 16)).toISOString().slice(0, 10);
}

export function payCycleLabel(start: string): string {
  return `${formatExpenseDate(start)} – ${formatExpenseDate(addCalendarDays(payCycleStart(start, 1), -1))}`;
}

export function expenseDate(expense: Pick<ReviewTransaction, 'dateTime' | 'createdAt'>): string | undefined {
  const explicit = expense.dateTime.match(encodedDate)?.[1];
  if (explicit && isCalendarDate(explicit)) return explicit;

  const loggedAt = new Date(expense.createdAt ?? '');
  if (Number.isNaN(loggedAt.getTime())) return;
  const day = jakartaDate(loggedAt);
  const label = expense.dateTime.trim().toLowerCase();
  if (/^(yesterday|kemarin)\b/.test(label)) return addCalendarDays(day, -1);

  const dayOfWeek = label.match(/^(sun|mon|tue|wed|thu|fri|sat)\b/)?.[0];
  if (dayOfWeek) {
    const loggedWeekday = new Date(`${day}T00:00:00Z`).getUTCDay();
    return addCalendarDays(day, -((loggedWeekday - weekday.indexOf(dayOfWeek) + 7) % 7));
  }
  return day;
}

export function formatExpenseDate(day: string): string {
  return displayDate.format(new Date(`${day}T00:00:00Z`));
}

export function formatExpenseDateTime(value: string): string {
  const day = expenseDate({ dateTime: value });
  return day ? `${formatExpenseDate(day)}${value.slice(day.length)}` : value;
}

export function expenseHour(dateTime: string): number | undefined {
  const time = dateTime.match(/\b(0?[1-9]|1[0-2]):[0-5]\d\s*(AM|PM)\b/i);
  if (!time) return;
  return (Number(time[1]) % 12) + (time[2].toUpperCase() === 'PM' ? 12 : 0);
}
