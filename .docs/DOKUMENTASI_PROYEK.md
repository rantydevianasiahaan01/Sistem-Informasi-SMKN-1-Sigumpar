# Dokumentasi Lengkap Proyek — Sistem Informasi SMKN 1 Sigumpar

Dokumen ini menjelaskan secara menyeluruh arsitektur sistem, teknologi dan bahasa pemrograman, fitur serta fungsi pada masing-masing peran, pendekatan pengembangan (*methodology*), dan strategi pengujian pada proyek **Sistem Informasi SMKN 1 Sigumpar**.

---

## 1. Gambaran Umum Proyek

**Sistem Informasi SMKN 1 Sigumpar** adalah aplikasi manajemen akademik dan operasional sekolah terpadu yang dimigrasikan ke arsitektur **Laravel + Inertia.js + React + TypeScript**. Aplikasi ini melayani **8 peran pengguna** (*role-based access control*) dengan batas otorisasi ketat pada tingkat middleware maupun antarmuka:

1. **Tata Usaha** (`tata-usaha`)
2. **Guru Mata Pelajaran** (`guru-mapel`)
3. **Wali Kelas** (`wali-kelas`)
4. **Bimbingan Konseling** (`bk`)
5. **Pembina Pramuka** (`pramuka`)
6. **Koordinator Vokasi** (`vokasi`)
7. **Kepala Sekolah** (`kepala-sekolah`)
8. **Wakil Kepala Sekolah** (`waka-sekolah`)

---

## 2. Bahasa Pemrograman, Framework, & Pustaka Utama

### Backend
- **Bahasa Pemrograman**: PHP `^8.3` (dijalankan dan diuji pada PHP `8.4`)
- **Framework Utama**: Laravel Framework `^13.17`
- **Bridge SPA Monolitik**: `inertiajs/inertia-laravel` `^3.8`
- **Olah Spreadsheet (Excel/CSV)**: `phpoffice/phpspreadsheet` `^5.13` (pembuatan template `.xlsx` dan pembacaan file `.xlsx`/`.xls`/`.csv` untuk impor massal)
- **Database**: PostgreSQL 16 (skema UUID pada seluruh entitas utama, dikelola melalui `.delcom-models` menggunakan Sequelize `^6.37.7`)

### Frontend
- **Bahasa Pemrograman**: TypeScript `^5.8.3` (*strict mode*)
- **UI Library**: React `^19.1.0` + React DOM `^19.1.0`
- **Adapter SPA**: `@inertiajs/react` `^2.0.10`
- **Styling & Desain**: Tailwind CSS `^4.3.5` (`@tailwindcss/vite`), font **Plus Jakarta Sans** & **Inter**, serta palet sistem desain dari `.docs/aplikasi-proto.fig` (`#1C5891` sebagai warna utama)
- **Ikon & Notifikasi**: `lucide-react` `^0.468.0`, `react-hot-toast` `^2.5.2`
- **Bundler**: Vite `^6.3.2` dengan *code-splitting* per halaman (*lazy loading*) dan `manualChunks` (`vendor`, `icons`)

### Kualitas Kode & Pengujian
- **Static Analysis & Formatter**: `larastan/larastan` `^3.16` (PHPStan), `laravel/pint` `^1.27`, TypeScript `tsc --noEmit`
- **Unit & Integration Test Backend**: `phpunit/phpunit` `^12.5.12` (Xdebug coverage `--min=100`)
- **Unit & Component Test Frontend**: `vitest` `^5.1.2`, `@testing-library/react` `^16.3.0`, `@vitest/coverage-v8`
- **End-to-End (E2E) UI Test**: `@playwright/test` `^1.52.0` di folder `.test-ui/`

---

## 3. Arsitektur Sistem

Aplikasi menerapkan prinsip **Clean Architecture** yang memisahkan logika bisnis murni dari lapisan HTTP, persistensi, dan antarmuka:

