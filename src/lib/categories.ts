import type { Category, TxType } from './types';

const expense = (id: number, name: string, isFixed = false): Category => ({
  id,
  name,
  type: 'expense',
  isFixed,
});
const income = (id: number, name: string): Category => ({
  id,
  name,
  type: 'income' as TxType,
  isFixed: false,
});

export const BUILTIN_CATEGORIES: Category[] = [
  expense(1, 'Makanan & Minuman'),
  expense(2, 'Transportasi'),
  expense(3, 'Tempat Tinggal', true),
  expense(4, 'Tagihan & Utilitas', true),
  expense(5, 'Belanja Harian'),
  expense(6, 'Belanja Pribadi'),
  expense(7, 'Pendidikan', true),
  expense(8, 'Kesehatan'),
  expense(9, 'Hiburan & Rekreasi'),
  expense(10, 'Sosial & Donasi'),
  expense(11, 'Cicilan & Utang', true),
  expense(12, 'Lainnya'),
  income(13, 'Gaji'),
  income(14, 'Uang Saku'),
  income(15, 'Usaha & Freelance'),
  income(16, 'Hadiah'),
  income(17, 'Lainnya'),
];

export const isBuiltinCategory = (id: number) => id <= BUILTIN_CATEGORIES.length;

export const CATEGORY_NAME_MAX = 30;
export const NOTE_MAX = 100;
