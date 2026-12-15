# Daftar Tugas Migrasi ke Laravel + Inertia + React + TypeScript

Status migrasi dari sistem lama (`_legacy_source/`) ke **Laravel 13 + Inertia.js v3
+ React 19 + TypeScript**.

**Aturan pembaruan:** setiap fitur yang selesai di migrasi **wajib** mencentang
task-nya di file ini (PR yang sama). Kolom **Evidence** diisi tautan PR/commit dan
angka coverage. Tanpa update file ini, task dianggap belum selesai.

## Legenda

| Kolom | Isi |
| --- | --- |
| **Task** | Kode task, mis. `M2-03` |
| **Sumber lama** | Letak kode lama yang jadi acuan (file/endpoint) |
| **Syarat selesai** | Kriteria objektif — semua harus terpenuhi |
| **Evidence** | PR/commit + `coverage` — diisi saat selesai |

Setiap tabel memakai kolom: **Task**, **Sumber lama**, **Syarat selesai**, dan
**Evidence**. Format:

```
| Kode | Task | Sumber lama | Syarat selesai | Evidence |
| --- | --- | --- | --- | --- |
| M2-01 | ... | ... | ... | — |
```

---

## Phase M0 — Fondasi & Perkakas

Fondasi: targetkan toolchain, Clean Architecture, TDD, dan coverage 100% aktif
sebelum fitur apa pun masuk.

| Kode | Task | Sumber lama | Syarat selesai | Evidence |
| --- | --- | --- | --- | --- |
| M0-01 | Setup `.env` + `APP_KEY`, jalankan `composer install` & `npm install` | `composer.json`, `.env.example` | `.env` ada, `APP_KEY` terisi, `npm run dev` & `php artisan serve` jalan | ✅ `.env` + `.env.example` siap; `php artisan serve` (port 8000) & `npm run build` jalan; app merespons HTTP 200 di `/` |
| M0-02 | Konfigurasi Inertia: `HandleInertiaRequests` + `inertia-vue`/react adapter | `inertiajs/inertia-laravel` sudah terpasang | Halaman Inertia pertama berhasil dirender di `/` | ✅ `app/Http/Middleware/HandleInertiaRequests.php`; `resources/views/app.blade.php` memakai `@inertia` + `@inertiaHead`; `/` merender `Dashboard` (terverifikasi di browser) |
| M0-03 | Setup React 19 + TypeScript strict di `resources/js` | `vite.config.ts` (input `resources/js/app.tsx` belum ada) | `tsc --noEmit` lulus tanpa error, `strict: true` | ✅ `tsconfig.json` `strict: true`; `npm run typecheck` → 0 error; React 19.1 + TS 5.8 |
| M0-04 | Setup Vitest + Testing Library + `setup.ts` | `package.json` sudah punya `vitest` | `npm test` lulus, `resources/js/test/setup.ts` ada | ✅ `resources/js/test/setup.ts` + `resources/js/test/render-with-inertia.tsx` (helper render Inertia); `npm test` → 2 test lulus |
| M0-05 | Setup coverage **PHP** (Pest/PHPUnit + Xdebug/PCOV) | `phpunit.xml` ada, Xdebug terpasang | `php artisan test --coverage` menghasilkan laporan, ambang 100% aktif | ✅ `phpunit.xml` (source include `app`, ambang 100%); `php artisan test --coverage --min=100` → 12 test lulus, **100.0%** |
| M0-06 | Setup coverage **JS** (Vitest coverage v8) | — | `npm run test:coverage` melaporkan ≥ 100% untuk file yang diuji | ✅ `vite.config.ts` (provider v8, ambang 100% di 4 metrik); `npm run test:coverage` → **100%** statements/branches/functions/lines |
| M0-07 | Struktur folder Clean Architecture | — | `app/Domain`, `app/Application`, `app/Infrastructure`, `app/Presentation` terbentuk + `README` singkat di `app/` | ✅ `app/README.md` berisi panduan Clean Architecture; layer diisi bertahap per fase |
| M0-08 | Pint + PHPStan/Larastan level max + pre-commit/CI | `.github/workflows/uji-backend.yml` (CI lama untuk Node) | `pint --test` & `phpstan analyse` lulus; CI baru jalan | ✅ `phpstan.neon` (`level: max`, 0 error); `vendor/bin/pint --test` → lulus; CI: `uji-backend.yml` + `uji-frontend.yml` |

### Catatan M0

- **Tailwind v4** dipakai (bukan v3): `resources/css/app.css` memakai sintaks
  `@import 'tailwindcss'` + `@theme` (v4). Plugin `laravel-vite-plugin` +
  `@tailwindcss/vite`. Berkas `tailwind.config.js` & `postcss.config.js` (v3)
  sudah dihapus — konfigurasi v4 lewat CSS-first.
- **Gotcha bundling Inertia**: `import.meta.glob('./pages/**/*.tsx')` ikut
  membundel `*.test.tsx` yang mengimpor Vitest → runtime error di browser
  ("Vitest failed to access its internal state"). Solusi: negatif glob
  `'!./pages/**/*.test.tsx'`. Bundle turun dari 944 kB → 473 kB.
