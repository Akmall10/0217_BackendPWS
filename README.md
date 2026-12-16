# 0217_PlantCare — Aplikasi Perawatan Tanaman Hias

Repositori resmi proyek akhir mata kuliah **Pengembangan Aplikasi Mobile (PAM) 2026** — Universitas Muhammadiyah Yogyakarta, dikembangkan berdasarkan **Software Requirement Specification (SRS) PlantCare v1.1**.

PlantCare membantu pengguna mencatat koleksi tanaman hias, menjadwalkan perawatan berulang, serta mendokumentasikan perkembangan tanaman melalui jurnal pertumbuhan bergambar.

> **Cakupan Minggu Ini:** Fokus pengerjaan minggu ini adalah **Backend REST API (Node.js + Express), Skema Database PostgreSQL, dan Seeding Data Awal**. Implementasi antarmuka aplikasi Android (Jetpack Compose, MVVM, Navigation Compose) serta fitur penyimpanan foto lokal perangkat (`FIL-01..FIL-05`) belum dikerjakan minggu ini dan dijadwalkan pada tahap berikutnya.

---

## Arsitektur & Teknologi

| Komponen | Teknologi | Status |
| --- | --- | --- |
| **Backend REST API** | Node.js, Express.js, Sequelize ORM, JWT (`jsonwebtoken`), `bcrypt`, `pg`, `cors`, `dotenv` | Selesai (Minggu 1), Sequelize dan Swagger (Minggu 2) |
| **Dokumentasi API** | Swagger UI / OpenAPI 3.0.3 di `/api-docs` | Selesai (Minggu 2) |
| **Deployment** | Vercel (backend) + Supabase (PostgreSQL) | Konfigurasi siap (Minggu 2) |
| **Basis Data** | PostgreSQL (Cloud / Lokal) dengan relasi Foreign Key & `ON DELETE CASCADE` | Selesai (Minggu 1) |
| **Aplikasi Android** | Kotlin, Jetpack Compose, Navigation Compose, MVVM, Retrofit | Menunggu giliran (Belum dikerjakan) |
| **Penyimpanan Foto Jurnal** | Penyimpanan internal Android (`filesDir/jurnal/`) | Menunggu giliran (Belum dikerjakan) |

---

## Struktur Direktori (Backend)

```text
0217_PlantCare/
├── .gitignore
├── README.md
└── backend/
    ├── .env.example
    ├── package.json
    ├── package-lock.json
    ├── server.js
    ├── vercel.json
    ├── docs/
    │   ├── openapi.json
    │   └── swagger.js
    ├── scripts/
    │   └── verify-backend.js
    ├── tests/
    │   └── swagger.test.js
    └── src/
        ├── db.js
        ├── schema.sql
        ├── seed.js
        ├── models/
        │   ├── index.js
        │   ├── user.js
        │   ├── refreshToken.js
        │   ├── kategori.js
        │   ├── jenisPerawatan.js
        │   ├── tanaman.js
        │   ├── jadwalPerawatan.js
        │   └── jurnalPertumbuhan.js
        ├── controllers/
        │   ├── authController.js
        │   ├── jadwalController.js
        │   ├── jenisPerawatanController.js
        │   ├── jurnalController.js
        │   ├── kategoriController.js
        │   └── tanamanController.js
        ├── middleware/
        │   └── auth.js
        ├── routes/
        │   ├── authRoutes.js
        │   ├── jadwalRoutes.js
        │   ├── jenisPerawatanRoutes.js
        │   ├── jurnalRoutes.js
        │   ├── kategoriRoutes.js
        │   └── tanamanRoutes.js
        └── utils/
            ├── dateAttr.js
            └── helpers.js
```

---

## Skema Basis Data PostgreSQL

Skema didefinisikan pada `backend/src/schema.sql` (DDL dengan constraint `CHECK`, `UNIQUE`, `ON DELETE`) dan dipetakan ke 7 model Sequelize di `backend/src/models/` beserta asosiasinya. Skema mengikuti ERD dan Kamus Data SRS PlantCare v1.1 (Lampiran B.2 & B.3):

