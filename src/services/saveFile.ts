import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Alert, Platform } from 'react-native';
import Downloads from '../../modules/downloads';
import { getSetting, setSetting } from '../db/repo';
import type { Db } from '../db/types';
import { uniqueName } from '../lib/filename';

export type SaveOutcome =
  | { kind: 'saved'; name: string; place: string }
  /** Menu bagikan dibuka; aplikasi tidak tahu apakah file akhirnya disimpan. */
  | { kind: 'shared' }
  | { kind: 'cancelled' };

const FOLDER_SETTING = 'save_folder_uri';

export async function saveFile(
  db: Db,
  source: File,
  name: string,
  mimeType: string,
  uti: string,
): Promise<SaveOutcome> {
  if (Platform.OS === 'android') {
    if (Number(Platform.Version) >= 29) {
      if (Downloads) {
        const savedName = await Downloads.saveToDownloads(source.uri, name, mimeType);
        return { kind: 'saved', name: savedName, place: 'folder Downloads' };
      }
    } else {
      return saveToPickedFolder(db, source, name, mimeType);
    }
  }

  const target = new File(Paths.cache, name);
  if (target.exists) target.delete();
  await source.copy(target);
  await Sharing.shareAsync(target.uri, { mimeType, UTI: uti });
  return { kind: 'shared' };
}

/** Android 7–9: pengguna memilih folder satu kali, lalu dipakai seterusnya. */
async function saveToPickedFolder(
  db: Db,
  source: File,
  name: string,
  mimeType: string,
): Promise<SaveOutcome> {
  const stored = await getSetting(db, FOLDER_SETTING);
  let folder = stored ? new Directory(stored) : null;
  if (!folder?.exists) {
    try {
      folder = await Directory.pickDirectoryAsync();
    } catch (error) {
      if (/cancel/i.test(String(error))) return { kind: 'cancelled' };
      throw error;
    }
    await setSetting(db, FOLDER_SETTING, folder.uri);
  }
  const finalName = uniqueName(name, new Set(folder.list().map((entry) => entry.name)));
  const target = folder.createFile(finalName, mimeType);
  await target.write(await source.bytes());
  return { kind: 'saved', name: finalName, place: 'folder yang Anda pilih' };
}

export function announceSaved(title: string, outcome: SaveOutcome): void {
  // Untuk menu bagikan sengaja tidak ada pesan "tersimpan".
  if (outcome.kind === 'saved') Alert.alert(title, `${outcome.name} ada di ${outcome.place}.`);
}

export function announceSaveError(error: unknown): void {
  console.warn(error);
  Alert.alert(
    'Gagal menyimpan file',
    'Periksa ruang penyimpanan ponsel, lalu coba lagi.\n\n' +
      (error instanceof Error ? error.message : String(error)),
  );
}
