/** Batas digit nominal; 12 digit masih jauh di bawah batas bilangan bulat aman. */
export const MAX_AMOUNT_DIGITS = 12;

export function formatNumber(value: number): string {
  return String(Math.abs(Math.round(value))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function formatRupiah(value: number): string {
  return `${value < 0 ? '−' : ''}Rp${formatNumber(value)}`;
}

/** Nominal dengan penanda + atau − supaya tidak hanya bergantung pada warna. */
export function formatSigned(value: number, type: 'income' | 'expense'): string {
  return `${type === 'income' ? '+' : '−'}Rp${formatNumber(value)}`;
}

/** Mengubah teks isian ("25.000", "0050") menjadi bilangan bulat; 0 bila kosong. */
export function parseAmount(text: string): number {
  const digits = text.replace(/\D/g, '').replace(/^0+/, '').slice(0, MAX_AMOUNT_DIGITS);
  return digits === '' ? 0 : Number(digits);
}

export function formatAmountInput(text: string): string {
  const amount = parseAmount(text);
  return amount === 0 ? '' : formatNumber(amount);
}

export function formatPercent(value: number, decimals = 0): string {
  return `${value.toFixed(decimals).replace('.', ',')}%`;
}

/** Label sumbu grafik yang ringkas: 1500000 -> "1,5 jt". */
export function formatCompact(value: number): string {
  const short = (n: number, suffix: string) =>
    `${(Math.round(n * 10) / 10).toString().replace('.', ',')}${suffix}`;
  if (value >= 1_000_000_000) return short(value / 1_000_000_000, ' M');
  if (value >= 1_000_000) return short(value / 1_000_000, ' jt');
  if (value >= 1_000) return short(value / 1_000, ' rb');
  return String(Math.round(value));
}