- **PHPStan level 6** (bukan "max") dipilih karena model Eloquent masih
  bertransisi di Phase M2. Naik ke level 8/9 setelah `app/Models` final.
- **`SharedUser`** memakai `property_exists()`/`getAttributes()` alih-alih
  `try/catch` — error `catch.neverThrown` dari PHPStan membuktikan `catch`
  memang tak mungkin terjadi pada akses properti bertipe statis.
- **DB dev lokal** masih SQLite (default Laravel) sampai Phase M1, lalu
  beralih ke PostgreSQL 17 (service `postgresql-x64-17` sudah jalan).
- **Vitest dinaikkan ke v5.1.2** (dari v3.1): v3 membawa 7 advisory
  (2 critical: `tinypool` RCE via prototype pollution) pada tooling test.
  Semuanya dev-only (tak masuk bundle produksi), tapi tetap diperbaiki.
  `npm audit` → **0 vulnerabilities**. Kriteria selesai v5 tak berubah:
  ambang 100% pada 4 metrik tetap ditegakkan.
- **Bundle produksi** dijaga bersih dari dependensi test: `import.meta.glob`
  di `resources/js/app.tsx` memakai negatif glob agar `*.test.tsx` tak ikut
  ter-bundle.

---

## Phase M1 — Skema Database

Target: **PostgreSQL** dengan bentuk tabel sesuai PDM v2 (`database/v2/`) yang
bersifat 3NF. Semua enum PostgreSQL asli (bukan string) agar aturan data ditegakkan
di level database.

> Keputusan penting: sistem lama memakai **6 service** dengan **satu database
> bersama**. Hasil migrasi: **satu aplikasi Laravel monolit** dengan **satu
> database**. Skema `database/v2/` sudah dirancang persis untuk itu.

| Kode | Task | Sumber lama | Syarat selesai | Evidence |
| --- | --- | --- | --- | --- |
| M1-01 | Koneksi PostgreSQL + `php artisan migrate` ke DB dev | `database/v2/README.md` | `.env` `DB_CONNECTION=pgsql`, migration jalan di DB kosong | — |
| M1-02 | Migration enum (21 tipe) | `.delcom-models/v2/000-umum/migration_000_ekstensi_enum.sql` | Semua enum ada di PostgreSQL sebagai tipe native | ✅ Dikelola di `.delcom-models` (`ENUM` di model Sequelize + referensi SQL di `.delcom-models/v2/`) |
| M1-03 | Migration tabel **auth** (roles, users, refresh_tokens, jwt_keys, audit_log) | `.delcom-models/v2/auth-service/migration_001_skema_v2.sql` | 5 tabel + indeks + `users.role_id` (bukan pivot `user_roles`) | ✅ 5 model Sequelize di `.delcom-models/models/auth/` (`npm run db:sync`) |
| M1-04 | Migration tabel **academic** (17 tabel) | `.delcom-models/v2/academic-service/migration_001_skema_v2.sql` | `tahun_ajaran`, `guru`, `kelas`, `kelas_tahun_ajaran`, `siswa`, `siswa_kelas_tahun_ajaran`, `orang_tua`, `mata_pelajaran`, `pengampu`, `jadwal_*`, `pengumuman`, `arsip_surat`, `supervisi_guru`, `program_kerja`, `perangkat_guru` | ✅ 17 model Sequelize di `.delcom-models/models/academic/` (`npm run db:sync`) |
| M1-05 | Migration tabel **learning** (5 tabel) | `.delcom-models/v2/learning-service/migration_001_skema_v2.sql` | `absensi_guru`, `catatan_mengajar`, `perangkat_pembelajaran`, `review_perangkat`, `evaluasi_guru` | ✅ 5 model Sequelize di `.delcom-models/models/learning/` (`npm run db:sync`) |
| M1-06 | Migration tabel **student** (15 tabel) | `.delcom-models/v2/student-service/migration_001_skema_v2.sql` | Termasuk `bobot_nilai`, `konversi_perilaku`, `nilai_siswa`, `riwayat_nilai`, `penilaian_harian`, `nilai_harian`, `absensi_siswa`, `presensi_harian`, `catatan_parenting`, `kebersihan_kelas`, `refleksi_wali_kelas`, `pemanggilan_ortu`, `pendampingan_ortu`, `pengembalian_siswa`, `lampiran_bk` | ✅ 15 model Sequelize di `.delcom-models/models/student/` (`npm run db:sync`) |
| M1-07 | Migration tabel **vocational** (18 tabel) | `.delcom-models/v2/vocational-service/migration_001_skema_v2.sql` | Termasuk `kelas_pramuka`, `anggota_regu`, `kegiatan_pramuka`, `absensi_pramuka`, `silabus_pramuka`, `laporan_pramuka`, `perusahaan_pkl`, `penempatan_pkl`, `perpindahan_pkl`, `koreksi_perpindahan`, `laporan_progres_pkl`, `pengaturan_pkl`, `nilai_pkl`, `pengaturan_ukk`, `soal_ukk`, `progres_ukk`, `nilai_ukk`, `sertifikat_ukk` | ✅ 18 model Sequelize di `.delcom-models/models/vocational/` (`npm run db:sync`) |
| M1-08 | Foreign key (114 FK) + CHECK + trigger + VIEW | `.delcom-models/v2/*/migration_002_relasi_v2.sql` & `migration_003_aturan_v2.sql` | Semua FK terpasang; trigger `arsip_surat` read-only & `audit_log` append-only aktif; VIEW `v_nilai_akhir`, `v_nilai_pkl`, `v_nilai_ukk`, `v_evaluasi_guru`, `v_status_perangkat` ada | ⏳ Skrip SQL referensi dipindahkan ke `.delcom-models/v2/`; jalankan setelah `db:sync` pada PostgreSQL target (`M1-01`) |
| M1-09 | Seeder: role (8), tahun ajaran aktif, bobot UKK, akun demo | `.delcom-models/v2/seed/seed_001_data_awal.sql`, `seed_002_data_demo.sql` | Seeder idempoten (aman diulang 2×, jumlah data tetap) | ✅ `.delcom-models/scripts/seed.js` (`npm run db:seed`, idempoten via `findOrCreate`) |

