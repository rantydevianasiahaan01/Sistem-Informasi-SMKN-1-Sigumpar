# Sprint 5 — Melengkapi Fitur per Peran dan Verifikasi AC

- **Periode:** 3 – 7 Desember 2026
- **Scrum Master:** Hans
- **Sprint Goal:** Melengkapi fitur Input Nilai, Bimbingan Konseling, dan Vokasi/PKL untuk
  setiap peran sesuai alur bisnis yang disepakati, tanpa mengubah perilaku sistem existing,
  serta memverifikasi acceptance criteria Sprint 4 sebagai dasar UAT 10–11 Desember 2026.
- **Sumber rencana:** Sprint Goal & Sprint Scope dan Sprint Backlog Sprint 5 di Coda. Jika
  berbeda, Coda yang benar; perbarui file ini lewat PR.

## Alur bisnis yang dibangun

- **Pengembalian siswa:** Guru BK mengajukan → Kepala Sekolah menyetujui atau menolak
  (penolakan wajib catatan) → setelah disetujui, Guru BK mencetak surat → Guru BK menandai
  Selesai. Pengembalian permanen yang disetujui menyembunyikan siswa dari daftar siswa
  aktif, datanya tetap tersimpan (K-16). Akun pengaju tidak dapat memutuskan pengajuannya
  sendiri (K-14).
- **Akses data BK:** data BK hanya untuk Guru BK. Waka dan Wali Kelas tidak punya akses;
  Kepala Sekolah hanya membuka pengajuan pengembalian (K-18, jawaban sekolah 8 Des; mengganti S5-09).
- **Perpindahan PKL:** Vokasi menambah lokasi baru → mencatat perpindahan (tanggal, alasan,
  penyetuju) → riwayat tersimpan permanen (K-21). Lokasi yang sudah tercatat di riwayat
  tidak dapat dihapus.
- **Surat BK:** nomor surat diisi manual oleh Guru BK, maks. 60 karakter, tidak boleh sama (K-15). Surat pengembalian hanya terbit setelah disetujui Kepala Sekolah (K-19). Penandatangan surat: usulan K-17.
- **Akun:** Tata Usaha membuat akun dan memilih satu atau beberapa peran (K-30).

## Task dan bukti

| Task | Isi | PIC | PR |
|---|---|---|---|
| S5-03 | API perpindahan lokasi PKL (GET/POST) + uji | Hans | #17 |
| S5-04 | Perbaikan transaksi database vocational-service | Hans | #20 |
| S5-05 | Siswa dikembalikan permanen disembunyikan dari daftar aktif (K-16) + uji | Hans | #21 |
| S5-06 | Nomor surat BK manual, maks. 60 karakter | Hans | #26 |
| S5-07 | Pengaju tidak dapat memutuskan pengajuannya sendiri + uji | Hans | #27 |
| S5-08 | Admin awal memegang semua role; akun demo hanya bila `SEED_DEMO=true` | Hans | #15, #22 |
| S5-09 | Halaman BK lihat-saja untuk Waka dan Wali Kelas | Daniel | #23 |
| S5-10 | Kartu jumlah per status dari ringkasan server | Daniel | #24, #29, #30 |
| S5-11 | Pembatasan halaman sesuai peran | Daniel | #25 |
| S5-21 | Rekap nilai menampilkan Harian dan Perilaku; nilai kosong "–" | Hans | #28 |
| S5-15 / S5-23 | Sinkronisasi dokumen: K-13, K-14, K-16, T-xx, openapi riwayat nilai, AGENTS.md, sprint-5.md, CI uji back end | Kevin + Niken | `dok/PB-15-sinkron-dokumen-sprint5` |
| S5-16 | Verifikasi AC Sprint 4 dan 5 | Kevin + Giva | – |
| S5-18 | Test plan dan test case Sprint 4–5 | Giva | Coda |
| S5-20 | Rencana fitur keamanan (Sprint 6) | Giva | – |

## Di luar scope Sprint 5

- Sertifikat PKL (K-20).
- Implementasi keamanan (enkripsi, login aman, perlindungan API): Sprint 6.
- UAT bersama sekolah: Sprint 6 (10–11 Des).
- Deployment ke server sekolah: setelah UAT, bila akses server tersedia.
- Penyederhanaan tampilan Absensi Siswa (REQ-017): tidak dikerjakan (K-50).

## Definition of Done Sprint 5

- Perubahan masuk `main` lewat Pull Request yang direview PM (K-43).
- `npm test` di academic-, auth-, student-, dan vocational-service lulus; front end
  berhasil di-build.
- Endpoint baru tercatat di `docs/api/openapi.yaml` dan `docs/api/daftar-endpoint.md`.
- Keputusan baru tercatat di `docs/keputusan.md`.
- Test case Sprint 4 dan 5 dieksekusi; AC berstatus Lulus atau Gagal (bukan Belum dicek).
- Item backlog ditandai Selesai di Coda hanya jika semua AC-nya Lulus.

## Dibawa ke Sprint 6

- Eksekusi test case dan verifikasi AC (S5-16), skenario UAT (S5-17), rencana keamanan
  (S5-20), perbaikan bug hasil uji (S5-12), user manual (S5-14).
- Penandatangan surat BK (sisa T-01), T-04, dan aturan lain di bagian "Belum Diputuskan" keputusan.md.