```
┌──────────────────────────────────────────────────────────────────────┐
│                         Lapisan Presentasi                           │
│   React 19 + TypeScript (resources/js/pages, components, layouts)    │
│                 ↕ Inertia.js Protocol (JSON / Props)                 │
├──────────────────────────────────────────────────────────────────────┤
│                       Lapisan HTTP & Routing                         │
│   routes/web.php  ──▶  Middleware (auth, role:...)  ──▶  Controllers │
├──────────────────────────────────────────────────────────────────────┤
│                        Lapisan Application                           │
│   - ImportMasterService   (Template & Impor Massal Excel/JSON/CSV)   │
│   - PenilaiNilaiAkhirService (Orkestrasi penilaian akhir siswa)      │
├──────────────────────────────────────────────────────────────────────┤
│                          Lapisan Domain                              │
│   - NamaPeran (Value Object daftar 8 peran resmi)                    │
│   - KalkulatorNilaiAkhir (Perhitungan murni nilai akhir berbobot)    │
├──────────────────────────────────────────────────────────────────────┤
│                      Lapisan Infrastructure                          │
│   - ScryptHasher (Kompatibilitas verifikasi hash password legacy)    │
│   - AuditLogger  (Pencatatan aktivitas ke tabel audit_log)           │
│   - PostgreSQL   (Skema tabel & view di .delcom-models)              │
└──────────────────────────────────────────────────────────────────────┘
```

### Struktur Direktori Penting
- `app/Domain/` — Objek nilai dan layanan perhitungan domain murni tanpa ketergantungan framework.
- `app/Application/` — Layanan orkestrasi fitur (*use case*) seperti impor Excel/JSON dan kalkulasi nilai akhir.
- `app/Infrastructure/` — Implementasi teknis (hashing `ScryptHasher`, `AuditLogger`).
- `app/Http/Controllers/` — Controller tipis per modul (`Academic`, `Auth`, `Bk`, `Guru`, `Kepsek`, `Profile`, `Vocational`, `Waka`, `Wali`).
- `app/Http/Middleware/EnsureRole.php` — Penegakan hak akses peran pada setiap grup rute.
- `resources/js/` — Halaman Inertia (`pages/`), komponen bersama (`Modal.tsx`, `FileUploadField.tsx`, `ImportMasterBar.tsx`, `TabelMonitoring.tsx`), tata letak (`AppLayout.tsx`), dan konfigurasi menu (`config/menuByRole.ts`).
- `.delcom-models/` — Definisi model Sequelize PostgreSQL dengan UUID (`npm run db:sync`, `npm run db:seed`).
- `.test-ui/` — Rencana uji (`TEST_PLAN.md`), konfigurasi Playwright, dan 10 suite pengujian E2E UI.

---

## 4. Rincian Fitur & Fungsi Utama per Modul

### 4.1 Autentikasi, Profil, & Dashboard
- **`SessionController`** (`GET /login`, `POST /login`, `POST /logout`, `GET /ganti-password`, `POST /ganti-password`): Autentikasi username/password, dukungan verifikasi hash lama (`ScryptHasher`) serta migrasi otomatis ke bcrypt, kewajiban ganti password awal, dan pencatatan log login ke `audit_log`.
- **`ProfileController`** (`GET /profile`, `POST /profile/password`, `POST /profile/foto`, `DELETE /profile/foto`): Informasi akun, data kepegawaian guru terkait, pembaruan password, serta unggah/hapus foto profil.
- **`DashboardController`** (`GET /`): Ringkasan identitas pengguna aktif dan daftar pengumuman sekolah berpaginasi.

### 4.2 Tata Usaha (`role:tata-usaha`, prefix `/academic`)
- **Master Akademik**:
  - `TahunAjaranController` (`/academic/tahun-ajaran`): CRUD tahun ajaran dan aktivasi tahun ajaran aktif.
  - `KelasController` (`/academic/kelas`): CRUD data kelas, penentuan wali kelas, dan otomatis membuat rombel pada tahun ajaran aktif (menolak penghapusan kelas yang masih terhubung rombel).
  - `MapelController` (`/academic/mapel`): CRUD mata pelajaran dan KKM.
  - `GuruController` (`/academic/guru`): CRUD data guru, pencarian, serta pembuatan akun login per peran (`buatAkun`).
  - `SiswaController` (`/academic/siswa`): CRUD data siswa, pencarian, dan penempatan rombel aktif.
- **Operasional & Jadwal**:
  - `PengumumanController` (`/academic/pengumuman`, `/pengumuman/{id}`): Pengelolaan pengumuman sekolah.
  - `ArsipSuratController` (`/academic/arsip-surat`): Pengarsipan surat (PDF/JPG/PNG) menggunakan `FileUploadField`, disertai penautan surat pengganti dan pengunduhan berkas.
  - `JadwalController` (`/academic/jadwal`): Pengelolaan pengampu mata pelajaran serta jadwal mengajar.
  - `PiketController` (`/academic/piket`) & `UpacaraController` (`/academic/upacara`): Pengelolaan jadwal piket guru dan jadwal upacara.
