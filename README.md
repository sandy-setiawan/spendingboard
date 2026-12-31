# Spending Board

Aplikasi catatan keuangan pribadi untuk Android dan iPhone. Catat pemasukan dan pengeluaran,
lihat kalender dan statistik, pasang anggaran, lalu unduh laporan bulanan dalam PDF.
Tanpa akun, tanpa server, semua data tersimpan di ponsel.

## Menjalankan

Semua perintah dijalankan dari folder proyek.

```powershell
npm install
```

```powershell
npm test
```

```powershell
npm run typecheck
```

### Android

Butuh Android SDK dan JDK 17 atau 21 (bawaan Android Studio bisa dipakai). Untuk membuat APK
mandiri yang bisa dipasang di ponsel:

```powershell
.\scripts\build-apk.ps1
```

Hasilnya di `android\app\build\outputs\apk\release\app-release.apk`. APK ini ditandatangani
dengan kunci debug: cukup untuk dipakai sendiri, belum bisa untuk Play Store.

Untuk mode pengembangan (emulator atau ponsel dengan USB debugging), setel dulu lingkungannya:

```powershell
$env:JAVA_HOME = "D:\Program Files\Android\jbr"; $env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"; $env:GRADLE_USER_HOME = "D:\gradle-cache"
```

```powershell
npm run android
```

Folder `D:\gradle-cache` adalah cache build; boleh dihapus kapan saja, hanya saja build
berikutnya akan mengunduhnya lagi.

`plugins/withAndroidBuildSettings.js` menjaga build tetap berjalan di Windows yang membatasi
panjang path 260 karakter.

### iPhone (tanpa Mac)

Pasang **Expo Go** dari App Store, lalu masuk dengan akun Expo yang sama di komputer dan di ponsel:

```powershell
npx expo login
```

```powershell
npm start
```

Pindai kode QR dengan kamera iPhone. Komputer dan iPhone harus di jaringan Wi-Fi yang sama.
Di Expo Go aplikasi hanya berjalan selama `npm start` aktif.

## Susunan kode

| Folder | Isi |
| --- | --- |
| `src/app` | Layar (Expo Router): empat tab, form catat, pengaturan |
| `src/components` | Kalender, grafik, daftar transaksi, komponen kecil |
| `src/db` | Skema SQLite dan query |
| `src/lib` | Hitungan murni: tanggal, Rupiah, analisis, isi PDF, cadangan |
| `src/services` | PDF, simpan file, cadangan, pengingat |
| `modules/downloads` | Modul Kotlin untuk menyimpan ke folder Downloads |
| `assets` | Ikon aplikasi, splash, ikon notifikasi (warna latarnya juga ada di `app.json` dan `src/theme.ts`) |
| `tests` | Tes untuk `src/lib` dan `src/db` |

Folder `android/` dibuat otomatis oleh `expo prebuild`; jangan diubah langsung.

## Lisensi

Kode berlisensi [MIT](LICENSE). Ikon dan gambar di folder `assets` tidak termasuk; lihat
[assets/LICENSE.md](assets/LICENSE.md).
