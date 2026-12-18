# Panduan menjalankan Playwright UI – 93 Test Case

## File yang dipasang

Salin file dalam paket ke struktur berikut:

```text
Sistem-Informasi-SMKN-1-Sigumpar/
└── .test-ui/
    ├── playwright.config.ts
    └── tests/
        ├── 00-preflight-auth.spec.ts
        ├── ui-acceptance-93.spec.ts
        └── helpers/
            └── auth.ts
```

Pindahkan file placeholder lama `BB-UI-001-sampai-093.spec.ts` keluar dari folder `tests` atau ubah ekstensi menjadi `.manual.ts`. Nama file lama mengandung teks `BB-UI-001`; sehingga penggunaan `--grep BB-UI-001` pada file tersebut pernah mencocokkan nama file dan semua 93 tes. File baru sengaja dinamai `ui-acceptance-93.spec.ts` agar filter per ID bekerja sesuai nama tes.

## 1. Pastikan aplikasi berjalan

Dari root proyek, periksa port pada `.env`:

```powershell
Select-String -Path .env -Pattern '^APP_PORT='
```

Pastikan Docker dan database pengujian siap, lalu coba buka `/login`. Jika `APP_PORT=7101`, gunakan:

```powershell
$env:PLAYWRIGHT_BASE_URL = 'http://localhost:7101'
```

Jika port berbeda, ganti `7101` dengan port aplikasi yang benar. `PLAYWRIGHT_BASE_URL` adalah alamat yang dapat dijangkau dari komputer yang menjalankan browser, bukan port internal container.

## 2. Siapkan akun demo

Seeder `DemoUserSeeder` pada repository mendefinisikan akun demo seperti `guru.demo`, `bk.demo`, `kepsek.demo`, `walikelas.demo`, `waka.demo`, `vokasi.demo`, `pramuka.demo`, dan `tu.demo`. Password default seeder adalah `Sigumpar#2026` kecuali sudah diubah pada database lokal.

Atur password jika berbeda:

```powershell
$env:PLAYWRIGHT_DEMO_PASSWORD = 'PASSWORD_AKUN_UJI_ANDA'
```

Jangan masukkan password ke file test atau commit Git.

## 3. Install dependency dan browser

```powershell
cd .test-ui
npm ci
npx playwright install chromium
```

Konfigurasi proyek menggunakan Microsoft Edge secara default sesuai setup awal. Jika Edge tidak tersedia, pilih Chromium bawaan Playwright:

```powershell
$env:PLAYWRIGHT_BROWSER_CHANNEL = 'none'
```

## 4. Jalankan preflight terlebih dahulu

```powershell
npx playwright test tests/00-preflight-auth.spec.ts --headed --workers=1 --reporter=list
```

Preflight harus Passed sebelum melanjutkan. Jika gagal, baca diagnostic `PRECHECK LOGIN` untuk mengetahui apakah kendalanya Base URL, HTTP status, CSRF, password, akun terkunci, atau akun wajib ganti password. Jangan langsung menjalankan 93 test bila preflight gagal.

## 5. Lihat daftar 93 test case dan jalankan satu ID

```powershell
npx playwright test tests/ui-acceptance-93.spec.ts --list
```

Contoh menjalankan satu kasus:

```powershell
npx playwright test tests/ui-acceptance-93.spec.ts --grep '^BB-UI-001:' --headed --workers=1 --reporter=list
```

Contoh menjalankan rentang Input Nilai:

```powershell
npx playwright test tests/ui-acceptance-93.spec.ts --grep 'BB-UI-0(0[1-9]|1[0-8]):' --headed --workers=1
```

Jalankan seluruh test setelah preflight dan fixture siap:

```powershell
npx playwright test tests/ui-acceptance-93.spec.ts --headed --workers=1
```

Lihat HTML report:

```powershell
npx playwright show-report
```

## 6. Pengujian yang mengubah data

Sebagian skenario membuat/mengubah/menghapus data bisnis. Jalankan hanya pada database disposable/khusus testing yang bukan database produksi/sekolah. Setelah memastikan `.env` mengarah ke database uji, aktifkan kedua flag berikut:

```powershell
$env:PLAYWRIGHT_ALLOW_DATA_CHANGES = '1'
$env:PLAYWRIGHT_CONFIRM_DISPOSABLE_DB = 'YES'
```

Tanpa kedua flag tersebut, skenario mutasi akan berstatus Skipped dengan alasan keselamatan. Jangan aktifkan flag pada environment produksi.

## 7. Fixture dan akun tambahan

Sebagian test case membutuhkan kondisi awal khusus sebagaimana Pre-condition dalam Test Case. Atur hanya setelah fixture tersedia dan ID diverifikasi:

- `PLAYWRIGHT_GURU_B_USERNAME`, `PLAYWRIGHT_GURU_B_PASSWORD`, `PLAYWRIGHT_GURU_A_MAPEL_IDS`, `PLAYWRIGHT_GURU_B_MAPEL_IDS` untuk pengujian dua guru.
- `PLAYWRIGHT_EMPTY_MAPEL_ID` untuk pengampu tanpa penilaian harian.
- `PLAYWRIGHT_PEMANGGILAN_ID`, `PLAYWRIGHT_PEMANGGILAN_SELESAI_ID` untuk record pemanggilan.
- `PLAYWRIGHT_PENDAMPINGAN_ID`, `PLAYWRIGHT_PENDAMPINGAN_SELESAI_ID` untuk record pendampingan.
- `PLAYWRIGHT_PENGEMBALIAN_ID` untuk pengajuan pengembalian dengan status yang disyaratkan.
- `PLAYWRIGHT_SURAT_ID` untuk bukti surat/arsip.
- `PLAYWRIGHT_FORCE_CHANGE_USERNAME`, `PLAYWRIGHT_FORCE_CHANGE_PASSWORD` untuk akun yang `harus_ganti_password=true`.
- `PLAYWRIGHT_SCHOOL_BASE_URL` untuk URL deployment yang hanya dapat diuji dari jaringan sekolah.
- `PLAYWRIGHT_API_USERNAME`, `PLAYWRIGHT_API_PASSWORD` untuk API Bearer login.

Jangan isi ID acak. ID harus berasal dari fixture database testing yang sesuai kondisi awal test case.

## Catatan status

- `Passed`: hanya assertion yang benar-benar ditulis pada skrip ini yang lulus. Periksa anotasi `Coverage-Note`; bukan otomatis berarti seluruh Acceptance Criteria lulus jika test case mencakup beberapa operasi.
- `Failed`: assertion/aksi yang tertulis tidak memenuhi hasil yang diharapkan atau ada masalah teknis.
- `Skipped`: prasyarat/fixture belum ada atau bagian skenario belum memiliki handler lengkap. Baca alasan Skip.

Beberapa skenario belum dapat dinilai penuh menggunakan UI saja, misalnya audit trail yang tidak diekspos ke UI/API, beberapa transisi status yang memerlukan fixture tertentu, dan efek lintas modul. Skrip sengaja tidak menganggap route dapat dibuka sebagai bukti Passed untuk skenario tersebut. Lanjutkan implementasi handler berdasarkan AC dan fixture sebelum menyatakan cakupan penuh.
