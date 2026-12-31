import { CATEGORY_NAME_MAX, NOTE_MAX } from './categories';
import { isValidDateKey } from './date';
import type { Category, TransactionInput } from './types';

export const BACKUP_APP = 'spending-board';
export const BACKUP_VERSION = 1;

export interface BackupTransaction extends TransactionInput {
  id: number;
  createdAt: string;
}

export interface Backup {
  app: typeof BACKUP_APP;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  categories: Category[];
  transactions: BackupTransaction[];
  monthlyBudget: number | null;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isPositiveInt = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0;

function fail(detail: string): never {
  throw new Error(`File cadangan tidak valid: ${detail}.`);
}

/** Memeriksa seluruh isi file sebelum ada data di ponsel yang disentuh. */
export function parseBackup(text: string): Backup {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    fail('bukan JSON');
  }
  if (!isObject(data) || data.app !== BACKUP_APP) fail('bukan cadangan Spending Board');
  if (data.version !== BACKUP_VERSION) fail('versi cadangan tidak didukung');
  if (!Array.isArray(data.categories) || !Array.isArray(data.transactions)) {
    fail('daftar data tidak ada');
  }

  const categoryIds = new Set<number>();
  const categoryNames = new Set<string>();
  const categories = data.categories.map((item: unknown): Category => {
    if (!isObject(item)) fail('kategori rusak');
    const { id, name, type, isFixed } = item;
    if (!isPositiveInt(id) || categoryIds.has(id)) fail('id kategori rusak');
    if (typeof name !== 'string' || !name.trim() || name.length > CATEGORY_NAME_MAX) {
      fail('nama kategori rusak');
    }
    if (type !== 'income' && type !== 'expense') fail('jenis kategori rusak');
    if (typeof isFixed !== 'boolean') fail('kategori rusak');
    const key = `${type}:${name}`;
    if (categoryNames.has(key)) fail('nama kategori ganda');
    categoryIds.add(id);
    categoryNames.add(key);
    return { id, name, type, isFixed };
  });
  if (categories.length === 0) fail('tidak ada kategori');

  const transactionIds = new Set<number>();
  const transactions = data.transactions.map((item: unknown): BackupTransaction => {
    if (!isObject(item)) fail('transaksi rusak');
    const { id, categoryId, amount, note, date, createdAt } = item;
    if (!isPositiveInt(id) || transactionIds.has(id)) fail('id transaksi rusak');
    if (!isPositiveInt(categoryId) || !categoryIds.has(categoryId)) {
      fail('transaksi tanpa kategori');
    }
    if (!isPositiveInt(amount)) fail('nominal rusak');
    if (note !== null && (typeof note !== 'string' || [...note].length > NOTE_MAX)) {
      fail('catatan rusak');
    }
    if (!isValidDateKey(date)) fail('tanggal rusak');
    if (typeof createdAt !== 'string') fail('transaksi rusak');
    transactionIds.add(id);
    return { id, categoryId, amount, note, date, createdAt };
  });

  const budget = data.monthlyBudget;
  if (budget !== null && !isPositiveInt(budget)) fail('anggaran rusak');

  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: typeof data.exportedAt === 'string' ? data.exportedAt : '',
    categories,
    transactions,
    monthlyBudget: budget,
  };
}