1. `users` — akun pengguna dengan `role` (`admin` / `user`) dan `password_hash` (`bcrypt`).
2. `refresh_tokens` — penyimpanan refresh token berumur 7 hari dengan status `revoked` (`ON DELETE CASCADE` ke `users`).
3. `kategori` — master kategori tanaman dengan `kebutuhan_cahaya` (`rendah`, `sedang`, `tinggi`).
4. `jenis_perawatan` — master jenis perawatan (contoh: `Menyiram`, `Memupuk`, `Memangkas`, `Mengganti Media Tanam`).
5. `tanaman` — koleksi tanaman milik pengguna (`user_id` `ON DELETE CASCADE`, `kategori_id` `ON DELETE RESTRICT`).
6. `jadwal_perawatan` — aturan perawatan berulang per tanaman (`tanaman_id` `ON DELETE CASCADE`, `jenis_perawatan_id` `ON DELETE RESTRICT`).
7. `jurnal_pertumbuhan` — catatan pertumbuhan dan `foto_path` per tanaman (`tanaman_id` `ON DELETE CASCADE`).

---

## Panduan Instalasi & Menjalankan Backend

### 1. Prasyarat
- Node.js versi LTS (disarankan v18+)
- PostgreSQL (cloud seperti Supabase/Neon atau instance lokal)

### 2. Instalasi Dependensi
```bash
cd backend
npm install
```

### 3. Konfigurasi Variabel Lingkungan
Salin `backend/.env.example` menjadi `backend/.env` lalu sesuaikan nilainya (file `.env` diabaikan oleh `.gitignore` sehingga kredensial tidak ikut ter-commit):

```env
PORT=5000
NODE_ENV=development
DATABASE_URL=postgresql://postgres:password_anda@localhost:5432/plantcare
JWT_SECRET=ganti_dengan_kunci_rahasia_access_token
JWT_REFRESH_SECRET=ganti_dengan_kunci_rahasia_refresh_token
```

### 4. Inisialisasi Skema, Seeding, dan Menjalankan Server
```bash
# Menjalankan seeding mandiri (opsional, juga otomatis berjalan saat server start)
npm run seed

# Menjalankan server produksi / standar
npm start

# Menjalankan server mode pengembangan (auto-reload)
npm run dev

# Menjalankan verifikasi struktur skema, model, route, OpenAPI, dan utilitas backend
npm run verify

# Menjalankan smoke test Swagger dan proteksi JWT (tanpa database)
npm test
```

Setelah server berjalan, buka **http://localhost:5000/api-docs** untuk Swagger UI dan **http://localhost:5000/openapi.json** untuk dokumen OpenAPI.

Akun admin awal yang dibuat oleh proses seeding (`AUTH-08`):
- **Email:** `admin@plantcare.com`
- **Role:** `admin`

Data master awal yang diisi otomatis oleh proses seeding (`JNS-06`):
- Jenis Perawatan: `Menyiram`, `Memupuk`, `Memangkas`, `Mengganti Media Tanam`.
- Kategori Awal: `Tanaman Hias Daun`, `Tanaman Hias Bunga`.

---

## Dokumentasi Endpoint REST API

Seluruh endpoint mengembalikan format respons JSON seragam (SRS Bagian 4.4):
```json
{
  "success": true,
  "message": "Deskripsi hasil operasi",
  "data": {}
}
```

Endpoint terlindungi mewajibkan header `Authorization: Bearer <access_token>`.

