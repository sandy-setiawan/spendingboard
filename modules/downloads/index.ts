import { requireOptionalNativeModule } from 'expo';

interface DownloadsModule {
  /** Mengembalikan nama file yang benar-benar tersimpan. */
  saveToDownloads(sourceUri: string, fileName: string, mimeType: string): Promise<string>;
}

/** null di iPhone dan di Expo Go, karena modul Kotlin ini hanya ada di build Android sendiri. */
export default requireOptionalNativeModule<DownloadsModule>('Downloads');