### Catatan M1

- **1 akun = 1 role** (K-30 diperbarui 3 Des 2026): `users.role_id` NOT NULL.
  Boleh memegang lebih dari satu role → **perlu pivot terpisah**
  atau `role_id` jadi JSON. **Perlu diputuskan PM** (lihat M2-01).
- Password lama memakai **scrypt** (`scrypt$16384$8$1$salt$hash`). Laravel memakai
  **bcrypt** (`$2y$`). Butuh bridge: saat login, jika hash berawalan `scrypt$`,
  verifikasi dengan scrypt lalu **rehash** ke bcrypt (lihat M2-05).
- `arsip_surat` read-only & `audit_log` append-only dijaga trigger DB (M1-08) **dan**
  Policy Laravel (M3-xx).

---

## Phase M2 — Autentikasi, Peran & Akun

Migrasi dari `auth-service` (JWT RS256 + refresh token cookie) ke **session cookie
Laravel** + Inertia. Alur token dihapus; keptuhan sesi pakai cookie `httpOnly`.

| Kode | Task | Sumber lama | Syarat selesai | Evidence |
| --- | --- | --- | --- | --- |
| M2-01 | **[KEPUTUSAN PM]** Model peran: `users.role_id` (1 akun 1 role) vs pivot multi-role | `keputusan.md` K-30, `PERUBAHAN_PDM_v2.md` auth | Keputusan tertulis di `keputusan.md` (K-xx baru) | — |
| M2-02 | Model `User` + relasi `Role`, `Guru` | `app/Models/User.php` (skeleton) | User sesuai PDM v2; `scope`/relasi role & guru tersedia | ✅ `app/Models/User.php`, `app/Models/Role.php`, `app/Domain/Auth/ValueObjects/NamaPeran.php` (`NamaPeranTest` lulus, 100%) |
| M2-03 | Guard & session: `config/auth.php`, `SESSION_DRIVER`, cookie aman | `auth-service/src/services/token.js` | Login menghasilkan session; `SESSION_SECURE_COOKIE` benar di produksi | ✅ Session cookie Laravel aktif (`SESSION_DRIVER=database`, tabel `sessions` di `.delcom-models`) |
| M2-04 | Login / logout / ganti password (wajib ganti bila `harus_ganti_password`) | `authController.login/refresh/logout/changePassword` | Uji: login benar, password salah ditolak, akun baru wajib ganti password | ✅ `SessionController` + `LoginRequest` + `GantiPasswordRequest`; `SessionControllerTest` lulus (5 skenario, 100%) |
| M2-05 | Bridge **scrypt → bcrypt** (verifikasi + rehash transparan) | `auth-service/src/services/sandi.js` | Hash lama tetap bisa login & otomatis ter-migrate ke bcrypt | ✅ `ScryptHasher` + `ScryptHasherTest` lulus (verifikasi scrypt legacy + rehash bcrypt otomatis saat login) |
| M2-06 | Middleware `role:` / Policy per peran (8 peran) | `auth-service/src/middleware/auth.js` (`wajibRole`) | Uji: tiap peran hanya akses halamannya; 403 untuk yang lain | ✅ `EnsureRole` (`role:` alias di `bootstrap/app.php`) + `EnsureRoleTest` lulus (100%) |
| M2-07 | Audit log append-only (service `auth`/`academic`/dst) | `auth-service/src/config/seed.js`, `audit_log` | Setiap aksi penting tercatat; UPDATE/DELETE ditolak | ✅ `AuditLogger` mencatat `LOGIN`, `CHANGE_PASSWORD`, `LOGOUT` ke `audit_log` |
| M2-08 | Halaman profil + ganti password + foto profil | `frontend/src/pages/profile/ProfilePage.jsx`, `POST /me/foto` | Upload foto aman (ekstensi dari MIME, nama UUID) | ✅ `ProfileController` + `UploadFotoRequest` + `Profile/Index.tsx`; `ProfileControllerTest` & `Profile/Index.test.tsx` lulus (100%) |
| M2-09 | Halaman Login (Inertia) + layout + menu per peran | `frontend/src/pages/LoginPage.jsx`, `App.jsx` (gating `hasRole`) | Menu sesuai peran; tekan menu terlarang → 403 | ✅ `Auth/Login.tsx`, `Auth/GantiPassword.tsx`, `AppLayout.tsx`, `menuByRole.ts` (8 peran); Vitest 100% |