- **Impor Massal Excel / JSON** (`ImportMasterController` & `ImportMasterService`):
  - Menyediakan endpoint `GET /academic/{entitas}/template?format=xlsx|json` dan `POST /academic/{entitas}/import` untuk entitas `siswa`, `guru`, `mapel`, `kelas`, `pengampu`, `jadwal`, dan `piket`.

### 4.3 Guru Mata Pelajaran (`role:guru-mapel`)
- **`InputNilaiController`** (`/input-nilai`):
  - **Daftar Nilai**: Input nilai per siswa (Tugas, Kuis, UTS, UAS, Praktik, Predikat Perilaku) via modal, perhitungan nilai akhir otomatis melalui `PenilaiNilaiAkhirService` & `KalkulatorNilaiAkhir`, pencatatan histori perubahan pada `riwayat_nilai`, serta **Impor Massal Excel/JSON** (`/input-nilai/template` & `/input-nilai/import`) yang telah terisi daftar siswa di rombel aktif.
  - **Bobot & Konversi Perilaku**: Pengaturan persentase bobot (harian, tugas, kuis, UTS, UAS, praktik, perilaku) dan tabel konversi predikat perilaku (`A`–`E`).
  - **Penilaian Harian**: Penambahan penilaian harian via modal (`Tambah Penilaian Harian`) serta **Impor Massal Excel/JSON** (`/input-nilai/harian/template` & `/input-nilai/harian/import`).
- **`AbsensiSiswaController`** (`/absensi-siswa`): Pencatatan kehadiran siswa per jadwal mengajar dan tanggal.
- **`AbsensiGuruController`** (`/absensi-guru`): Pencatatan kehadiran guru (masuk/pulang) beserta foto bukti.
- **`PerangkatPembelajaranController`** (`/perangkat-pembelajaran`): Unggah dokumen RPP/silabus/modul ajar dengan versioning dan status review.

### 4.4 Wali Kelas (`role:wali-kelas`, prefix `/wali`)
- **`PresensiHarianController`** (`/wali/absensi-siswa`): Pencatatan presensi harian kelas perwalian melalui modal (`Catat Presensi Harian`) serta **Impor Massal Excel/JSON** (`/wali/absensi-siswa/template` & `/wali/absensi-siswa/import`).
- **`RekapNilaiController`** (`/wali/rekap-nilai`): Rekapitulasi nilai seluruh mata pelajaran siswa di kelas perwalian.
- **`ParentingController`** (`/wali/parenting`), **`KebersihanKelasController`** (`/wali/kebersihan-kelas`), & **`RefleksiController`** (`/wali/refleksi`): Dokumentasi pertemuan orang tua (beserta foto), penilaian kebersihan kelas, dan catatan refleksi wali kelas via modal.

### 4.5 Bimbingan Konseling (`role:bk`, prefix `/bk`)
- **`BkController`**: Pengelolaan pemanggilan orang tua (`/bk/pemanggilan`), pendampingan & pembinaan orang tua (`/bk/pendampingan`), pengajuan pengembalian siswa ke orang tua (`/bk/pengembalian`), data orang tua, dan lampiran dokumen BK.

### 4.6 Pembina Pramuka & Koordinator Vokasi
- **`PramukaController`** (`role:pramuka`): Absensi kepramukaan (`/vocational/absensi`), pengelolaan silabus kegiatan (`/pramuka/silabus`), dan laporan kegiatan (`/pramuka/laporan`).
- **`PklController`** (`role:vokasi`, `/vokasi/*-pkl`): Pengelolaan mitra perusahaan & penempatan lokasi PKL, progres PKL, nilai PKL, serta riwayat perpindahan lokasi PKL.
- **`UkkController`** (`role:vokasi`, `/vokasi/*-ukk`): Bank soal UKK, progres uji kompetensi, nilai UKK, dan penerbitan sertifikat UKK.