| Method | Endpoint | Deskripsi | Hak Akses | ID SRS |
| --- | --- | --- | --- | --- |
| `GET` | `/` | Status ringkas layanan API | Publik | - |
| `GET` | `/api/health` | Pemeriksaan kesehatan layanan backend | Publik | - |
| `POST` | `/api/auth/register` | Registrasi akun baru (otomatis peran `user`, password di-hash `bcrypt`) | Publik | `AUTH-01`..`AUTH-03`, `AUTH-08` |
| `POST` | `/api/auth/login` | Login dan penerbitan `accessToken` (15m) & `refreshToken` (7d) | Publik | `AUTH-04`, `ROL-01` |
| `POST` | `/api/auth/refresh` | Memperbarui `accessToken` memakai `refreshToken` aktif | Publik | `AUTH-06` |
| `POST` | `/api/auth/logout` | Mencabut `refreshToken` (`revoked = TRUE`) di database | Login | `AUTH-07` |
| `GET` | `/api/kategori?search=` | Daftar dan pencarian kategori case-insensitive terurut berdasarkan nama | Login | `KAT-02`, `KAT-05` |
| `POST` | `/api/kategori` | Tambah kategori baru (validasi nama unik maks. 50 karakter & cahaya) | Admin | `KAT-01`, `KAT-06`, `ROL-04` |
| `PUT` | `/api/kategori/:id` | Ubah data kategori | Admin | `KAT-03`, `KAT-06`, `ROL-04` |
| `DELETE` | `/api/kategori/:id` | Hapus kategori (menolak `409` bila masih dipakai tanaman) | Admin | `KAT-04`, `KAT-06`, `ROL-04` |
| `GET` | `/api/jenis-perawatan?search=` | Daftar dan pencarian jenis perawatan | Login | `JNS-02`, `JNS-05` |
| `POST` | `/api/jenis-perawatan` | Tambah master jenis perawatan | Admin | `JNS-01`, `ROL-04` |
| `PUT` | `/api/jenis-perawatan/:id` | Ubah master jenis perawatan | Admin | `JNS-03`, `ROL-04` |
| `DELETE` | `/api/jenis-perawatan/:id` | Hapus jenis perawatan (menolak `409` bila masih dipakai jadwal) | Admin | `JNS-04`, `ROL-04` |
| `GET` | `/api/tanaman?search=&kategori_id=` | Daftar tanaman milik user (atau seluruh tanaman mode baca untuk admin) | Login | `TAN-02`, `TAN-06`, `ROL-04` |
| `GET` | `/api/tanaman/:id` | Detail tanaman lengkap beserta daftar jadwal dan jurnal terkait | Login (Pemilik / Admin) | `TAN-03`, `TAN-07` |
| `POST` | `/api/tanaman` | Tambah tanaman baru (validasi tanggal tanam WIB & jumlah >= 1) | User | `TAN-01`, `ROL-03` |
| `PUT` | `/api/tanaman/:id` | Ubah data tanaman milik sendiri | User (Pemilik) | `TAN-04`, `TAN-07` |
| `DELETE` | `/api/tanaman/:id` | Hapus tanaman beserta jadwal & jurnal terkait secara `CASCADE` | User (Pemilik) | `TAN-05`, `TAN-07` |
| `GET` | `/api/jadwal?search=&status=` | Daftar jadwal perawatan terurut `tanggal_berikutnya ASC` | Login | `JDW-02`, `JDW-03`, `JDW-07` |
| `POST` | `/api/jadwal` | Tambah jadwal perawatan baru untuk tanaman milik sendiri | User | `JDW-01`, `ROL-03` |
| `PUT` | `/api/jadwal/:id` | Ubah jadwal perawatan milik sendiri | User (Pemilik) | `JDW-05`, `ROL-03` |
| `DELETE` | `/api/jadwal/:id` | Hapus jadwal perawatan milik sendiri | User (Pemilik) | `JDW-06`, `ROL-03` |
| `PATCH` | `/api/jadwal/:id/selesai` | Tandai selesai dan hitung ulang `tanggal_berikutnya` (`hari ini WIB + interval_hari`) | User (Pemilik) | `JDW-04`, `ROL-03` |
| `GET` | `/api/jurnal?tanaman_id=&search=&kondisi=` | Daftar entri jurnal pertumbuhan terurut dari tanggal terbaru | Login | `JRN-02`, `JRN-03`, `JRN-06` |
| `POST` | `/api/jurnal` | Tambah entri jurnal pertumbuhan (validasi nilai non-negatif & tanggal WIB) | User | `JRN-01`, `ROL-03` |
| `PUT` | `/api/jurnal/:id` | Ubah entri jurnal termasuk pembaruan/penghapusan `foto_path` | User (Pemilik) | `JRN-04`, `ROL-03` |
| `DELETE` | `/api/jurnal/:id` | Hapus entri jurnal milik sendiri | User (Pemilik) | `JRN-05`, `ROL-03` |

Kode status HTTP yang digunakan: `200`, `201`, `400` (validasi), `401` (belum login / token tidak valid), `403` (tidak berhak / pelanggaran peran & kepemilikan), `404` (tidak ditemukan), `409` (konflik data / relasi aktif), dan `500` (kesalahan server).

---

## Dokumentasi API (Swagger)

