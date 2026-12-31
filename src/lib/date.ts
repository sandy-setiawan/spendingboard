/**
 * Tanggal disimpan sebagai teks lokal 'YYYY-MM-DD' supaya tidak bergeser saat
 * jam atau zona waktu ponsel diubah. Hitungan antar tanggal memakai UTC agar
 * bebas dari pergeseran waktu musim panas.
 */
export type DateKey = string;
export type MonthKey = string;

export const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export const DAY_NAMES = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
export const DAY_NAMES_SHORT = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

const pad2 = (value: number) => String(value).padStart(2, '0');

export function toDateKey(date: Date): DateKey {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function todayKey(): DateKey {
  return toDateKey(new Date());
}

export function parseDateKey(key: DateKey): { year: number; month: number; day: number } {
  const [year, month, day] = key.split('-').map(Number);
  return { year, month, day };
}

export function monthOf(date: DateKey): MonthKey {
  return date.slice(0, 7);
}

export function dayOfMonth(date: DateKey): number {
  return Number(date.slice(8, 10));
}

export function daysInMonth(month: MonthKey): number {
  const [year, m] = month.split('-').map(Number);
  return new Date(Date.UTC(year, m, 0)).getUTCDate();
}

export function dateInMonth(month: MonthKey, day: number): DateKey {
  return `${month}-${pad2(day)}`;
}

export function firstDayOfMonth(month: MonthKey): DateKey {
  return dateInMonth(month, 1);
}

export function lastDayOfMonth(month: MonthKey): DateKey {
  return dateInMonth(month, daysInMonth(month));
}

export function isLastDayOfMonth(date: DateKey): boolean {
  return dayOfMonth(date) === daysInMonth(monthOf(date));
}

export function addMonths(month: MonthKey, delta: number): MonthKey {
  const [year, m] = month.split('-').map(Number);
  const date = new Date(Date.UTC(year, m - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}`;
}

function toUtc(key: DateKey): Date {
  const { year, month, day } = parseDateKey(key);
  return new Date(Date.UTC(year, month - 1, day));
}

export function addDays(key: DateKey, delta: number): DateKey {
  const date = toUtc(key);
  date.setUTCDate(date.getUTCDate() + delta);
  return date.toISOString().slice(0, 10);
}

/** 0 = Senin ... 6 = Minggu */
export function weekdayIndex(key: DateKey): number {
  return (toUtc(key).getUTCDay() + 6) % 7;
}

export function startOfWeek(key: DateKey): DateKey {
  return addDays(key, -weekdayIndex(key));
}

export function isValidDateKey(value: unknown): value is DateKey {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  return toUtc(value).toISOString().slice(0, 10) === value;
}

export function datesBetween(from: DateKey, to: DateKey): DateKey[] {
  const dates: DateKey[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) dates.push(date);
  return dates;
}

/** Sel grid bulanan dengan minggu mulai Senin; null = sel kosong. */
export function monthGrid(month: MonthKey): (DateKey | null)[] {
  const cells: (DateKey | null)[] = Array(weekdayIndex(firstDayOfMonth(month))).fill(null);
  for (let day = 1; day <= daysInMonth(month); day += 1) cells.push(dateInMonth(month, day));
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function formatMonth(month: MonthKey): string {
  const [year, m] = month.split('-').map(Number);
  return `${MONTH_NAMES[m - 1]} ${year}`;
}

export function formatDayMonth(date: DateKey): string {
  const { month, day } = parseDateKey(date);
  return `${day} ${MONTH_NAMES[month - 1]}`;
}

export function formatDate(date: DateKey): string {
  return `${formatDayMonth(date)} ${parseDateKey(date).year}`;
}

export function formatDateWithDay(date: DateKey): string {
  return `${DAY_NAMES[weekdayIndex(date)]}, ${formatDate(date)}`;
}
