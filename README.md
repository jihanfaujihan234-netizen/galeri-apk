# GaleriKu (Expo Photo & Video Gallery)

Aplikasi galeri Android berbasis **React Native + Expo (SDK 58)** untuk menampilkan, memutar, membagikan, dan mengelola foto serta video dari perangkat.

## Fitur Utama
- **Semua / Foto / Video**: Filter media dengan thumbnail cepat (`expo-image`) dan badge durasi video.
- **Pemutar Video**: Putar video langsung dengan kontrol native (`expo-video`).
- **Penampil Foto Fullscreen**: Swipe kiri/kanan antar media, ketuk 2x untuk zoom (`2.2x`), dan ketuk 1x untuk menyembunyikan/menampilkan kontrol.
- **Album**: Jelajahi folder/album di HP lengkap dengan sampul dan jumlah item.
- **Favorit**: Tandai foto/video favorit (disimpan lokal dengan AsyncStorage).
- **Multi-pilih, Bagikan & Hapus**: Tekan lama item untuk memilih banyak file, melihat detail resolusi/tanggal, membagikan (`expo-sharing`), atau menghapus dari perangkat (`expo-media-library`).

## Cara Menjalankan di HP (Expo Go)
```powershell
cd C:\Users\FAUZI\Documents\galeri-apk
npm start
```
Scan QR code menggunakan aplikasi **Expo Go** di Android.

## Cara Build File `.apk` (EAS Build)
1. Login ke akun Expo (gratis di https://expo.dev):
   ```powershell
   npx eas-cli login
   ```
2. Jalankan build APK:
   ```powershell
   npm run build:apk
   ```
   Jika diminta membuat EAS project (`Would you like to automatically create an EAS project?`), pilih **Yes**.
3. Setelah build selesai di cloud Expo, link download file `.apk` akan muncul di terminal untuk langsung di-install di HP Android.