### 4.7 Kepala Sekolah & Wakil Kepala Sekolah
- **`KepsekController`** (`role:kepala-sekolah`, prefix `/kepsek`):
  - **Evaluasi Kinerja Guru** (`/kepsek/evaluasi-kinerja`): Pengelolaan evaluasi 5 komponen berbobot (*Perencanaan 20%*, *Pelaksanaan 30%*, *Penilaian 20%*, *Pengembangan 15%*, *Kedisiplinan 15%*), pratinjau skor akhir langsung pada modal Tambah/Ubah, konfirmasi Hapus, serta **Impor Massal Excel/JSON** (`/kepsek/evaluasi-kinerja/template` & `/kepsek/evaluasi-kinerja/import`).
  - **Monitoring & Persetujuan**: Rekap absensi guru/siswa, review perangkat pembelajaran, monitoring PKL & UKK, persetujuan pengembalian siswa (`/kepsek/persetujuan-pengembalian`), dan rekap nilai final (`/kepsek/rekap-nilai-final`).
- **`WakaController`** (`role:waka-sekolah`, prefix `/waka`):
  - **Kurikulum & Supervisi Guru** (`/waka/kurikulum`): Antarmuka 2 tab (**Program Kerja** dan **Supervisi Guru**) dengan fitur lengkap Tambah, Ubah, dan Hapus berbasis modal pada masing-masing tab.
  - **Monitoring**: Jadwal mengajar, absensi guru, review perangkat pembelajaran, dan catatan parenting.

---

## 5. Pendekatan Pembuatan Proyek

1. **Test-Driven Development (TDD) & Zero-Regression**: Setiap perubahan fitur disertai pengujian unit/fitur dan komponen sehingga logika bisnis dan UI tetap terjamin 100%.
2. **Clean Architecture & Modularitas**: Memisahkan logika perhitungan murni (`KalkulatorNilaiAkhir`), layanan aplikasi (`ImportMasterService`, `PenilaiNilaiAkhirService`), dan controller HTTP; serta memakai komponen UI bersama (`Modal`, `FileUploadField`, `ImportMasterBar`, `TabelMonitoring`) agar tidak ada duplikasi kode.
3. **Type Safety & Konsistensi Gaya**:
   - Backend: PHPStan/Larastan + Laravel Pint.
   - Frontend: TypeScript `strict: true` + Vite build verification.
4. **UI/UX Berbasis Desain Figma**: Mengadopsi token desain dari `.docs/aplikasi-proto.fig` (sidebar `#1C5891`, garis pohon submenu, breadcrumb topbar, kartu putih `#FFFFFF` dengan border `#E8EAED`, fokus input biru lembut `#1C5891`, modal header berwarna & footer abu-abu terang, serta font *Plus Jakarta Sans* & *Inter*).

---

## 6. Strategi, Teknik, & Hasil Pengujian (White Box, Black Box, & Performance)

### 6.1 White Box Testing (Pengujian Struktural & Cakupan Kode)
Pengujian *white box* dilakukan dengan mengetahui struktur internal kode, percabangan `if/else`, validasi, transaksi database, dan kalkulasi domain untuk memastikan **100% baris dan cabang kode teruji**:

| Alat / Framework | Teknik yang Digunakan | Yang Diuji | Hasil Terbaru |
|------------------|-----------------------|------------|---------------|
| **PHPUnit 12 + Xdebug** | *Statement & Branch Coverage* (`--min=100`), isolasi transaksi `DatabaseTransactions` pada PostgreSQL uji (`pkm_smkn1sigumpar_test`), serta `UploadedFile::fake()` | Seluruh kelas di `app/Domain/`, `app/Application/`, `app/Infrastructure/`, `app/Http/Controllers/`, dan `app/Http/Middleware/` | **59 tests, 650 assertions — LULUS (Cakupan 100%)** |
| **PHPStan / Larastan** | *Static Type Analysis* tanpa eksekusi | Keamanan tipe parameter, return type, query builder, dan null-safety | **0 error — LULUS** |
| **Laravel Pint** | *Automated Code Style Linting* | Kepatuhan gaya penulisan PHP/Laravel (PSR-12 / Laravel preset) | **Passed — LULUS** |
| **Vitest 5 + Testing Library + v8** | *Component & Branch Coverage* (`100%` global threshold), `jsdom`, dan mock `router` Inertia | Seluruh halaman React/TSX, komponen bersama (`Modal`, `FileUploadField`, `ImportMasterBar`, `TabelMonitoring`), `AppLayout`, dan `menuByRole` | **100% Statements, 100% Branches, 100% Functions, 100% Lines — LULUS** |
| **TypeScript (`tsc --noEmit`)** | *Strict Type Checking* | Konsistensi props Inertia, tipe state, dan komponen TSX | **0 error — LULUS** |

