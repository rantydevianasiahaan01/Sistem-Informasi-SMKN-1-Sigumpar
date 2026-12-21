PAKET PLAYWRIGHT UI – 93 TEST CASE SQA SMKN 1 SIGUMPAR

PENTING:
1. Hapus/pindahkan placeholder lama tests/BB-UI-001-sampai-093.spec.ts dari folder tests.
2. Salin isi folder .test-ui dalam paket ini ke folder .test-ui proyek Anda (replace playwright.config.ts jika diminta).
3. Jangan mengganti package.json atau package-lock.json proyek. Paket ini memakai dependency @playwright/test yang sudah ada di proyek.
4. Ikuti RUN-PLAYWRIGHT-UI-ID.md secara berurutan.

File skrip utama baru bernama:
  .test-ui/tests/ui-acceptance-93.spec.ts

File ini memiliki 93 test dengan ID BB-UI-001 sampai BB-UI-093.
Sebagian test menggunakan test.skip dengan alasan eksplisit jika pre-condition/fixture belum tersedia, atau jika skenario belum aman/terotomasi sepenuhnya. Skip bukan Pass dan bukan bukti AC terpenuhi.

Sebelum menjalankan test yang mengubah data, pastikan PLAYWRIGHT_BASE_URL mengarah ke aplikasi lokal/staging dan database benar-benar database disposable khusus pengujian.
Jangan aktifkan PLAYWRIGHT_ALLOW_DATA_CHANGES pada database produksi atau database sekolah.
