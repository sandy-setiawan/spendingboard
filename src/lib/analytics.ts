import {
  addDays,
  addMonths,
  datesBetween,
  dateInMonth,
  dayOfMonth,
  daysInMonth,
  firstDayOfMonth,
  formatDayMonth,
  lastDayOfMonth,
  monthOf,
  startOfWeek,
  type DateKey,
  type MonthKey,
} from './date';
import { formatPercent, formatRupiah } from './money';
import type { Transaction, TxType } from './types';

export const CATEGORY_SHARE_THRESHOLD = 40;
export const CATEGORY_RISE_THRESHOLD = 20;
export const PROJECTION_MIN_DAY = 7;

export interface Totals {
  income: number;
  expense: number;
  net: number;
}

/** Satu-satunya perhitungan total; dipakai Hari Ini, Statistik, dan PDF. */
export function totals(transactions: Transaction[]): Totals {
  let income = 0;
  let expense = 0;
  for (const tx of transactions) {
    if (tx.type === 'income') income += tx.amount;
    else expense += tx.amount;
  }
  return { income, expense, net: income - expense };
}

export interface CategoryTotal {
  categoryId: number;
  name: string;
  total: number;
  /** Persentase 0–100 dari total jenis yang sama. */
  share: number;
}

export function byCategory(transactions: Transaction[], type: TxType = 'expense'): CategoryTotal[] {
  const map = new Map<number, { name: string; total: number }>();
  let sum = 0;
  for (const tx of transactions) {
    if (tx.type !== type) continue;
    const entry = map.get(tx.categoryId) ?? { name: tx.categoryName, total: 0 };
    entry.total += tx.amount;
    sum += tx.amount;
    map.set(tx.categoryId, entry);
  }
  return [...map]
    .map(([categoryId, { name, total }]) => ({ categoryId, name, total, share: (total * 100) / sum }))
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
}

export interface Period {
  mode: 'month' | 'week';
  start: DateKey;
  end: DateKey;
  /** Hari terakhir yang sudah berjalan. */
  through: DateKey;
  /** Jumlah hari yang sudah berjalan. */
  elapsed: number;
  /** Rentang pembanding pada bulan atau minggu sebelumnya. */
  previousStart: DateKey;
  previousThrough: DateKey;
  isCurrent: boolean;
}

export function monthPeriod(month: MonthKey, today: DateKey): Period {
  const isCurrent = month === monthOf(today);
  const end = lastDayOfMonth(month);
  const through = isCurrent ? today : end;
  const previous = addMonths(month, -1);
  const previousDay = isCurrent
    ? Math.min(dayOfMonth(today), daysInMonth(previous))
    : daysInMonth(previous);
  return {
    mode: 'month',
    start: firstDayOfMonth(month),
    end,
    through,
    elapsed: dayOfMonth(through),
    previousStart: firstDayOfMonth(previous),
    previousThrough: dateInMonth(previous, previousDay),
    isCurrent,
  };
}

export function weekPeriod(today: DateKey): Period {
  const start = startOfWeek(today);
  return {
    mode: 'week',
    start,
    end: addDays(start, 6),
    through: today,
    elapsed: datesBetween(start, today).length,
    previousStart: addDays(start, -7),
    previousThrough: addDays(today, -7),
    isCurrent: true,
  };
}

const inRange = (tx: Transaction, from: DateKey, to: DateKey) => tx.date >= from && tx.date <= to;

export interface Insight {
  kind: 'share' | 'rise' | 'overspend' | 'peak';
  text: string;
}

export interface Analysis {
  totals: Totals;
  categories: CategoryTotal[];
  daily: { date: DateKey; total: number }[];
  averageDaily: number;
  /** null bila pemasukan nol. */
  expenseRatio: number | null;
  /** null bila rentang pembanding tidak punya pengeluaran. */
  change: number | null;
  /** null bila belum waktunya atau bukan bulan berjalan. */
  projection: number | null;
  insights: Insight[];
}