> Catatan cakupan PHPUnit: `tests/Feature/Database/SkemaPdmV2Test.php` menguji skrip SQL legacy di `.delcom-models/v2/` (sebelum migrasi UUID) dan tidak disertakan dalam suite HTTP/Unit harian; `app/Providers` serta `app/Models/User.php` dikecualikan di `phpunit.xml`.

### 6.2 Black Box Testing (Pengujian Fungsional & Antarmuka Pengguna)
Pengujian *black box* dilakukan melalui **Playwright** (`.test-ui/`) dari sudut pandang pengguna akhir pada browser nyata terhadap server `http://localhost:7101` tanpa melihat implementasi internal:

- **Rencana Uji**: `.test-ui/TEST_PLAN.md` (**10 Test Suite**, **33 Test Case**).
- **Yang Diuji**:
  - `TS-01` Autentikasi, toggle password, error kredensial salah, guard otorisasi `403` lintas peran, profil & logout.
  - `TS-02` Dashboard, collapse/expand grup menu sidebar, penanda menu aktif, dan breadcrumb.
  - `TS-03` & `TS-04` Tata Usaha: Tahun Ajaran, Kelas (termasuk proteksi hapus relasi rombel), Mapel, Guru, Siswa, Pengumuman, Arsip Surat (`FileUploadField`), Jadwal Mengajar & Pengampu, Piket, dan Upacara.
  - `TS-05` Guru Mapel: Input Nilai Siswa (modal & bilah impor Excel/JSON), Bobot & Konversi Perilaku, Penilaian Harian (modal & impor Excel/JSON), Absensi Siswa/Guru, dan Perangkat Pembelajaran.
  - `TS-06` Wali Kelas: Presensi Harian Kelas (modal & impor Excel/JSON), Rekap Nilai, Parenting, Kebersihan Kelas, dan Refleksi.
  - `TS-07`, `TS-08`, `TS-09` Modul BK, Pramuka, dan Vokasi (PKL & UKK).
  - `TS-10` Kepala Sekolah (Evaluasi Kinerja Guru — impor Excel & modal CRUD + seluruh menu monitoring) & Waka Sekolah (Kurikulum & Supervisi Guru 2 tab dengan modal CRUD + menu monitoring).
- **Hasil Terbaru**:
  - Eksekusi penuh `npm --prefix .test-ui test`: `TS-01`, `TS-02`, dan `TS-04` s.d. `TS-10` **lulus 28/28**.
  - Eksekusi ulang `npm --prefix .test-ui test -- tests/03-tu-master.spec.ts` setelah penyesuaian locator `TC-03.1`: **lulus 5/5** (`44.0s`).

### 6.3 Performance Testing (Pengujian Performa dengan Grafana k6)
Pengujian performa disiapkan di folder `.test-performance/` menggunakan **Grafana k6** mengacu pada sheet `TC_Performance` di [testing-plans.xlsx](testing-plans.xlsx) (`QA-TC-001`) serta standar dokumentasi resmi k6 (*Test Types*, *Thresholds*, *Scenarios*) dan *Google SRE Four Golden Signals*:

- **Skenario Resmi (`TC-PERF-01` s.d. `TC-PERF-06` pada `.test-performance/uji-beban.js`)**:
  1. `TC-PERF-01` (`SKENARIO=login`): 20 VU selama 1 menit — target `p(95) < 1000 ms; gagal < 1%`.
  2. `TC-PERF-02` (`SKENARIO=nilai`): 30 VU selama 2 menit — target `p(95) < 2000 ms; gagal < 1%`.
  3. `TC-PERF-03` (`SKENARIO=simpan`): 10 VU selama 1 menit — target `p(95) < 3000 ms; gagal < 1%`.
  4. `TC-PERF-04` (`SKENARIO=bk`): 10 VU selama 1 menit — target `p(95) < 2000 ms; gagal < 1%`.
  5. `TC-PERF-05` (`SKENARIO=pkl`): 10 VU selama 1 menit — target `p(95) < 2000 ms; gagal < 1%`.
  6. `TC-PERF-06` (`SKENARIO=lonjakan`): lonjakan 60 VU naik-turun — target tidak ada error `500` dan sistem pulih.
