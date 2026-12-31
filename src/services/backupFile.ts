import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { exportBackup } from '../db/repo';
import type { Db } from '../db/types';
import { parseBackup, type Backup } from '../lib/backup';
import { todayKey } from '../lib/date';
import { saveFile, type SaveOutcome } from './saveFile';

export async function saveBackup(db: Db): Promise<SaveOutcome> {
  const name = `SpendingBoard-Cadangan-${todayKey()}.json`;
  const backup = await exportBackup(db, new Date().toISOString());
  const source = new File(Paths.cache, `ekspor-${Date.now()}.json`);
  source.create();
  await source.write(JSON.stringify(backup));
  return saveFile(db, source, name, 'application/json', 'public.json');
}

/** Membuka pemilih file; null bila dibatalkan. Data belum diubah di sini. */
export async function pickBackup(): Promise<Backup | null> {
  // Sebagian pengelola file melaporkan .json dengan jenis lain, jadi semua jenis diizinkan
  // dan isinya yang diperiksa.
  const result = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
  if (result.canceled) return null;
  return parseBackup(await new File(result.assets[0].uri).text());
}