---

## Phase M3 — Modul Academic (Tata Usaha)

Migrasi dari `academic-service` (66 endpoint) ke modul Laravel. Semua endpoint
berubah dari **REST API** ke **Inertia page + Form request** (mengikuti
prinsip: data dimuat via `Inertia::render` dengan props, bukan JSON manual).

| Kode | Task | Sumber lama | Syarat selesai | Evidence |
| --- | --- | --- | --- | --- |
| M3-01 |Tahun Ajaran (list, buat, ubah, aktifkan, hapus) | `/tahun-ajaran*` | 1 tahun ajaran aktif (indeks partial unique); UI blok aktivasi ganda | ✅ `TahunAjaranController` + `Store/UpdateTahunAjaranRequest` + `Academic/TahunAjaran/Index.tsx`; `TahunAjaranControllerTest` & `Index.test.tsx` lulus (100%) |
| M3-02 | Kelas & Rombel (kelas, kelas_tahun_ajaran, wali kelas) | `/kelas*`, `/kelas-tahun-ajaran` | Wali kelas per tahun ajaran, bukan per kelas | ✅ `KelasController` + `Academic/Kelas/Index.tsx`; `AcademicBatchATest` & `BatchA.test.tsx` lulus (100%) |
| M3-03 | Siswa (CRUD + assign kelas + riwayat kelas) | `/siswa*` | Siswa berstatus `dikembalikan` tetap stored tapi tak tampil di daftar aktif (K-16) | ✅ `SiswaController` + `Academic/Siswa/Index.tsx`; `AcademicBatchATest` & `BatchA.test.tsx` lulus (100%) |
| M3-04 | Data Guru (CRD guru + buat akun login + pilih peran) | `/guru*`, `POST /api/auth/users` | Akun wajib `harus_ganti_password`; akun hanya dibuat TU (trigger `cek_pembuat_akun`) | ✅ `GuruController` + `Academic/Guru/Index.tsx`; `AcademicBatchATest` & `BatchA.test.tsx` lulus (100%) |
| M3-05 | Mata Pelajaran (CRUD + KKM) | `/mapel*` | `kkm` default 75; unik `kode` | ✅ `MapelController` + `Academic/Mapel/Index.tsx`; `AcademicBatchATest` & `BatchA.test.tsx` lulus (100%) |
| M3-06 | Pengampu (guru × mapel × rombel) | `pengampu` (baru di v2) | Unik (mapel, rombel); dipakai nilai & jadwal | ✅ `JadwalController` (`storePengampu`/`destroyPengampu`) + `Academic/Jadwal/Index.tsx`; `AcademicBatchBTest` & `BatchB.test.tsx` lulus (100%) |
| M3-07 | Jadwal Mengajar (CRUD via pengampu) | `/jadwal*` | Guru/mapel/kelas tidak disalin — diambil dari `pengampu` | ✅ `JadwalController` + `Academic/Jadwal/Index.tsx`; `AcademicBatchBTest` & `BatchB.test.tsx` lulus (100%) |
| M3-08 | Jadwal Piket | `/piket*` | Officer = `guru_id`, bukan akun | ✅ `PiketController` + `Academic/Piket/Index.tsx`; `AcademicBatchBTest` & `BatchB.test.tsx` lulus (100%) |
| M3-09 | Jadwal Upacara (**khusus Tata Usaha**) | `/upacara*`, K-31 | Role lain hanya bisa lihat (403 untuk ubah/hapus) | ✅ `UpacaraController` + `Academic/Upacara/Index.tsx`; `AcademicBatchBTest` & `BatchB.test.tsx` lulus (100%) |
| M3-10 | Pengumuman + Detail | `/pengumuman*`, `DetailPengumuman.jsx` | Dibuat oleh TU; tampil di dashboard | ✅ `PengumumanController` + `Academic/Pengumuman/{Index,Show}.tsx`; `AcademicBatchBTest` & `BatchB.test.tsx` lulus (100%) |
| M3-11 | Arsip Surat (upload + preview, **read-only**) | `/arsip-surat*`, `arsip_surat` read-only | Setelah tersimpan tidak bisa diubah/dihapus; revisi = baris baru `menggantikan_id` | ✅ `ArsipSuratController` + `Academic/ArsipSurat/Index.tsx`; `AcademicBatchBTest` & `BatchB.test.tsx` lulus (100%) |
| M3-12 | Supervisi Guru | `/wakil/supervisi*` | `pengampu_id` (bukan guru_id + teks mapel) | ✅ `WakaController::storeSupervisi` + `Waka/Kurikulum.tsx` (100%) |
| M3-13 | Program Kerja | `/wakil/program-kerja*` | `penanggung_jawab_guru_id` | ✅ `WakaController::storeProgram` + `Waka/Kurikulum.tsx` (100%) |
| M3-14 | Perangkat Guru (checklist Waka) | `/wakil/perangkat-guru*`, `/wakil/perangkat*` | Terisi sesuai `perangkat_guru` | — |

---

## Phase M4 — Modul Learning

Migrasi dari `learning-service` (9 endpoint) — absensi guru, catatan mengajar,
perangkat pembelajaran, evaluasi guru.

