/**
 * Formats a numeric amount into Indonesian Rupiah (e.g., Rp92.500).
 */
export function formatIDR(amount: number): string {
  const abs = Math.round(Math.abs(amount));
  const formatted = abs.toLocaleString('id-ID');
  return amount < 0 ? `-Rp${formatted}` : `Rp${formatted}`;
}

/**
 * Formats large Rupiah amounts compactly for chart ticks, badges, and tight chips
 * (e.g., Rp40K, Rp1.8M).
 */
export function formatIDRCompact(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    const millions = (abs / 1_000_000).toFixed(1).replace(/\.0$/, '');
    return `${sign}Rp${millions}M`;
  }
  if (abs >= 1_000) {
    return `${sign}Rp${Math.round(abs / 1_000)}K`;
  }
  return `${sign}Rp${Math.round(abs)}`;
}
