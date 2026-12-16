import type { UpcomingBill } from '../types/pocko';

const monthFormat = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', month: 'long', year: 'numeric' });

export function billMonthLabel(month: string) {
  return month ? monthFormat.format(new Date(month + '-01T00:00:00Z')) : 'No due date';
}

export function billTotal(bills: UpcomingBill[]) {
  return bills.reduce((sum, bill) => sum + bill.amount, 0);
}

export function groupBills(bills: UpcomingBill[]) {
  const groups = new Map<string, UpcomingBill[]>();
  for (const bill of bills) {
    const month = bill.dueOn?.slice(0, 7) ?? '';
    const group = groups.get(month);
    if (group) group.push(bill);
    else groups.set(month, [bill]);
  }
  return [...groups].sort(([a], [b]) => (a || 'undated').localeCompare(b || 'undated'))
    .map(([month, entries]) => ({
      month,
      total: billTotal(entries),
      bills: entries.sort((a, b) => (a.dueOn ?? '').localeCompare(b.dueOn ?? '') || a.title.localeCompare(b.title)),
    }));
}