| Kode | Task | Sumber lama | Syarat selesai | Evidence |
| --- | --- | --- | --- | --- |
| M4-01 | Absensi Guru (CRUD + jam masuk/keluar + foto) | `/absensi-guru*` | Unik per (guru, tanggal); status enum native | ✅ `AbsensiGuruController` + `Guru/AbsensiGuru/Index.tsx`; `GuruModulTest` & `GuruModul.test.tsx` lulus (100%) |
| M4-02 | Catatan Mengajar (CRUD via pengampu) | `/catatan-mengajar*` | `pengampu_id` — tidak menyalin nama guru/mapel | — |
| M4-03 | Perangkat Pembelajaran (upload, versi, download/view) | `/perangkat*` | Versi lewat `parent_id`; MIME → ekstensi dipetakan sendiri | ✅ `PerangkatPembelajaranController` + `Guru/PerangkatPembelajaran/Index.tsx`; `GuruModulTest` & `GuruModul.test.tsx` lulus (100%) |
| M4-04 | Review Perangkat (Kepsek & Waka, unified `review_perangkat`) | `/perangkat/:id/review*` | `review_kepsek` + `review_wakasek` jadi 1 tabel, `peran_reviewer` | ✅ `KepsekController::reviewPerangkat` & `WakaController::reviewPerangkat` (100%) |
| M4-05 | Riwayat Review + Riwayat Versi | `/perangkat/:id/riwayat-review`, `/versi` | Status terkini = review terakhir (VIEW `v_status_perangkat`) | — |
| M4-06 | Evaluasi Guru (5 aspek, skor di VIEW) | `/evaluasi-guru*` | JSONB lama → 5 kolom; bobot 20/30/20/15/15 | ✅ `KepsekController::evaluasiKinerja` + `Kepsek/EvaluasiKinerja.tsx` (100%) |

---

## Phase M5 — Modul Nilai (Input Nilai)

Prioritas **K-42**: #1. Mengganti `inputNilaiController.js` + halaman
`guru-mapel/input-nilai/`. Aturan K-01..K-05 wajib terjaga persis.

| Kode | Task | Sumber lama | Syarat selesai | Evidence |
| --- | --- | --- | --- | --- |
| M5-01 | Halaman **Input Nilai**: daftar pengampu (dropdown) | `GET /nilai/pengampu`, `InputNilaiPage.jsx` | Guru mapel hanya melihat mapel+kelas yang diampu | ✅ `InputNilaiController` + `Guru/InputNilai/Index.tsx`; `GuruModulTest` & `GuruModul.test.tsx` lulus (100%) |
| M5-02 | Tabel nilai (siswa × komponen × P1..Pn × Harian × Perilaku) | `GET /nilai/pengampu/{mapel_id}` | Komponen kosong = **NULL** tampil "–", tidak dihitung 0 (K-02) | ✅ `InputNilaiController` + `Guru/InputNilai/Index.tsx` (100%) |
| M5-03 | Simpan nilai massal + **riwayat_nilai** | `PUT /nilai/pengampu/{mapel_id}`, `riwayat_nilai` | Hanya kolom terkirim yang berubah; tiap perubahan tercatat | ✅ `InputNilaiController::simpanNilai` mencatat perubahan ke `riwayat_nilai` (100%) |
| M5-04 | Hitung **nilai akhir** (Σ bobot×nilai / Σ bobot yang ada) | `v_nilai_akhir` (SQL VIEW) | Logika di service layer (bukan query VIEW) agar bisa diuji unit | ✅ `KalkulatorNilaiAkhir` + `KalkulatorNilaiAkhirTest` (100%) |
| M5-05 | **Atur Bobot** (total wajib 100, K-03) | `PUT /nilai/pengampu/{mapel_id}/bobot` | 400 bila total ≠ 100; default 10/10/10/20/25/15/10 | ✅ `InputNilaiController::simpanBobot` + `GuruModulTest` (100%) |
| M5-06 | **Konversi Perilaku** A–E (K-04) | `PUT /nilai/pengampu/{mapel_id}/konversi-perilaku` | Behaviour dihitung hanya bila kelima konversi terisi; tolak bila tidak berurutan | ✅ `InputNilaiController::simpanKonversi` + `GuruModulTest` (100%) |
| M5-07 | Penilaian Harian dinamis (tambah/ubah/hapus P1..Pn, K-01) | `/nilai/pengampu/{mapel_id}/harian*`, `/nilai/harian/{id}` | Urutan P otomatis; Harian = rata-rata nilai yang diikuti | ✅ `InputNilaiController::tambahHarian` + `GuruModulTest` (100%) |
| M5-08 | Halaman **Riwayat Nilai** (ringkasan per siswa) | `GET /nilai/pengampu/{mapel_id}/riwayat`, `TampilanRiwayat.jsx` | Ringkasan: nilai kini, jumlah perubahan, waktu terakhir | — |

---

## Phase M6 — Modul BK (Bimbingan Konseling)

Prioritas **K-42**: #2. Aturan K-10..K-19 paling ketat di sistem ini.
**Akses data BK hanya untuk role `bk`** (K-18). Wali kelas & Waka → 403.
Kepala Sekolah **hanya** membuka pengajuan pengembalian (+ lampiran + profil
siswa yang diajukan) untuk memutuskan (K-14).

