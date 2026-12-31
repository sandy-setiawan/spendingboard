import { byCategory, totals } from './analytics';
import {
  formatDate,
  formatMonth,
  isLastDayOfMonth,
  lastDayOfMonth,
  monthOf,
  type DateKey,
  type MonthKey,
} from './date';
import { formatPercent, formatRupiah, formatSigned } from './money';
import type { Transaction } from './types';

export const reportFileName = (month: MonthKey) => `Laporan-Keuangan-${month}.pdf`;

export type ReportAvailability = { available: true } | { available: false; reason: string };

/** Bulan berjalan baru bisa diunduh pada hari terakhirnya; bulan lampau kapan saja. */
export function reportAvailability(
  month: MonthKey,
  today: DateKey,
  transactionCount: number,
): ReportAvailability {
  if (transactionCount === 0) return { available: false, reason: 'Belum ada transaksi.' };
  const current = monthOf(today);
  if (month > current) return { available: false, reason: 'Bulan ini belum dimulai.' };
  if (month === current && !isLastDayOfMonth(today)) {
    return { available: false, reason: `Bisa diunduh pada ${formatDate(lastDayOfMonth(month))}.` };
  }
  return { available: true };
}

const escapeHtml = (text: string) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export function buildReportHtml(
  month: MonthKey,
  transactions: Transaction[],
  createdOn: DateKey,
): string {
  const rows = transactions
    .filter((tx) => monthOf(tx.date) === month)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
  const sum = totals(rows);

  const categoryRows = byCategory(rows)
    .map(
      (c) =>
        `<tr><td>${escapeHtml(c.name)}</td><td class="num">${formatRupiah(c.total)}</td><td class="num">${formatPercent(c.share, 1)}</td></tr>`,
    )
    .join('');

  const detailRows = rows
    .map(
      (tx) =>
        `<tr><td class="nowrap">${formatDate(tx.date)}</td><td>${tx.type === 'income' ? 'Pemasukan' : 'Pengeluaran'}</td><td>${escapeHtml(tx.categoryName)}</td><td>${escapeHtml(tx.note ?? '')}</td><td class="num">${formatSigned(tx.amount, tx.type)}</td></tr>`,
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Laporan Keuangan ${formatMonth(month)}</title>
<style>
  @page { margin: 14mm; }
  body { font-family: sans-serif; color: #111827; font-size: 11px; margin: 0; }
  h1 { font-size: 20px; margin: 0 0 2px; }
  h2 { font-size: 13px; margin: 20px 0 6px; }
  .muted { color: #4b5563; margin: 0; }
  table { width: 100%; border-collapse: collapse; }
  th, td { text-align: left; padding: 4px 6px; border-bottom: 1px solid #d1d5db; vertical-align: top; overflow-wrap: anywhere; }
  th { border-bottom: 2px solid #111827; }
  thead { display: table-header-group; }
  tr { page-break-inside: avoid; }
  .num { text-align: right; white-space: nowrap; }
  .nowrap { white-space: nowrap; }
</style>
</head>
<body>
  <h1>Laporan Keuangan ${formatMonth(month)}</h1>
  <p class="muted">Dibuat ${formatDate(createdOn)} · Spending Board</p>

  <h2>Ringkasan</h2>
  <table>
    <tr><td>Total pemasukan</td><td class="num">${formatSigned(sum.income, 'income')}</td></tr>
    <tr><td>Total pengeluaran</td><td class="num">${formatSigned(sum.expense, 'expense')}</td></tr>
    <tr><td><strong>Selisih</strong></td><td class="num"><strong>${formatRupiah(sum.net)}</strong></td></tr>
  </table>

  <h2>Pengeluaran per kategori</h2>
  ${
    categoryRows
      ? `<table><thead><tr><th>Kategori</th><th class="num">Jumlah</th><th class="num">Persentase</th></tr></thead><tbody>${categoryRows}</tbody></table>`
      : '<p class="muted">Tidak ada pengeluaran bulan ini.</p>'
  }

  <h2>Rincian transaksi</h2>
  <table>
    <thead><tr><th>Tanggal</th><th>Jenis</th><th>Kategori</th><th>Catatan</th><th class="num">Nominal</th></tr></thead>
    <tbody>${detailRows}</tbody>
  </table>
</body>
</html>`;
}
