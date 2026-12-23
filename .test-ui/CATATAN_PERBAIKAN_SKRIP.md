# Catatan Perbaikan Skrip Playwright UI: DEF-UI-001 s/d DEF-UI-019

Semua kegagalan DEF-UI-001 s/d DEF-UI-019 berasal dari **skrip uji**, bukan bug aplikasi.
Status di Defect Log: **Rejected / Invalid (kesalahan skrip uji)**.
Status test case diperbarui menjadi **Passed (retest)** hanya setelah skrip ini dijalankan ulang dan lulus.

| Defect | Test case | Penyebab di skrip lama | Perbaikan |
|---|---|---|---|
| DEF-UI-001 | BB-UI-001 | Opsi dropdown dibaca sebelum selesai dimuat (asinkron) | Tunggu jumlah opsi = data server (`toHaveCount`), lalu bandingkan teksnya |
| DEF-UI-002 | BB-UI-003 | Tombol dicari "Simpan", padahal labelnya "Tambah & Isi Nilai" | Pakai label yang benar dan cek jumlah penilaian bertambah 2 lewat API |
| DEF-UI-003 | BB-UI-009 | Regex `[-—]` tidak mencakup en-dash "–" yang dipakai aplikasi (sesuai AC) | Cari sel yang isinya tepat "–" |
| DEF-UI-004 | BB-UI-014 | "Pengaturan Bobot Nilai" berupa panel, bukan dialog | Periksa nilai input `Bobot {Komponen}` = 10/10/10/20/25/15/10 dan total 100% |
| DEF-UI-005 | BB-UI-018 | Parameter wajib `?semester=` tidak dikirim, sehingga server menjawab 400 | Kirim semester; id asing harus mendapat 404 "Pengampu tidak ditemukan"; bk.demo ke /input-nilai harus 403 |
| DEF-UI-006, 008, 010, 013, 015, 018 | BB-UI-020, 025, 028, 037, 044, 060 | Ganti akun tanpa logout, sehingga /login langsung dialihkan dan kolom Username tidak muncul | `loginAs()` menghapus cookie sesi dulu |
| DEF-UI-007 | BB-UI-022 | Request guest menyimpan "url.intended", sehingga setelah login diarahkan ke URL lampiran, bukan "/" | `loginAs()` menghapus cookie sesi (intended ikut terhapus) |
| DEF-UI-009, 017 | BB-UI-026, 054 | Grup sidebar tertutup, sehingga submenu belum dirender | Helper `bukaGrupSidebar()` |
| DEF-UI-011 | BB-UI-029 | `getByText().first()` menunjuk `<option>` yang tersembunyi | Periksa elemen yang terlihat (`filter({ visible: true })`) |
| DEF-UI-012 | BB-UI-033 | Lompat Dijadwalkan → Selesai (transisi tidak sah, 409) dan field `tanggal_jadwal_ulang` salah | Buat data sendiri, alur Dijadwalkan → Dijadwal Ulang (`tanggal_panggilan`) → Hadir → Selesai |
| DEF-UI-014 | BB-UI-041 | Field salah `hasil_pendampingan` (benar: `hasil`) diabaikan server; record lama sudah punya hasil, jadi Selesai memang sah (200) | Buat catatan baru tanpa hasil: Selesai tanpa `hasil` harus 400, dengan `hasil` harus 200 |
| DEF-UI-016 | BB-UI-045 | Mengharapkan kolom "Sampai" disembunyikan; rancangannya dinonaktifkan dan dikosongkan | `toBeDisabled()` dan nilai kosong untuk Permanen |
| DEF-UI-019 | BB-UI-065 | Parameter pratinjau `jenis` dan `referensi_id` tidak dikenal (400) | Pakai `?pemanggilan_id=`; cek 200 dan isi data siswa cocok dengan sumber |

Perbaikan tambahan untuk mencegah **lulus palsu**:
- **BB-UI-025** dan **BB-UI-026**: semua grup sidebar dibuka sebelum memeriksa menu yang *tidak boleh* tampil.
- **BB-UI-047**: nama field diganti `jenis` dan `alasan` (sebelumnya ditolak 400 karena field kosong, bukan karena ada pengajuan aktif). Hasil yang diharapkan sekarang tepat 409.

- **BB-UI-007**: konfirmasi hapus memakai `window.confirm` (dialog bawaan browser), bukan elemen `role="dialog"`. Konfirmasi sekarang ditangani lewat event `page.on('dialog')`: setelah dibatalkan, data tetap ada; setelah disetujui, hanya target yang terhapus dan nomor kolom lain tidak bergeser.
- **BB-UI-014**: memeriksa nilai default setiap komponen (10/10/10/20/25/15/10), bukan hanya total 100%. Test dilewati (Not Run/Blocked) bila pengampu sudah punya konfigurasi bobot.
- **BB-UI-065**: kode jenis surat dari server adalah `pemanggilan_ortu`.
- **BB-UI-088**: memakai variabel sendiri `PLAYWRIGHT_NEW_PASSWORD`.
- **BB-UI-089**: memastikan sidebar termuat (menu Input Nilai tampil), lalu memeriksa bahwa tombol grup "BK" berjumlah 0.

⚠️ BB-UI-003, BB-UI-007, BB-UI-033 dan BB-UI-041 membuat data baru. Jalankan hanya di database LOKAL.