- Swagger UI: `/api-docs`, dokumen OpenAPI 3.0.3: `/openapi.json` (28 operasi, skema request/response, skema keamanan Bearer JWT).
- Cara mencoba: `POST /api/auth/login` (atau register), salin `accessToken`, klik **Authorize**, tempel token **tanpa** awalan `Bearer `, lalu jalankan endpoint dengan **Try it out**.
- Aset Swagger UI (versi 5.36.0) dimuat dari jsDelivr sehingga browser membutuhkan akses internet.

## Deployment (Vercel + Supabase)

1. **Supabase**: buat project, lalu salin *Connection string* (Transaction pooler) dari *Project Settings > Database* sebagai `DATABASE_URL`.
2. **Vercel**: impor repositori GitHub ini dan atur **Root Directory** ke `backend`.
3. Isi Environment Variables: `NODE_ENV=production`, `DATABASE_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`.
4. Deploy. Skema tabel dan seeding dibuat otomatis pada permintaan `/api/...` pertama (init database lazy), jadi tidak perlu menjalankan SQL manual.
5. Uji: `https://<project>.vercel.app/api/health`, lalu buka `https://<project>.vercel.app/api-docs`.

Server memakai SSL ke database bila `NODE_ENV=production`. Jangan memasukkan `.env` ke GitHub.

---

## Progress Mingguan

### Minggu 1 — Backend REST API, Skema Database PostgreSQL, dan Seeding

Pengerjaan difokuskan pada seluruh lapisan server, basis data PostgreSQL, otorisasi peran, dan dokumentasi API (belum mencakup implementasi aplikasi Android).

- **Konfigurasi Repositori & Fondasi Server Express**
  - `6d82b3b` — Menambahkan aturan `.gitignore` untuk melindungi `.env`, `node_modules/`, dan artefak build.
  - `b7f7cb4` — Menginisialisasi `backend/package.json` dengan dependensi Express, PostgreSQL (`pg`), JWT, `bcrypt`, `cors`, dan `dotenv`.
  - `3f33d1b` — Menambahkan `backend/package-lock.json` untuk mengunci versi pustaka backend.
  - `f030687` — Menyediakan templat `backend/.env.example` agar kredensial asli tidak ter-commit.
  - `2c0e569` — Membuat kerangka awal `backend/server.js` dengan CORS, JSON parser, dan endpoint root.
  - `44b5a75` — Menambahkan endpoint `/api/health`, handler 404 JSON seragam, dan error handler global.
- **Skema Basis Data PostgreSQL & Seeding Awal (`AUTH-08`, `JNS-06`)**
  - `95b1218` — Membuat modul koneksi pool PostgreSQL (`backend/src/db.js`) dengan dukungan SSL produksi.
  - `8700eb7` — Membuat skema tabel `users` dan `refresh_tokens` (`AUTH-03`, `AUTH-07`, `ROL-01`).
  - `2f069cc` — Menambahkan skema tabel master `kategori` dan `jenis_perawatan` (`KAT-01`, `JNS-01`).
  - `c0c150f` — Menambahkan skema tabel `tanaman` beserta relasi FK ke `users` (`CASCADE`) dan `kategori` (`RESTRICT`) (`TAN-01`, `TAN-05`).
  - `058a502` — Menambahkan skema tabel `jadwal_perawatan` dan `jurnal_pertumbuhan` dengan `ON DELETE CASCADE` (`JDW-01`, `JRN-01`).
  - `829f55d` — Membuat skrip seeding inisialisasi skema dan akun admin awal (`AUTH-08`).
  - `35a171b` — Menambahkan seeding empat data awal jenis perawatan wajib (`Menyiram`, `Memupuk`, `Memangkas`, `Mengganti Media Tanam`) (`JNS-06`).
  - `2095158` — Menambahkan seeding kategori awal, skrip `npm run seed`, dan integrasi seeding otomatis saat startup server.
- **Middleware Autentikasi, Otorisasi Peran & Utilitas (`AUTH-05`, `ROL-01`..`ROL-04`)**
  - `13cd80c` — Menambahkan middleware `authenticateToken` untuk verifikasi JWT `Authorization: Bearer` (`AUTH-05`).
  - `df622ff` — Menambahkan middleware `requireAdmin` untuk proteksi endpoint master data (`ROL-01`, `ROL-03`, `KAT-06`).
  - `303bd69` — Menambahkan utilitas tanggal zona waktu WIB (`todayWIB`, `addDaysFromTodayWIB`) dan guard `adminReadOnly` (`ROL-03`, `ROL-04`).
