export const EXPENSE_CATEGORIES = [
  'Makan',
  'Jajan',
  'Kopi',
  'Transport',
  'Kost',
  'Belanja Harian',
  'Skincare',
  'Makeup',
  'Kesehatan',
  'Main',
  'Tagihan',
  'Cicilan',
  'Saving',
  'Lainnya',
] as const;

export function isExpenseCategory(category: string): boolean {
  return EXPENSE_CATEGORIES.some((option) => option === category);
}

export function expenseCategoryKey(category: string): string {
  return category.trim().replace(/\s+/g, ' ').toLowerCase();
}