/** `transactions` harus mencakup rentang pembanding sampai akhir periode. */
export function analyze(transactions: Transaction[], period: Period): Analysis {
  const current = transactions.filter((tx) => inRange(tx, period.start, period.end));
  const previous = transactions.filter((tx) =>
    inRange(tx, period.previousStart, period.previousThrough),
  );
  const sum = totals(current);
  const categories = byCategory(current);
  const previousExpense = totals(previous).expense;

  const perDate = new Map<DateKey, number>();
  for (const tx of current) {
    if (tx.type === 'expense') perDate.set(tx.date, (perDate.get(tx.date) ?? 0) + tx.amount);
  }
  const daily = datesBetween(period.start, period.through).map((date) => ({
    date,
    total: perDate.get(date) ?? 0,
  }));

  let projection: number | null = null;
  if (
    period.mode === 'month' &&
    period.isCurrent &&
    period.elapsed >= PROJECTION_MIN_DAY &&
    sum.expense > 0
  ) {
    const fixed = current
      .filter((tx) => tx.type === 'expense' && tx.isFixed)
      .reduce((acc, tx) => acc + tx.amount, 0);
    const variable = sum.expense - fixed;
    projection =
      fixed + Math.round((variable * daysInMonth(monthOf(period.start))) / period.elapsed);
  }

  return {
    totals: sum,
    categories,
    daily,
    averageDaily: Math.round(sum.expense / period.elapsed),
    expenseRatio: sum.income > 0 ? (sum.expense * 100) / sum.income : null,
    change:
      previousExpense > 0 ? ((sum.expense - previousExpense) * 100) / previousExpense : null,
    projection,
    insights: buildInsights(period, sum, categories, byCategory(previous), perDate),
  };
}

function buildInsights(
  period: Period,
  sum: Totals,
  categories: CategoryTotal[],
  previousCategories: CategoryTotal[],
  perDate: Map<DateKey, number>,
): Insight[] {
  const insights: Insight[] = [];
  const lastLabel = period.mode === 'month' ? 'bulan lalu' : 'minggu lalu';

  if (sum.income > 0 && sum.expense > sum.income) {
    insights.push({
      kind: 'overspend',
      text: `Pengeluaran melebihi pemasukan sebesar ${formatRupiah(sum.expense - sum.income)}.`,
    });
  }

  for (const category of categories) {
    // Perkalian bilangan bulat agar batas tepat 40% tidak meleset karena pembulatan.
    if (category.total * 100 >= CATEGORY_SHARE_THRESHOLD * sum.expense) {
      insights.push({
        kind: 'share',
        text: `${category.name} mencapai ${formatPercent(category.share)} dari total pengeluaran.`,
      });
    }
  }

  const previousById = new Map(previousCategories.map((c) => [c.categoryId, c.total]));
  categories
    .flatMap((category) => {
      const before = previousById.get(category.categoryId);
      if (!before) return [];
      if ((category.total - before) * 100 < CATEGORY_RISE_THRESHOLD * before) return [];
      return [{ name: category.name, rise: ((category.total - before) * 100) / before }];
    })
    .sort((a, b) => b.rise - a.rise)
    .slice(0, 3)
    .forEach(({ name, rise }) => {
      insights.push({
        kind: 'rise',
        text: `${name} naik ${formatPercent(rise)} dibanding rentang yang sama ${lastLabel}.`,
      });
    });

  let peak: [DateKey, number] | null = null;
  for (const entry of [...perDate].sort(([a], [b]) => a.localeCompare(b))) {
    if (!peak || entry[1] > peak[1]) peak = entry;
  }
  if (peak) {
    insights.push({
      kind: 'peak',
      text: `Tanggal paling boros: ${formatDayMonth(peak[0])} (${formatRupiah(peak[1])}).`,
    });
  }

  return insights;
}