- **Fitur 3.1 Autentikasi Pengguna (`AUTH-01`..`AUTH-08`)**
  - `81ad638` — Menambahkan handler `register` dengan validasi format email, password minimal 8 karakter, dan hashing `bcrypt`.
  - `7d67f85` — Menambahkan handler `login` dengan pesan error umum serta penerbitan access & refresh token JWT.
  - `97ac449` — Menambahkan handler `refreshToken` dan `logout` dengan pencabutan token di tabel `refresh_tokens`.
  - `dfc4be4` — Mendaftarkan routing endpoint `/api/auth` ke `server.js`.
- **Fitur 3.2 Manajemen Kategori Tanaman (`KAT-01`..`KAT-06`)**
  - `3574272` — Menambahkan handler daftar dan pencarian kategori case-insensitive (`KAT-02`, `KAT-05`).
  - `594b514` — Menambahkan handler create, update, dan delete kategori dengan proteksi relasi `409` (`KAT-01`, `KAT-03`, `KAT-04`).
  - `b1f66e3` — Mendaftarkan routing `/api/kategori` dengan proteksi `requireAdmin` untuk mutasi (`KAT-06`, `ROL-04`).
- **Fitur 3.4 Manajemen Jenis Perawatan (`JNS-01`..`JNS-06`)**
  - `eb9bdc9` — Menambahkan handler daftar dan pencarian jenis perawatan (`JNS-02`, `JNS-05`).
  - `a2a8126` — Menambahkan handler create, update, dan delete jenis perawatan dengan proteksi relasi `409` (`JNS-01`, `JNS-03`, `JNS-04`).
  - `f1c283e` — Mendaftarkan routing `/api/jenis-perawatan` dengan otorisasi admin (`ROL-04`).
- **Fitur 3.3 Manajemen Tanaman (`TAN-01`..`TAN-07`)**
  - `f5853b5` — Menambahkan handler daftar, pencarian, filter kategori, dan detail tanaman beserta jadwal & jurnal terkait (`TAN-02`, `TAN-03`, `TAN-06`).
  - `575f1b8` — Menambahkan handler create, update, dan delete tanaman dengan validasi kepemilikan, tanggal WIB, dan mode hanya-baca admin (`TAN-01`, `TAN-04`, `TAN-05`, `TAN-07`).
  - `b9c44bc` — Mendaftarkan routing `/api/tanaman` ke `server.js`.
- **Fitur 3.5 Manajemen Jadwal Perawatan (`JDW-01`..`JDW-07`)**
  - `9682bd0` — Menambahkan handler daftar jadwal terurut `tanggal_berikutnya ASC` dengan pencarian dan filter status (`JDW-02`, `JDW-03`, `JDW-07`).
  - `37ba679` — Menambahkan handler create, update, dan delete jadwal dengan verifikasi kepemilikan tanaman (`JDW-01`, `JDW-05`, `JDW-06`, `ROL-03`).
  - `9956748` — Menambahkan handler `tandaiSelesai` untuk menghitung ulang `tanggal_berikutnya` sesuai WIB (`JDW-04`).
  - `e8e5191` — Mendaftarkan routing `/api/jadwal` termasuk `PATCH /:id/selesai`.
- **Fitur 3.6 Manajemen Jurnal Pertumbuhan (`JRN-01`..`JRN-06`)**
  - `7c187fb` — Menambahkan handler daftar jurnal terurut tanggal terbaru dengan filter tanaman, kondisi, dan pencarian catatan (`JRN-02`, `JRN-03`, `JRN-06`).
  - `cb02cd2` — Menambahkan handler create, update, dan delete jurnal dengan validasi non-negatif, tanggal WIB, dan kepemilikan (`JRN-01`, `JRN-04`, `JRN-05`).
  - `d99cb86` — Mendaftarkan routing `/api/jurnal` ke `server.js`.
