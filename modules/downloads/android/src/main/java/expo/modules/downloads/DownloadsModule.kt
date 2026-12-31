package expo.modules.downloads

import android.content.ContentValues
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class DownloadsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("Downloads")

    // Menyalin file milik aplikasi ke folder Downloads lewat MediaStore (Android 10+),
    // tanpa izin penyimpanan. File bernama sama tidak ditimpa: MediaStore memberi nomor.
    AsyncFunction("saveToDownloads") { sourceUri: String, fileName: String, mimeType: String ->
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
        throw CodedException("ERR_DOWNLOADS_UNSUPPORTED", "Butuh Android 10 ke atas.", null)
      }
      val context = appContext.reactContext
        ?: throw CodedException("ERR_DOWNLOADS_CONTEXT", "Aplikasi belum siap.", null)
      val resolver = context.contentResolver

      val values = ContentValues().apply {
        put(MediaStore.MediaColumns.DISPLAY_NAME, fileName)
        put(MediaStore.MediaColumns.MIME_TYPE, mimeType)
        put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
        put(MediaStore.MediaColumns.IS_PENDING, 1)
      }
      val target = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
        ?: throw CodedException("ERR_DOWNLOADS_CREATE", "File tidak bisa dibuat.", null)

      try {
        val input = resolver.openInputStream(Uri.parse(sourceUri))
          ?: throw IllegalStateException("File sumber tidak bisa dibuka.")
        input.use { source ->
          val output = resolver.openOutputStream(target)
            ?: throw IllegalStateException("File tujuan tidak bisa dibuka.")
          output.use { source.copyTo(it) }
        }
        val done = ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING, 0) }
        resolver.update(target, done, null, null)
      } catch (error: Exception) {
        // Jangan tinggalkan file setengah jadi, misalnya saat penyimpanan penuh.
        resolver.delete(target, null, null)
        throw CodedException("ERR_DOWNLOADS_WRITE", error.message ?: "Gagal menulis file.", error)
      }

      var savedName = fileName
      resolver.query(target, arrayOf(MediaStore.MediaColumns.DISPLAY_NAME), null, null, null)?.use {
        if (it.moveToFirst()) savedName = it.getString(0)
      }
      savedName
    }
  }
}
