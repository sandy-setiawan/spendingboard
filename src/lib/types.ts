import type { DateKey } from './date';

export type TxType = 'income' | 'expense';

export interface Category {
  id: number;
  name: string;
  type: TxType;
  isFixed: boolean;
}

export interface TransactionInput {
  categoryId: number;
  amount: number;
  note: string | null;
  date: DateKey;
}

/** Transaksi beserta data kategorinya; jenis selalu diambil dari kategori. */
export interface Transaction extends TransactionInput {
  id: number;
  createdAt: string;
  categoryName: string;
  type: TxType;
  isFixed: boolean;
}