- **Verifikasi Otomatis & Dokumentasi Proyek**
  - `4fccd2e` — Menambahkan skrip `backend/scripts/verify-backend.js` (`npm run verify`) untuk memvalidasi skema SQL, registrasi route, helper WIB, dan `.env.example`.
  - `83f0de3` — Menyusun dokumentasi awal proyek, arsitektur, skema database, dan panduan instalasi backend di `README.md`.

### Minggu 2 — Sequelize ORM, Swagger, dan Persiapan Deployment

- Migrasi seluruh akses data dari query `pg` mentah ke **Sequelize ORM**: 7 model dan asosiasi, controller ditulis ulang dengan perilaku endpoint yang sama.
- Menambahkan **Swagger UI** (`/api-docs`) dan dokumen **OpenAPI** 28 operasi, plus smoke test `npm test`.
- Menambahkan `vercel.json`, inisialisasi database lazy untuk Vercel, dan panduan deployment Vercel + Supabase.
- Perbaikan: refresh token kini unik (`jwtid`), sehingga dua login pada detik yang sama tidak lagi gagal dengan 500.
- Format tanggal di JSON kini konsisten `YYYY-MM-DDT00:00:00.000Z` di zona waktu server mana pun.

### Minggu Berikutnya (Rencana)
- Deploy ke Vercel dan Supabase, lalu uji `/api-docs` secara online.
- Implementasi aplikasi Android berbasis Kotlin, Jetpack Compose, Navigation Compose, arsitektur MVVM, dan Retrofit client.
- Integrasi autentikasi otomatis (interceptor JWT & refresh token) dan penyesuaian UI berbasis peran (`ROL-02`).
- Implementasi fitur **Penyimpanan File Lokal** foto jurnal (`FIL-01`..`FIL-05`, `JRN-07`).

---

## Status Fitur (SRS PlantCare v1.1)

| Fitur SRS | ID Kebutuhan | Backend REST API & DB | Aplikasi Android (Compose/MVVM) | Catatan |
| --- | --- | --- | --- | --- |
| **3.1 Autentikasi Pengguna** | `AUTH-01`..`AUTH-08` | Selesai | Belum dikerjakan | Register, login, JWT 15m, refresh 7d, logout revoke, bcrypt, dan seed admin selesai di backend. |
| **3.2 Manajemen Kategori Tanaman** | `KAT-01`..`KAT-06` | Selesai | Belum dikerjakan | CRUDS penuh, validasi nama unik/cahaya, proteksi `409` bila dipakai tanaman, dan guard admin `403`. |
| **3.3 Manajemen Tanaman** | `TAN-01`..`TAN-07` | Selesai | Belum dikerjakan | CRUDS penuh, filter kategori, detail lengkap (jadwal & jurnal), validasi kepemilikan `403`, cascade delete. |
| **3.4 Manajemen Jenis Perawatan** | `JNS-01`..`JNS-06` | Selesai | Belum dikerjakan | CRUDS penuh, proteksi `409` bila dipakai jadwal, dan seeding 4 jenis perawatan wajib (`JNS-06`). |
| **3.5 Manajemen Jadwal Perawatan** | `JDW-01`..`JDW-07` | Selesai | Belum dikerjakan | CRUDS penuh, urutan `tanggal_berikutnya ASC`, filter status, serta `PATCH /:id/selesai` berbasis tanggal WIB. |
| **3.6 Manajemen Jurnal Pertumbuhan** | `JRN-01`..`JRN-06` | Selesai | Belum dikerjakan | CRUDS penuh, filter tanaman/kondisi, pencarian catatan, validasi nilai non-negatif, dan kolom `foto_path`. Integrasi kamera/galeri (`JRN-07`) menunggu tahap Android. |
| **3.7 Otorisasi Berbasis Peran** | `ROL-01`, `ROL-03`, `ROL-04` | Selesai | Belum dikerjakan (`ROL-02`) | Verifikasi klaim `role` JWT, `requireAdmin`, `adminReadOnly`, dan pemeriksaan `user_id` selesai di backend; penyesuaian menu UI (`ROL-02`) menunggu tahap Android. |
| **3.8 Penyimpanan File Lokal** | `FIL-01`..`FIL-05` | Kolom `foto_path` siap (`FIL-03`) | Belum dikerjakan (menunggu giliran) | Kompresi gambar, penyimpanan internal `filesDir/jurnal/`, placeholder, dan hapus file lokal dikerjakan pada tahap aplikasi Android. |