- **Skenario Tambahan**: `smoke.js`, `load.js`, `stress.js`, dan `spike.js` pada `.test-performance/`.
- **Status**: Seluruh skrip dan helper autentikasi CSRF Laravel (`.test-performance/lib/auth.js`) telah selesai dibuat; **eksekusi belum dijalankan di mesin lokal** karena binary `k6` belum terpasang (`winget install k6 --source winget`).

### 6.4 CI/CD Automation (`.github/workflows/`)
- `uji-backend.yml`: Menjalankan PostgreSQL 16 service, sinkronisasi `.delcom-models`, PHPStan, Pint, dan PHPUnit (`--min=100`).
- `uji-frontend.yml`: Menjalankan `tsc --noEmit`, `vitest run --coverage`, dan `vite build`.
- `playwright.yml`: Menjalankan PostgreSQL 16 service, sinkronisasi & seeding, build aset, `php artisan serve --port=7101`, dan suite Playwright `.test-ui/`.

---

## 7. Mengenal `.delcom-models` & Urutan Menjalankan Proyek di Laptop Baru

### 7.1 Apa itu `.delcom-models`?
Proyek ini **tidak memakai folder `database/migrations/` bawaan Laravel** untuk mendefinisikan struktur tabel aplikasi. Sebagai gantinya, seluruh definisi skema database berada di folder `.delcom-models/` (paket Node.js berbasis **Sequelize** + driver PostgreSQL `pg`):

- **Fungsi Utama**:
  1. **Sinkronisasi Skema (`npm run db:sync`)**: Membaca seluruh model di `.delcom-models/models/` (65 tabel dengan Primary Key & Foreign Key bertipe **UUID** serta 5 *database views* seperti `v_nilai_akhir`, `v_nilai_pkl`, `v_nilai_ukk`, `v_evaluasi_guru`, `v_status_perangkat`) lalu menyinkronkannya ke database PostgreSQL.
  2. **Seeding Data Referensi (`npm run db:seed`)**: Mengisi data awal master dan referensi (seperti `roles`, tahun ajaran, kelas, mata pelajaran, guru, siswa, pengampu, dan jadwal) secara idempoten tanpa duplikasi.
  3. **Pemisahan Seeder Akun Demo**: Akun login demo tidak di-seed dari `.delcom-models`, melainkan dari `DemoUserSeeder` milik Laravel (`php artisan db:seed --class=DemoUserSeeder`) agar hashing password (`Hash::make`) konsisten dengan sistem autentikasi Laravel.

---

### 7.2 Urutan Menjalankan Proyek di Laptop Baru (Dari Nol)

#### Prasyarat Perangkat Lunak
Pastikan perangkat berikut sudah terpasang di laptop baru:
- **PHP `>= 8.3`** (dengan ekstensi: `pdo_pgsql`, `pgsql`, `mbstring`, `intl`, `zip`, `gd`, `bcmath`, `fileinfo`)
- **Composer 2**
- **Node.js `>= 20`** (disarankan v22) & **npm**
- **PostgreSQL 16** (aktif di `127.0.0.1:5432`)
- *(Opsional untuk pengujian)* **Microsoft Edge / Chromium** (Playwright) dan **k6** (`winget install k6 --source winget`)

#### Langkah 1 — Clone Repository & Siapkan Database PostgreSQL
```bash
git clone <url-repository>
cd Sistem-Informasi-SMKN-1-Sigumpar
```
Buat dua database kosong di PostgreSQL (melalui pgAdmin atau `psql`):
- `pkm_smkn1sigumpar` (database utama aplikasi)
- `pkm_smkn1sigumpar_test` *(opsional, khusus untuk menjalankan PHPUnit)*

#### Langkah 2 — Konfigurasi `.env` & `.delcom-models/.env`
Salin `.env.example` menjadi `.env` di root proyek, lalu sesuaikan port dan koneksi PostgreSQL:
```env
APP_PORT=7101
APP_URL="http://localhost:7101"

DB_CONNECTION=pgsql
DB_HOST=127.0.0.1
DB_PORT=5432
DB_DATABASE=pkm_smkn1sigumpar
DB_USERNAME=postgres
DB_PASSWORD=postgres
```
*(Pastikan pula `.delcom-models/.env` mengarah ke `DB_NAME=pkm_smkn1sigumpar`, `DB_USER=postgres`, `DB_PASSWORD=postgres`, `DB_HOST=127.0.0.1`, `DB_PORT=5432`.)*