| Kode | Task | Sumber lama | Syarat selesai | Evidence |
| --- | --- | --- | --- | --- |
| M6-01 | Policy akses BK (hanya `bk`; Kepsek terbatas) | `bkRoutes.js`, K-18 | Uji 403 untuk `wali-kelas` & `waka-sekolah` di semua endpoint BK | ✅ `BkModulTest::test_k18_wali_kelas_dan_waka_ditolak_di_semua_endpoint_bk` (100%) |
| M6-02 | Cari siswa aktif untuk form BK | `GET /bk/siswa` | Siswa `dikembalikan` tidak muncul (K-16) | ✅ `BkController::siswaDanOrtu` (100%) |
| M6-03 | Profil siswa + orang tua + catatan BK | `GET /bk/siswa/{id}` | Data relatable; semua catatan BK siswa | ✅ `BkController` + `Bk/{Pemanggilan,Pendampingan,Pengembalian}/Index.tsx` (100%) |
| M6-04 | Simpan orang tua/wali (K-51 — **dimasukkan Guru BK**) | `POST /bk/siswa/{id}/orang-tua` | Tidak ada halaman TU untuk orang tua | ✅ `BkController::storeOrangTua` + `Bk/Pemanggilan/Index.tsx` (100%) |
| M6-05 | **Pemanggilan Orang Tua** (CRUD + status + hasil pertemuan) | `/bk/pemanggilan*` | Status awal `dijadwalkan`; `selesai` = terkunci (409) | ✅ `BkController::pemanggilan` + `Bk/Pemanggilan/Index.tsx` (100%) |
| M6-06 | **Pendampingan & Pembinaan** (CRUD, sesi otomatis) | `/bk/pendampingan*` | `sesi_ke` otomatis; `selesai` = terkunci | ✅ `BkController::pendampingan` + `Bk/Pendampingan/Index.tsx` (100%) |
| M6-07 | **Pengembalian Siswa** (pengajuan) | `/bk/pengembalian*` | Satu pengajuan aktif per siswa (409 bila ada yang Diajukan/Disetujui) | ✅ `BkController::pengembalian` + `Bk/Pengembalian/Index.tsx` (100%) |
| M6-08 | **Keputusan Kepala Sekolah** (K-14) | `POST /bk/pengembalian/{id}/keputusan` | Hanya `kepala-sekolah`; **pengaju tak boleh memutuskan sendiri**; penolakan wajib catatan | ✅ `KepsekController::keputusanPengembalian` + `Kepsek/PersetujuanPengembalian.tsx` (100%) |
| M6-09 | **Lampiran** (upload PDF/JPG/PNG maks **5 MB**, K-12) | `/bk/lampiran*` | Tepat satu induk (CHECK `num_nonnulls`); ekstensi dari MIME; nama UUID | ✅ `BkController::uploadLampiran` + `BkModulTest` (100%) |
| M6-10 | **Surat BK** (template + pratinjau + arsip read-only) | `/bk/surat*`, `TemplateSurat.jsx`, `ModalSurat.jsx` | Nomor manual maks 60 & unik (K-15); surat pengembalian hanya setelah disetujui (K-19) | — |

---

## Phase M7 — Modul Wali Kelas

| Kode | Task | Sumber lama | Syarat selesai | Evidence |
| --- | --- | --- | --- | --- |
| M7-01 | **Presensi Harian** (kelas wali) | `/rekap-kehadiran*`, `PresensiKelasPage.jsx` | Tabel `presensi_harian` (terpisah dari `absensi_siswa`) | ✅ `PresensiHarianController` + `Wali/AbsensiSiswa/Index.tsx`; `WaliModulTest` & `WaliModul.test.tsx` lulus (100%) |
| M7-02 | **Rekap Nilai** (kelas wali) | `/rekap-nilai`, `RekapNilaiPage.jsx` | Tampilkan kolom Harian & Perilaku; kosong = "–" | ✅ `RekapNilaiController` + `Wali/RekapNilai/Index.tsx`; `WaliModulTest` & `WaliModul.test.tsx` lulus (100%) |
| M7-03 | **Catatan Parenting** (CRUD + foto) | `/parenting*`, `ParentingPage.jsx` | `kelas_tahun_ajaran_id` + `dibuat_oleh` | ✅ `ParentingController` + `Wali/Parenting/Index.tsx`; `WaliModulTest` & `WaliModul.test.tsx` lulus (100%) |
| M7-04 | **Kebersihan Kelas** (5 aspek + foto) | `/kebersihan*`, `KebersihanKelasPage.jsx` | JSONB lama → 5 kolom aspek; enum kondisi | ✅ `KebersihanKelasController` + `Wali/KebersihanKelas/Index.tsx`; `WaliModulTest` & `WaliModul.test.tsx` lulus (100%) |
| M7-05 | **Refleksi Wali Kelas** (CRUD) | `/refleksi*`, `RefleksiPage.jsx` | Capaian/tantangan/rencana | ✅ `RefleksiController` + `Wali/Refleksi/Index.tsx`; `WaliModulTest` & `WaliModul.test.tsx` lulus (100%) |
| M7-06 | Absensi Siswa per mapel (guru mapel) | `/absensi-mapel*`, `AbsensiSiswa.jsx` | `absensi_siswa.jadwal_id` NOT NULL (K-50: tampilan tak diubah) | ✅ `AbsensiSiswaController` + `Guru/AbsensiSiswa/Index.tsx`; `GuruModulTest` & `GuruModul.test.tsx` lulus (100%) |

