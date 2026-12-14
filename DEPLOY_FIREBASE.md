# Panduan Deploy MEKASUR ke Firebase (`*.web.app` — Opsi A Gratis)

Aplikasi versi Firebase Hosting berada di folder [`public/`](public/) dengan keamanan akses di [`firestore.rules`](firestore.rules).

- **Viewer (tanpa login):** Langsung mengakses beranda, mengajukan nomor surat (`pending`), melihat Rekap Surat, dan mengunduh Template Surat.
- **Admin (Login Google):** Menggunakan akun Google yang terdaftar (default utama: `himameka.utmm@gmail.com`). Dapat menyetujui/menolak permintaan, mencatat surat di luar sistem, mengelola Banner Hero, Template, Kontak WA, Excel, serta menambah Gmail Admin lain.

---

## Langkah 1 — Buat Project & Aktifkan Layanan di Firebase Console

1. Buka [Firebase Console](https://console.firebase.google.com/) dan login dengan akun Google (`himameka.utmm@gmail.com`).
2. Klik **Add project** / **Create a project**, beri nama (misalnya `mekasur-himameka`). Google Analytics boleh dinonaktifkan agar lebih cepat.
3. **Aktifkan Google Sign-In:**
   - Di menu kiri pilih **Build → Authentication → Get started**.
   - Pada tab **Sign-in method**, pilih **Google** → aktifkan **Enable** → pilih **Support email** (`himameka.utmm@gmail.com`) → **Save**.
4. **Aktifkan Cloud Firestore:**
   - Di menu kiri pilih **Build → Firestore Database → Create database**.
   - Pilih lokasi terdekat, misalnya **`asia-southeast2` (Jakarta)** atau **`asia-southeast1` (Singapore)**.
   - Pilih **Start in production mode** → **Create** *(aturan keamanannya akan otomatis dipasang dari file `firestore.rules` saat deploy).*

---

## Langkah 2 — Masukkan Konfigurasi Firebase ke Kode

1. Di Firebase Console, klik ikon **⚙️ (Project settings)** → tab **General**.
2. Di bagian **Your apps**, klik ikon **Web (`</>`)** → beri nama app (`MEKASUR Web`) → klik **Register app** *(centang juga "Also set up Firebase Hosting" jika muncul)*.
3. Salin isi objek `firebaseConfig` (`apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`), lalu tempelkan ke file:
   [`public/static/js/firebase-config.js`](public/static/js/firebase-config.js)

---

## Langkah 3 — Deploy ke `*.web.app`

Buka terminal PowerShell di folder proyek `d:\Project\MekaSure`, lalu jalankan:

```powershell
npx firebase-tools login
npx firebase-tools use --add
```
*(Pilih project Firebase yang baru Anda buat, lalu tekan Enter untuk memberi alias misalnya `default`.)*

Setelah itu, deploy **Hosting + Firestore Rules** sekaligus:

```powershell
npx firebase-tools deploy
```

Jika berhasil, terminal akan menampilkan URL live Anda, misalnya:
`https://mekasur-himameka.web.app`

---

## Langkah 4 — Login Pertama & Muat 180 Data Surat

1. Buka URL `https://<project-id>.web.app/`.
2. Klik **🔒 Masuk sebagai Admin** → **Masuk dengan Google** → pilih akun **`himameka.utmm@gmail.com`**.
   *(Sistem otomatis mengisi default Hero Banner, 3 Template awal, dan Kontak WA jika Firestore masih kosong).*
3. Buka menu **Rekap Surat**, lalu klik **📦 Muat 180 Data Awal** (atau **⬆️ Import Excel** jika sudah ada pembaruan di file `.xlsx`).
4. Untuk memberi akses Admin ke pengurus lain, klik **👥 Kelola Admin Google** dan masukkan alamat Gmail pengurus tersebut.

---

## Catatan Penting Saat Menambahkan Domain Custom (Opsional)

Jika nanti memasang domain sendiri (misalnya `surat.himameka.org`) di Firebase Hosting, pastikan domain tersebut juga ditambahkan ke **Authentication → Settings → Authorized domains** di Firebase Console agar popup Login Google tetap berfungsi.

---

## Cara Beralih ke Opsi B (Blaze Plan + Firebase Storage) Nanti

Jika suatu saat perlu mengunggah file template berukuran besar (> 500 KB) langsung ke cloud:
1. Di Firebase Console, klik **Upgrade** dari **Spark** ke **Blaze Plan**.
2. Buka **Build → Storage → Get started** untuk membuat bucket default.
3. Tambahkan bagian `"storage": { "rules": "storage.rules" }` di [`firebase.json`](firebase.json) dan jalankan `npx firebase-tools deploy --only storage`.
4. Ubah `USE_FIREBASE_STORAGE: false` menjadi `true` di [`public/static/js/firebase-config.js`](public/static/js/firebase-config.js), lalu jalankan `npx firebase-tools deploy --only hosting`.

