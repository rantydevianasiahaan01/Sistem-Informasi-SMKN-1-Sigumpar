# Panduan Test API (BB-API-001 s/d BB-API-065)

Test API memakai **Playwright APIRequestContext** dan berjalan **terpisah** dari test UI.

| Isi | Lokasi |
|---|---|
| Konfigurasi | `playwright.api.config.ts` |
| Skrip | `tests-api/*.api.spec.ts` (65 test) |
| Helper | `tests-api/helpers/api.ts` |
| Pengaman database demo | `tests-api/helpers/global-setup.ts` |
| Laporan (evidence) | `playwright-report-api/index.html` |

| File | Test case |
|---|---|
| `01-input-nilai.api.spec.ts` | BB-API-001 s/d 013 |
| `02-bk-umum.api.spec.ts` | BB-API-014 s/d 019, 054 s/d 056 |
| `03-bk-pemanggilan-pendampingan.api.spec.ts` | BB-API-020 s/d 032 |
| `04-bk-pengembalian.api.spec.ts` | BB-API-033 s/d 044 |
| `05-bk-surat.api.spec.ts` | BB-API-046 s/d 053, 065 |
| `06-vokasi-pkl.api.spec.ts` | BB-API-057 s/d 060 |
| `07-bearer-format.api.spec.ts` | BB-API-061 s/d 064 |
| `99-pengembalian-permanen.api.spec.ts` | BB-API-045 (paling akhir, dijaga env) |

## Syarat sebelum menjalankan

1. Aplikasi terhubung ke **database DEMO**, bukan data sekolah. `global-setup.ts` otomatis **menghentikan semua test** bila jumlah siswa aktif lebih dari 20.
2. Akun demo bisa login dengan `PLAYWRIGHT_DEMO_PASSWORD` (default `Sigumpar#2026`).
3. Bila BB-UI-014 / BB-API-008 (bobot default) ingin diuji, jalankan setelah developer menghapus bobot guru.demo, dan **sebelum** BB-API-007 maupun K6-007.

## Variabel opsional (PowerShell, isi sebelum menjalankan)

| Variabel | Untuk | Bila kosong |
|---|---|---|
| `PLAYWRIGHT_GURU_B_USER`, `PLAYWRIGHT_GURU_B_PASSWORD` | BB-API-001 (pembanding), BB-API-003 | BB-API-003 dilewati |
| `PLAYWRIGHT_BK_KEPSEK_USER`, `PLAYWRIGHT_BK_KEPSEK_PASSWORD` | BB-API-044 (akun ber-peran BK dan Kepsek) | dilewati |
| `PLAYWRIGHT_IZINKAN_DATA_PERMANEN=ya` | BB-API-045 (mengeluarkan 1 siswa secara permanen) | dilewati |
| `PLAYWRIGHT_UJI_TOKEN_KEDALUWARSA=ya` | BB-API-063 bagian token kedaluwarsa (menunggu sekitar 15 menit) | bagian itu tidak dijalankan |

## Cara menjalankan (dari folder `.test-ui`)

```
npx playwright test -c playwright.api.config.ts
npx playwright show-report playwright-report-api
```

Satu test saja: `npx playwright test -c playwright.api.config.ts -g "BB-API-023"`

## Membaca hasil

- **Error `[SETUP]` atau `[PRASYARAT]`**: masalah lingkungan atau data uji (akun, password, data seed). Bukan bug aplikasi.
- **Error `[PENGAMAN]`**: database bukan database demo. Hentikan pengujian dan hubungi developer.
- **Status atau pesan berbeda dari yang diharapkan**: kandidat defect. Cek dulu ke AC sebelum dicatat.
- **BB-API-063 gagal "GAP AC-17-03: endpoint refresh token tidak tersedia"**: gap antara AC dan sistem. Bawa ke SA atau PM; jangan ditandai Passed.
- **BB-API-065 gagal dengan 400 "Nomor surat wajib diisi..."**: gap terhadap keputusan KD-16.
- Setiap request terlampir di laporan HTML: status, content-type, waktu respons, dan body. Password dan token disamarkan.