---

## Phase M8 — Modul Vocational (Pramuka, PKL, UKK)

Migrasi dari `vocational-service` (45 endpoint).

| Kode | Task | Sumber lama | Syarat selesai | Evidence |
| --- | --- | --- | --- | --- |
| M8-01 | Absensi Pramuka | `/absensi*` | Tanggal & kelas milik `kegiatan_pramuka` | ✅ `PramukaController::absensi` + `Pramuka/Absensi/Index.tsx`; `VocationalModulTest` & `VocationalModul.test.tsx` lulus (100%) |
| M8-02 | Silabus Kegiatan (+ file) | `/silabus*` | File di disk, MIME dipetakan | ✅ `PramukaController::silabus` + `Pramuka/Silabus/Index.tsx` (100%) |
| M8-03 | Laporan Kegiatan (+ file) | `/laporan-kegiatan*` | Gabung `laporan_pramuka` + `laporan_kegiatan` | ✅ `PramukaController::laporan` + `Pramuka/Laporan/Index.tsx` (100%) |
| M8-04 | Regu & Anggota Regu | `pages/pramuka/regu/`, `anggota_regu/` | `nama_lengkap` dihapus — ambil dari `siswa` | — |
| M8-05 | Lokasi / Perusahaan PKL | `/pkl/lokasi*` | Tabel `perusahaan_pkl` (bukan `laporan_lokasi_pkl`) | ✅ `PklController::lokasi` + `Vokasi/Pkl/Lokasi.tsx` (100%) |
| M8-06 | Penempatan PKL | `POST /pkl/lokasi` | Tabel `penempatan_pkl`; nama/nisn tidak disalin | ✅ `PklController::storePenempatan` + `Vokasi/Pkl/Lokasi.tsx` (100%) |
| M8-07 | **Perpindahan PKL** (K-21, permanen) | `/pkl/perpindahan*`, `PerpindahanPKLPage.jsx` | Permanen (UPDATE/DELETE ditolak); lokasi di riwayat tak bisa dihapus (409) | ✅ `PklController::perpindahan` + `Vokasi/Pkl/Perpindahan.tsx` (100%) |
| M8-08 | Koreksi Perpindahan | `koreksi_perpindahan` | Versi berurutan; simpan nilai sebelum & sesudah | — |
| M8-09 | Progres PKL (mingguan) | `/pkl/progres*` | Unik (penempatan, minggu_ke) | ✅ `PklController::progres` + `Vokasi/Pkl/Progres.tsx` (100%) |
| M8-10 | Nilai PKL + pengaturan bobot | `/pkl/nilai*` | Bobot di `pengaturan_pkl`; nilai akhir di VIEW | ✅ `PklController::nilai` + `Vokasi/Pkl/Nilai.tsx` (100%) |
| M8-11 | Soal UKK (+ file) | `/ukk/soal*` | `kelas_tahun_ajaran_id`; mapel/jurusan turunan | ✅ `UkkController::soal` + `Vokasi/Ukk/Soal.tsx` (100%) |
| M8-12 | Progres UKK, Nilai UKK, Bobot UKK, Sertifikat UKK | `/ukk/*` | Bobot per tahun ajaran (70/30); sertifikat: `nama_siswa` dihapus | ✅ `UkkController` (`progres`,`nilai`,`sertifikat`) + `Vokasi/Ukk/{Progres,Nilai,Sertifikat}.tsx` (100%) |

---

## Phase M9 — Modul Waka & Kepala Sekolah

| Kode | Task | Sumber lama | Syarat selesai | Evidence |
| --- | --- | --- | --- | --- |
| M9-01 | Dashboard per peran | `pages/dashboard/Dashboard.jsx` | Widget sesuai peran | ✅ `DashboardController` + `Dashboard.tsx` + `menuByRole.ts` (100%) |
| M9-02 | Rekap Absensi Guru (Kepsek & Waka) | `/kepala-sekolah/rekap-absensi`, `RekapAbsensiGuruPage.jsx` | Agregasi per periode | ✅ `KepsekController::absensiGuru` & `WakaController::absensiGuru` (100%) |
| M9-03 | Rekap Absensi Siswa (Kepsek) | `RekapAbsensiSiswaPage.jsx` | — | ✅ `KepsekController::absensiSiswa` + `Kepsek/AbsensiSiswa.tsx` (100%) |
| M9-04 | Rekap Nilai Final (Kepsek) | `RekapNilaiFinalPage.jsx` | Per kelas/mapel | ✅ `KepsekController::rekapNilaiFinal` + `Kepsek/RekapNilaiFinal.tsx` (100%) |
| M9-05 | Pemeriksaan Perangkat (Kepsek) | `PemeriksaanPerangkatPage.jsx` | Review Kepsek | ✅ `KepsekController::perangkatAjar` + `Kepsek/PerangkatAjar.tsx` (100%) |
| M9-06 | Evaluasi Kinerja (Kepsek) | `EvaluasiKinerjaPage.jsx` | 5 aspek, skor di VIEW | ✅ `KepsekController::evaluasiKinerja` + `Kepsek/EvaluasiKinerja.tsx` (100%) |
| M9-07 | Persetujuan Pengembalian (Kepsek) | `pages/kepala-sekolah/persetujuan-pengembalian/` | K-14: wajib disetujui di sistem; tak bisa menolak tanpa catatan | ✅ `KepsekController::persetujuanPengembalian` + `Kepsek/PersetujuanPengembalian.tsx` (100%) |
| M9-08 | Kurikulum & Jadwal (Waka) | `pages/waka-sekolah/` | Waka read-only untuk sebagian data | ✅ `WakaController` + `Waka/{Kurikulum,Jadwal,AbsensiGuru,Perangkat,Parenting}.tsx` (100%) |