#### Langkah 3 — Instal Dependensi PHP, Frontend, & `.delcom-models`
```bash
composer install
npm install
npm --prefix .delcom-models install
php artisan key:generate
php artisan storage:link
```

#### Langkah 4 — Sinkronkan Skema Database & Jalankan Seeder
Jalankan berurutan dari root proyek:
```bash
# 1. Buat seluruh tabel & view PostgreSQL dari .delcom-models
npm --prefix .delcom-models run db:sync

# 2. Isi data master & referensi awal
npm --prefix .delcom-models run db:seed

# 3. Isi 8 akun demo + akun admin (semua peran) beserta password hash Laravel
php artisan db:seed
```

#### Langkah 5 — Bangun Frontend & Jalankan Server Aplikasi
```bash
npm run build
php artisan serve
```
*(Perintah `php artisan serve` otomatis membaca `APP_PORT=7101` dari `.env`, atau gunakan `npm run dev` di terminal terpisah jika ingin hot-reload Vite selama pengembangan.)*

Buka browser dan akses **`http://localhost:7101`**.

#### Daftar Akun Demo (Password Default: `Sigumpar#2026`)
| Username | Peran |
|----------|-------|
| `tu.demo` | Tata Usaha |
| `kepsek.demo` | Kepala Sekolah |
| `waka.demo` | Wakil Kepala Sekolah |
| `guru.demo` | Guru Mata Pelajaran |
| `walikelas.demo` | Wali Kelas |
| `bk.demo` | Bimbingan Konseling |
| `pramuka.demo` | Pembina Pramuka |
| `vokasi.demo` | Koordinator Vokasi |
| `admin` | **Semua peran** (K-30). Dibuat oleh `AdminSeeder`; password dari `ADMIN_PASSWORD`, atau `Sigumpar#2026` di local bila kosong |

> **Multi-peran (K-30).** Peran utama disimpan di `users.role_id`; peran tambahan di tabel `user_roles`
> (`.delcom-models/models/auth/UserRoleModel.js`). `User::peran()` menggabungkan keduanya, sehingga
> middleware `role:`, menu sidebar, dan API otomatis mengenali semua peran akun. Tata Usaha memilih
> beberapa peran sekaligus saat membuat akun guru, dan bisa mengubahnya dengan mengklik nama akun
> di halaman Guru. Setelah menarik perubahan ini, jalankan ulang `npm --prefix .delcom-models run db:sync`
> (hanya membuat tabel baru, tidak mengubah tabel lama) lalu `php artisan db:seed`.

---

### 7.3 Cara Menjalankan Seluruh Pengujian di Laptop Baru

1. **White Box — Backend (Pint, PHPStan, & PHPUnit 100%)**:
   *(Pastikan database `pkm_smkn1sigumpar_test` sudah di-sync terlebih dahulu via `$env:DB_NAME="pkm_smkn1sigumpar_test"; npm --prefix .delcom-models run db:sync`)*
   ```bash
   php vendor/bin/pint --test
   php vendor/bin/phpstan analyse
   php artisan test tests/Unit tests/Feature/Http --coverage --min=100
   ```
2. **White Box — Frontend (TypeScript, Vitest 100%, & Vite Build)**:
   ```bash
   npm run typecheck
   npm run test:coverage
   npm run build
   ```
3. **Black Box — Playwright UI E2E (`.test-ui/`)**:
   *(Pastikan `php artisan serve` sedang berjalan pada `http://localhost:7101`)*
   ```bash
   npm --prefix .test-ui install
   npm --prefix .test-ui test
   ```
4. **Performance — Grafana k6 (`.test-performance/`)**:
   *(Pastikan `k6` sudah terpasang dan `php artisan serve` berjalan pada `http://localhost:7101`)*
   ```bash
   # Skenario resmi QA-TC-001 (TC-PERF-01 s.d. TC-PERF-06)
   k6 run -e SKENARIO=login .test-performance/uji-beban.js
   k6 run -e SKENARIO=nilai .test-performance/uji-beban.js
   k6 run -e SKENARIO=simpan .test-performance/uji-beban.js
   k6 run -e SKENARIO=bk .test-performance/uji-beban.js
   k6 run -e SKENARIO=pkl .test-performance/uji-beban.js
   k6 run -e SKENARIO=lonjakan .test-performance/uji-beban.js
   ```
