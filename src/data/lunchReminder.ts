import type { LunchReminderRule } from '../types/pocko';
import { formatIDR } from '../utils/currency';

export const LUNCH_SAVING_AMOUNT = 30000;

export const LUNCH_REMINDER: LunchReminderRule = {
  id: 'saving-lunch-morning',
  kind: 'saving_lunch',
  title: 'Lunch reminder',
  message: `Pack lunch today and save ${formatIDR(LUNCH_SAVING_AMOUNT)}`,
  hour: 6,
  minute: 0,
  scheduleType: 'daily',
  enabled: true,
  emoji: '🍱',
};
