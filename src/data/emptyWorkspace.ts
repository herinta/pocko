import type { HabitChallenge } from '../types/pocko';
import { LUNCH_SAVING_AMOUNT } from './lunchReminder';

// Keep the original IDs to preserve links in existing workspaces.
export const EMPTY_CHALLENGE: HabitChallenge = {
  id: 'habit-coffee', title: '', currentDay: 1, totalDays: 7, keptSoFar: 0, dailySaving: 25000,
  insight: '', actedToday: false,
  days: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((dayLabel) => ({ dayLabel, status: 'upcoming' })),
};

export const EMPTY_LUNCH_CHALLENGE: HabitChallenge = {
  ...EMPTY_CHALLENGE, id: 'habit-lunch', dailySaving: LUNCH_SAVING_AMOUNT,
};
