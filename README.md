# HIMAMEKA UTM & MEKASUR

Portal resmi Himpunan Mahasiswa Mekatronika Universitas Trunojoyo Madura (HIMAMEKA UTM) dengan sistem persuratan MEKASUR.

Website aktif:

- https://himameka.web.app

## Tentang Proyek

Proyek ini merupakan aplikasi web berbasis Firebase Hosting dan Cloud Firestore. Portal menampilkan profil organisasi, arsip, kabar, layanan persuratan, serta statistik interaksi pengunjung.

## Fitur Utama

- Portal homepage HIMAMEKA UTM dengan hero carousel dan kabar terbaru.
- Profil kepengurusan, arsip organisasi, dan menu layanan.
- Sistem persuratan MEKASUR untuk penomoran, rekapitulasi, approval, dan template surat.
- Login Admin Google dengan daftar admin yang dikelola melalui Firestore.
- Statistik kunjungan harian dan per jam.
- Grafik kunjungan responsif dengan pilihan `Hari ini` atau `Seluruh kunjungan`.
- Tombol suka homepage beserta jumlah suka.
- Form ulasan pengunjung yang tampil langsung di homepage.
- Area ulasan dengan scroll otomatis dan manual.
- Menu Admin untuk export statistik/ulasan ke CSV serta menghapus ulasan yang tidak pantas.
- Firestore Rules untuk membatasi akses publik dan Admin.

## Struktur Utama

```text
public/
├── index.html
└── static/
    ├── css/style.css
    ├── js/app.js
    ├── js/firebase-config.js
    └── assets/
firebase.json
firestore.rules
firestore.indexes.json
DEPLOY_FIREBASE.md
```

## Teknologi

- Firebase Hosting
- Cloud Firestore
- Firebase Authentication Google
- HTML, CSS, dan JavaScript ES Modules

## Deployment

Konfigurasi hosting dan Firestore tersedia pada `firebase.json`. Panduan lengkap deployment tersedia di:

- [DEPLOY_FIREBASE.md](DEPLOY_FIREBASE.md)

Perintah deploy:

```bash
firebase deploy --only hosting,firestore:rules
```

## Pengembangan Lokal

1. Clone repository.
2. Jalankan aplikasi melalui Live Server atau static server pada folder `public`.
3. Pastikan konfigurasi Firebase pada `public/static/js/firebase-config.js` sudah sesuai.

## Kredit

Dikembangkan untuk HIMAMEKA UTM oleh Naufal Zakka.
