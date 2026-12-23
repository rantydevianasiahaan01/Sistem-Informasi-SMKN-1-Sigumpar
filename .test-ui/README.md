# Playwright UI Test Suite — SMKN 1 Sigumpar (BB-UI-001 s/d BB-UI-093)

Folder `.test-ui/` lengkap siap pakai untuk menggantikan `.test-ui/` pada repository **Sistem Informasi SMKN 1 Sigumpar**. Seluruh 93 test case (`BB-UI-001` s/d `BB-UI-093`) dipetakan 1-to-1 ke sheet **`Test Case UI`**.

## Struktur Folder
- `package.json` & `package-lock.json` — dependency `@playwright/test`
- `playwright.config.ts` — konfigurasi baseURL (`http://localhost:7101`), reporter HTML, trace, screenshot
- `TEST_PLAN.md` — tabel pemetaan lengkap 93 test case (`BB-UI-001` – `BB-UI-093`)
- `tests/helpers/auth.ts` — helper login/logout, CSRF, Input Nilai, dan BK
- `tests/01-input-nilai.spec.ts` — `BB-UI-001` s/d `BB-UI-019` (19 TC)
- `tests/02-bk-umum-ortu.spec.ts` — `BB-UI-020` s/d `BB-UI-027`, `BB-UI-083` s/d `BB-UI-086` (12 TC)
- `tests/03-bk-pemanggilan.spec.ts` — `BB-UI-028` s/d `BB-UI-036`, `BB-UI-093` (10 TC)
- `tests/04-bk-pendampingan.spec.ts` — `BB-UI-037` s/d `BB-UI-043` (7 TC)
- `tests/05-bk-pengembalian.spec.ts` — `BB-UI-044` s/d `BB-UI-053` (10 TC)
- `tests/06-bk-persetujuan-kepsek.spec.ts` — `BB-UI-054` s/d `BB-UI-064` (11 TC)
- `tests/07-bk-cetak-surat.spec.ts` — `BB-UI-065` s/d `BB-UI-074` (10 TC)
- `tests/08-vokasi-pkl.spec.ts` — `BB-UI-075` s/d `BB-UI-082` (8 TC)
- `tests/09-role-keamanan-deploy.spec.ts` — `BB-UI-087` s/d `BB-UI-092` (6 TC)

## Cara Menjalankan (PowerShell)
```powershell
cd .test-ui
npm install
npx playwright test
npx playwright show-report
```

Menjalankan 1 file atau 1 test case:
```powershell
npx playwright test tests/01-input-nilai.spec.ts
npx playwright test -g "BB-UI-036"
```

## Environment Variable Opsional
- `PLAYWRIGHT_BASE_URL` (default: `http://localhost:7101`)
- `PLAYWRIGHT_DEMO_PASSWORD` (default: `Sigumpar#2026`)
- `PLAYWRIGHT_GURU_B` — username Guru Mapel kedua untuk verifikasi isolasi data antar-guru (`BB-UI-001`, `BB-UI-018`)
- `PLAYWRIGHT_NEW_USER` dan `PLAYWRIGHT_NEW_PASSWORD`: username dan password awal akun baru buatan TU yang belum pernah login, untuk verifikasi paksa ganti password pada login pertama (`BB-UI-088`). Variabel ini terpisah dari `PLAYWRIGHT_DEMO_PASSWORD`, jadi akun demo lain tidak terganggu.
