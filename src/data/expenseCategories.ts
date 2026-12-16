export const EXPENSE_CATEGORIES = [
  'Meals', 'Snacks', 'Coffee', 'Transport', 'Rent', 'Groceries', 'Skincare',
  'Makeup', 'Health', 'Entertainment', 'Bills', 'Installments', 'Savings', 'Other',
] as const;

// Existing budgets retain their original database keys when edited or rolled over.
const legacy = new Map([
  ['makan', 'Meals'], ['jajan', 'Snacks'], ['kopi', 'Coffee'], ['kost', 'Rent'],
  ['belanja harian', 'Groceries'], ['kesehatan', 'Health'], ['main', 'Entertainment'],
  ['tagihan', 'Bills'], ['cicilan', 'Installments'], ['saving', 'Savings'], ['lainnya', 'Other'],
]);

export function categoryLabel(category: string): string {
  const name = category.trim().replace(/\s+/g, ' ');
  return legacy.get(name.toLowerCase()) ?? name;
}

export function isExpenseCategory(category: string): boolean {
  return EXPENSE_CATEGORIES.some((option) => option === categoryLabel(category));
}

export function expenseCategoryKey(category: string): string {
  return categoryLabel(category).toLowerCase();
}
