import { formatPercent, formatRupiah } from './money';

export type BudgetLevel = 'ok' | 'warn' | 'over';

export function budgetLevel(spent: number, limit: number): BudgetLevel {
  if (spent * 100 >= limit * 100) return 'over';
  if (spent * 100 >= limit * 80) return 'warn';
  return 'ok';
}

export function budgetMessage(spent: number, limit: number): string {
  const used = formatPercent(Math.floor((spent * 100) / limit));
  switch (budgetLevel(spent, limit)) {
    case 'over':
      return spent === limit
        ? `Anggaran bulan ini sudah habis (${used}).`
        : `Anggaran bulan ini terlampaui ${formatRupiah(spent - limit)} (${used}).`;
    case 'warn':
      return `Sudah ${used} dari anggaran. Sisa ${formatRupiah(limit - spent)}.`;
    default:
      return `${used} dari anggaran terpakai. Sisa ${formatRupiah(limit - spent)}.`;
  }
}

const RANK: Record<BudgetLevel, number> = { ok: 0, warn: 1, over: 2 };

/** True bila penambahan pengeluaran baru saja melewati ambang 80% atau 100%. */
export function crossedThreshold(before: number, after: number, limit: number): boolean {
  return RANK[budgetLevel(after, limit)] > RANK[budgetLevel(before, limit)];
}