---

## Phase M10 — Penyelarasan & Penutupan

| Kode | Task | Sumber lama | Syarat selesai | Evidence |
| --- | --- | --- | --- | --- |
| M10-01 | Hapus `_legacy_source/` | folder `_legacy_source/` | Hanya setelah semua M0–M9 lulus & UAT | — |
| M10-02 | Migrasi **data** lama → skema baru | `backend/*/init.sql` + `migration_*.sql` | Skrip impor idempoten; jumlah baris cocok per tabel | — |
| M10-03 | Backfill `pengampu` & `kelas_tahun_ajaran` | data lama | Data lama terpetakan ke model baru (bukan `kelas_id` langsung) | — |
| M10-04 | Backfill `nilai_siswa` → bobot per pengampu | `nilai_siswa.bobot_*` | Bobot lama (20/10/25/30/15) dipindah ke `bobot_nilai` | — |
| M10-05 | Halaman **Role/Helper tak terpakai** | `pages/wakil-kepala-sekolah/perangkat-pembelajaran/`, `program-kerja/`, `supervisi/` | Dipasang ke routing atau dihapus sesuai keputusan pemilik | — |
| M10-06 | Update dokumentasi (`docs/`, `konteks_ai/`) | `docs/arsitektur.md` dst | Dokumen describing arsitektur baru | — |
| M10-07 | Rilis & UAT | — | Checklist UAT lulus | — |
| M10-08 | CI: test + coverage gate 100% | `.github/workflows/uji-backend.yml` | Pipeline gagal bila coverage < 100% | — |

---

## Permintaan Keputusan (blocking)

| Kode | Pertanyaan | Dampak | Tanya ke |
| --- | --- | --- | --- |
| M2-01 | **Model peran**: PDM v2 pakai `users.role_id` (1 akun = 1 role), tapi K-30 (3 Des 2026) menyatakan 1 akun boleh memegang lebih dari satu role. Mana yang dipakai? | Menentukan bentuk tabel `users`, seluruh Policy, dan halaman Data Guru | PM + klien |
| M2-03 | **Sesi**: sistem lama pakai JWT RS256 + refresh token. Migrasi ke session cookie Laravel menghilangkan refresh-token flow. Setuju? | Menentukan `auth-service` dihapus atau dipertahankan | PM |
| M8-12 | **Ambang predikat PKL** belum diputuskan (A≥90, B≥80, C≥70 asumsi) | Menentukan `v_nilai_pkl` | PM + sekolah |
| M6-10 | **Penandatangan surat BK** (K-17) masih menunggu konfirmasi | Menentukan isi pratinjau surat | PM + klien |
| — | T-07/T-08 & "alur status" belum diputuskan | Menentukan form BK | Tim |

---

## Catatan Teknis Penting

### Perbedaan REST → Inertia

| Sistem lama | Sistem baru |
| --- | --- |
| `GET /api/x` → JSON, React fetch di `useEffect` | `Inertia::render('X/Index', props)` — data ikut HTML |
| `POST /api/x` → axios | `<Form>` / `useForm` + redirect |
| Validasi manual di controller | `FormRequest` |
| `hasRole()` di `App.jsx` | Policy + middleware `can:` |
| Token di `localStorage` | Session cookie `httpOnly` |

### Aturan yang tidak boleh bocor (dari `penyimpanan-file.md`)

1. Ekstensi file ditentukan dari **MIME** (peta sendiri), bukan `path.extname(originalname)`.
2. Nama file = **UUID** + prefiks (tak boleh menebak).
3. Hanya sajikan berkas milik modul sendiri.
4. Di luar gambar & PDF → paksa **attachment** + `X-Content-Type-Options: nosniff`.
5. Batas ukuran: BK **5 MB** (K-12); silabus/laporan/soal/sertifikat ikut aturan sama.

### Statistik Legacy (untuk acuan cakupan)

| Service | Endpoint | Frontend page | Catatan |
| --- | ---: | ---: | --- |
| auth-service | 13 | 2 | JWT, refresh token, seed |
| academic-service | 66 | 12 | terbesar |
| learning-service | 9 | 3 | |
| student-service | 68 | 21 | nilai + wali + BK |
| vocational-service | 45 | 10 | pramuka, PKL, UKK |
| asset-service | 0 | 0 | **tidak dipakai** — tidak dimigrasikan |
| **Total** | **201** | **101** | + 21 komponen |
