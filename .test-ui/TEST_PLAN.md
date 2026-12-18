# TEST PLAN UI — PLAYWRIGHT (BB-UI-001 s/d BB-UI-093)

Dokumen ini memetakan seluruh 93 test case pada sheet **`Test Case UI`** (`Test_Case_SQA_SMKN1_Sigumpar_Unified_Execution_v1.xlsx`) ke file spesifikasi Playwright di `.test-ui/tests/`.

| Test Case ID | AC-ID | Modul | File Spec | Skenario Pengujian |
| :--- | :--- | :--- | :--- | :--- |
| BB-UI-001 | AC-05-01 | Input Nilai | `tests/01-input-nilai.spec.ts` | Daftar mapel/kelas terbatas pada pengampu guru yang login |
| BB-UI-002 | AC-05-02 | Input Nilai | `tests/01-input-nilai.spec.ts` | Urutan kolom Nilai Akademik dan pemisahan tab Penilaian Harian |
| BB-UI-003 | AC-05-03 | Input Nilai | `tests/01-input-nilai.spec.ts` | Menambah lebih dari satu penilaian harian dan memeriksa nomor otomatis |
| BB-UI-004 | AC-05-04 | Input Nilai | `tests/01-input-nilai.spec.ts` | Empty state saat belum ada penilaian harian |
| BB-UI-005 | AC-05-05 | Input Nilai | `tests/01-input-nilai.spec.ts` | Rata-rata Harian hanya menghitung penilaian yang diikuti siswa |
| BB-UI-006 | AC-05-06 | Input Nilai | `tests/01-input-nilai.spec.ts` | Membuat dan mengubah nilai serta metadata penilaian harian |
| BB-UI-007 | AC-05-07 | Input Nilai | `tests/01-input-nilai.spec.ts` | Konfirmasi hapus penilaian harian dan konsistensi nomor kolom |
| BB-UI-008 | AC-05-08 | Input Nilai | `tests/01-input-nilai.spec.ts` | Validasi batas nilai 0 dan 100 serta penolakan -1 dan 101 |
| BB-UI-009 | AC-05-09 | Input Nilai | `tests/01-input-nilai.spec.ts` | Nilai komponen kosong ditampilkan sebagai tanda pisah dan bukan nol |
| BB-UI-010 | AC-05-10 | Input Nilai | `tests/01-input-nilai.spec.ts` | Memilih predikat Nilai Perilaku A sampai E |
| BB-UI-011 | AC-05-11 | Input Nilai | `tests/01-input-nilai.spec.ts` | Nilai Perilaku baru dihitung setelah lima nilai konversi A–E lengkap |
| BB-UI-012 | AC-05-12 | Input Nilai | `tests/01-input-nilai.spec.ts` | Konversi A–E wajib lengkap dan berurutan |
| BB-UI-013 | AC-05-13 | Input Nilai | `tests/01-input-nilai.spec.ts` | Total bobot 100 diterima dan total selain 100 ditolak |
| BB-UI-014 | AC-05-14 | Input Nilai | `tests/01-input-nilai.spec.ts` | Bobot default digunakan saat belum ada konfigurasi tersimpan |
| BB-UI-015 | AC-05-15 | Input Nilai | `tests/01-input-nilai.spec.ts` | Nilai Akhir sesuai formula bobot aktif, komponen terisi dan pembulatan dua desimal |
| BB-UI-016 | AC-05-16 | Input Nilai | `tests/01-input-nilai.spec.ts` | Nilai tetap ada setelah reload dan login ulang |
| BB-UI-017 | AC-05-17 | Input Nilai | `tests/01-input-nilai.spec.ts` | Riwayat Input Nilai menunjukkan jumlah perubahan dan waktu terakhir per siswa |
| BB-UI-018 | AC-05-18 | Input Nilai | `tests/01-input-nilai.spec.ts` | Hanya guru pemilik mapel-kelas yang dapat membuka dan mengubah nilai |
| BB-UI-019 | AC-05-19 | Input Nilai | `tests/01-input-nilai.spec.ts` | Rekap Wali Kelas menampilkan Harian, Perilaku dan nilai kosong sebagai tanda pisah |
| BB-UI-020 | AC-BK-01 | BK Umum | `tests/02-bk-umum-ortu.spec.ts` | Tidak ada tombol/aksi hapus pada data BK dan arsip surat |
| BB-UI-021 | AC-BK-02 | BK Umum | `tests/02-bk-umum-ortu.spec.ts` | Upload lampiran menerima PDF/JPG/PNG sampai 5 MB dan menolak file tidak valid |
| BB-UI-022 | AC-BK-03 | BK Umum | `tests/02-bk-umum-ortu.spec.ts` | Lampiran hanya dapat dibuka oleh pengguna terautentikasi dan berhak |
| BB-UI-023 | AC-BK-04 | BK Umum | `tests/02-bk-umum-ortu.spec.ts` | Perubahan data BK menghasilkan jejak audit yang dapat diverifikasi |
| BB-UI-024 | AC-BK-05 | BK Umum | `tests/02-bk-umum-ortu.spec.ts` | Kepala Sekolah dapat meninjau pengajuan, tetapi dibatasi dari data BK lain |
| BB-UI-025 | AC-BK-06 | BK Umum | `tests/02-bk-umum-ortu.spec.ts` | Wali Kelas dan Waka tidak dapat membuka menu atau data BK |
| BB-UI-026 | AC-BK-07 | BK Umum | `tests/02-bk-umum-ortu.spec.ts` | Menu dan halaman riwayat BK hanya tampil untuk Guru BK |
| BB-UI-027 | AC-BK-08 | BK Umum | `tests/02-bk-umum-ortu.spec.ts` | Kartu jumlah status BK mengikuti data server dan filter yang diterapkan |
| BB-UI-028 | AC-01-01 | BK: Pemanggilan Orang Tua | `tests/03-bk-pemanggilan.spec.ts` | Hanya Guru BK dapat membuat pencatatan pemanggilan orang tua |
| BB-UI-029 | AC-01-02 | BK: Pemanggilan Orang Tua | `tests/03-bk-pemanggilan.spec.ts` | Memilih kelas dan siswa menampilkan profil serta data orang tua/wali |
| BB-UI-030 | AC-01-03 | BK: Pemanggilan Orang Tua | `tests/03-bk-pemanggilan.spec.ts` | Validasi isian wajib dan keterkaitan orang tua dengan siswa |
| BB-UI-031 | AC-01-04 | BK: Pemanggilan Orang Tua | `tests/03-bk-pemanggilan.spec.ts` | Pemanggilan baru tersimpan dengan status Dijadwalkan dan muncul di riwayat |
| BB-UI-032 | AC-01-05 | BK: Pemanggilan Orang Tua | `tests/03-bk-pemanggilan.spec.ts` | Transisi status pemanggilan mengikuti alur yang diizinkan |
| BB-UI-033 | AC-01-06 | BK: Pemanggilan Orang Tua | `tests/03-bk-pemanggilan.spec.ts` | Tanggal baru wajib saat Dijadwal Ulang dan hasil wajib saat Selesai |
| BB-UI-034 | AC-01-07 | BK: Pemanggilan Orang Tua | `tests/03-bk-pemanggilan.spec.ts` | Record pemanggilan Selesai terkunci dari perubahan berikutnya |
| BB-UI-035 | AC-01-08 | BK: Pemanggilan Orang Tua | `tests/03-bk-pemanggilan.spec.ts` | Filter dan pencarian riwayat pemanggilan |
| BB-UI-036 | AC-01-09 | BK: Pemanggilan Orang Tua | `tests/03-bk-pemanggilan.spec.ts` | Validasi batas panjang nomor surat manual maksimum 60 karakter |
| BB-UI-037 | AC-02-01 | BK: Pendampingan & Pembinaan Ortu | `tests/04-bk-pendampingan.spec.ts` | Hanya Guru BK dapat membuat catatan pendampingan |
| BB-UI-038 | AC-02-02 | BK: Pendampingan & Pembinaan Ortu | `tests/04-bk-pendampingan.spec.ts` | Mencatat seluruh field pendampingan/pembinaan orang tua |
| BB-UI-039 | AC-02-03 | BK: Pendampingan & Pembinaan Ortu | `tests/04-bk-pendampingan.spec.ts` | Validasi siswa, jenis, tanggal dan topik sebagai field wajib |
| BB-UI-040 | AC-02-04 | BK: Pendampingan & Pembinaan Ortu | `tests/04-bk-pendampingan.spec.ts` | Nomor sesi otomatis berdasarkan siswa dan jenis kegiatan |
| BB-UI-041 | AC-02-05 | BK: Pendampingan & Pembinaan Ortu | `tests/04-bk-pendampingan.spec.ts` | Status awal Masih Berjalan dan penyelesaian mewajibkan hasil |
| BB-UI-042 | AC-02-06 | BK: Pendampingan & Pembinaan Ortu | `tests/04-bk-pendampingan.spec.ts` | Pendampingan Selesai tidak dapat diubah kembali |
| BB-UI-043 | AC-02-07 | BK: Pendampingan & Pembinaan Ortu | `tests/04-bk-pendampingan.spec.ts` | Filter status dan pencarian nama pada riwayat pendampingan |
| BB-UI-044 | AC-03-01 | BK: Pengembalian Siswa | `tests/05-bk-pengembalian.spec.ts` | Hanya Guru BK dapat mengajukan pengembalian siswa |
| BB-UI-045 | AC-03-02 | BK: Pengembalian Siswa | `tests/05-bk-pengembalian.spec.ts` | Validasi pengajuan Sementara dan Permanen sesuai field kondisional |
| BB-UI-046 | AC-03-03 | BK: Pengembalian Siswa | `tests/05-bk-pengembalian.spec.ts` | Pengajuan baru berstatus Diajukan dan menunggu keputusan |
| BB-UI-047 | AC-03-04 | BK: Pengembalian Siswa | `tests/05-bk-pengembalian.spec.ts` | Mencegah pengajuan kedua saat pengajuan pertama masih aktif |
| BB-UI-048 | AC-03-05 | BK: Pengembalian Siswa | `tests/05-bk-pengembalian.spec.ts` | Pengajuan hanya dapat diubah saat berstatus Diajukan |
| BB-UI-049 | AC-03-06 | BK: Pengembalian Siswa | `tests/05-bk-pengembalian.spec.ts` | Form pengajuan tidak menampilkan tombol Cetak Surat |
| BB-UI-050 | AC-03-07 | BK: Pengembalian Siswa | `tests/05-bk-pengembalian.spec.ts` | Riwayat pengembalian menampilkan status, jumlah, warna dan filter |
| BB-UI-051 | AC-03-08 | BK: Pengembalian Siswa | `tests/05-bk-pengembalian.spec.ts` | Panel detail berubah sesuai status pengajuan |
| BB-UI-052 | AC-03-09 | BK: Pengembalian Siswa | `tests/05-bk-pengembalian.spec.ts` | Riwayat pengajuan menampilkan kronologi, pelaku dan waktu |
| BB-UI-053 | AC-03-10 | BK: Pengembalian Siswa | `tests/05-bk-pengembalian.spec.ts` | Tombol Selesai hanya aktif setelah pengajuan Disetujui |
| BB-UI-054 | AC-09-01 | BK: Persetujuan Kepala Sekolah | `tests/06-bk-persetujuan-kepsek.spec.ts` | Menu Persetujuan Pengembalian hanya tampil untuk Kepala Sekolah |
| BB-UI-055 | AC-09-02 | BK: Persetujuan Kepala Sekolah | `tests/06-bk-persetujuan-kepsek.spec.ts` | Daftar approval default menampilkan status Diajukan dan jumlah menunggu |
| BB-UI-056 | AC-09-03 | BK: Persetujuan Kepala Sekolah | `tests/06-bk-persetujuan-kepsek.spec.ts` | Halaman Tinjau menampilkan siswa, pengajuan, riwayat BK dan lampiran |
| BB-UI-057 | AC-09-04 | BK: Persetujuan Kepala Sekolah | `tests/06-bk-persetujuan-kepsek.spec.ts` | Kepala Sekolah dapat menyetujui pengajuan dan jejak keputusan tercatat |
| BB-UI-058 | AC-09-05 | BK: Persetujuan Kepala Sekolah | `tests/06-bk-persetujuan-kepsek.spec.ts` | Penolakan pengajuan mewajibkan catatan penolakan |
| BB-UI-059 | AC-09-06 | BK: Persetujuan Kepala Sekolah | `tests/06-bk-persetujuan-kepsek.spec.ts` | Pengajuan yang sudah diputuskan tidak dapat diputuskan ulang |
| BB-UI-060 | AC-09-07 | BK: Persetujuan Kepala Sekolah | `tests/06-bk-persetujuan-kepsek.spec.ts` | Role Waka, BK dan role lain tidak dapat menyetujui/menolak |
| BB-UI-061 | AC-09-08 | BK: Persetujuan Kepala Sekolah | `tests/06-bk-persetujuan-kepsek.spec.ts` | Dampak keputusan untuk tipe Permanen dan Sementara |
| BB-UI-062 | AC-09-09 | BK: Persetujuan Kepala Sekolah | `tests/06-bk-persetujuan-kepsek.spec.ts` | Daftar dan kartu jumlah diperbarui serta notifikasi sukses setelah persetujuan |
| BB-UI-063 | AC-09-10 | BK: Persetujuan Kepala Sekolah | `tests/06-bk-persetujuan-kepsek.spec.ts` | Siswa Permanen tidak muncul pada input nilai, absensi dan pencarian BK tetapi riwayat lama tetap dapat dibuka |
| BB-UI-064 | AC-09-11 | BK: Persetujuan Kepala Sekolah | `tests/06-bk-persetujuan-kepsek.spec.ts` | Akun pengaju tidak dapat memutuskan pengajuan yang sama |
| BB-UI-065 | AC-08-01 | BK: Cetak Surat dari Template | `tests/07-bk-cetak-surat.spec.ts` | Pratinjau surat terisi otomatis dari data sumber BK |
| BB-UI-066 | AC-08-02 | BK: Cetak Surat dari Template | `tests/07-bk-cetak-surat.spec.ts` | Pratinjau surat tidak menyimpan data dan tombol Cetak/Batal tersedia |
| BB-UI-067 | AC-08-03 | BK: Cetak Surat dari Template | `tests/07-bk-cetak-surat.spec.ts` | Surat diterbitkan masuk arsip dan arsip bersifat read-only |
| BB-UI-068 | AC-08-04 | BK: Cetak Surat dari Template | `tests/07-bk-cetak-surat.spec.ts` | Snapshot isi surat tidak ikut berubah ketika data sumber diubah |
| BB-UI-069 | AC-08-05 | BK: Cetak Surat dari Template | `tests/07-bk-cetak-surat.spec.ts` | Surat pengembalian hanya dapat diterbitkan setelah persetujuan Kepala Sekolah |
| BB-UI-070 | AC-08-06 | BK: Cetak Surat dari Template | `tests/07-bk-cetak-surat.spec.ts` | Hanya Guru BK dapat membuka pratinjau dan menerbitkan surat |
| BB-UI-071 | AC-08-07 | BK: Cetak Surat dari Template | `tests/07-bk-cetak-surat.spec.ts` | Surat arsip dapat dibuka dan dicetak ulang dari detail |
| BB-UI-072 | AC-08-08 | BK: Cetak Surat dari Template | `tests/07-bk-cetak-surat.spec.ts` | Nomor surat diisi manual dan tercetak sama dengan nilai input |
| BB-UI-073 | AC-08-09 | BK: Cetak Surat dari Template | `tests/07-bk-cetak-surat.spec.ts` | Nomor surat duplikat ditolak lintas semua jenis surat BK |
| BB-UI-074 | AC-08-10 | BK: Cetak Surat dari Template | `tests/07-bk-cetak-surat.spec.ts` | Cetak ulang mempertahankan nomor surat dan tidak membuat nomor baru |
| BB-UI-075 | AC-06-01 | Riwayat Perpindahan Lokasi PKL | `tests/08-vokasi-pkl.spec.ts` | Halaman PKL menampilkan lokasi penempatan siswa saat ini |
| BB-UI-076 | AC-06-02 | Riwayat Perpindahan Lokasi PKL | `tests/08-vokasi-pkl.spec.ts` | Riwayat perpindahan menampilkan tanggal, asal, tujuan, alasan dan penyetuju |
| BB-UI-077 | AC-06-03 | Riwayat Perpindahan Lokasi PKL | `tests/08-vokasi-pkl.spec.ts` | Riwayat perpindahan bersifat read-only di UI |
| BB-UI-078 | AC-06-04 | Riwayat Perpindahan Lokasi PKL | `tests/08-vokasi-pkl.spec.ts` | Menu dan tombol Sertifikat PKL tidak tersedia |
| BB-UI-079 | AC-06-05 | Riwayat Perpindahan Lokasi PKL | `tests/08-vokasi-pkl.spec.ts` | Empty state riwayat perpindahan tampil tanpa error saat data kosong |
| BB-UI-080 | AC-06-06 | Riwayat Perpindahan Lokasi PKL | `tests/08-vokasi-pkl.spec.ts` | Hak akses catat dan lihat riwayat perpindahan berdasarkan role |
| BB-UI-081 | AC-06-07 | Riwayat Perpindahan Lokasi PKL | `tests/08-vokasi-pkl.spec.ts` | Mencatat perpindahan menghasilkan nomor otomatis dan lokasi saat ini mengikuti perpindahan terakhir |
| BB-UI-082 | AC-06-08 | Riwayat Perpindahan Lokasi PKL | `tests/08-vokasi-pkl.spec.ts` | Lokasi yang telah memiliki riwayat perpindahan tidak dapat dihapus |
| BB-UI-083 | AC-BK-09 | BK Umum | `tests/02-bk-umum-ortu.spec.ts` | Guru BK menambah data orang tua/wali dari form BK |
| BB-UI-084 | AC-BK-10 | BK Umum | `tests/02-bk-umum-ortu.spec.ts` | Satu siswa dapat memiliki lebih dari satu orang tua/wali |
| BB-UI-085 | AC-BK-11 | BK Umum | `tests/02-bk-umum-ortu.spec.ts` | Data orang tua tetap tersedia terpisah dari catatan BK |
| BB-UI-086 | AC-BK-12 | BK Umum | `tests/02-bk-umum-ortu.spec.ts` | Dropdown orang tua hanya menampilkan orang tua milik siswa terpilih |
| BB-UI-087 | AC-16-01 | Role Guru BK & Akun | `tests/09-role-keamanan-deploy.spec.ts` | Tata Usaha membuat akun guru dengan satu atau beberapa role termasuk BK |
| BB-UI-088 | AC-16-02 | Role Guru BK & Akun | `tests/09-role-keamanan-deploy.spec.ts` | Akun baru dipaksa mengganti password pada login pertama |
| BB-UI-089 | AC-16-03 | Role Guru BK & Akun | `tests/09-role-keamanan-deploy.spec.ts` | Sidebar hanya menampilkan menu role dan URL lintas role diblokir |
| BB-UI-090 | AC-16-04 | Role Guru BK & Akun | `tests/09-role-keamanan-deploy.spec.ts` | Endpoint untuk role yang tidak berhak mengembalikan 403 |
| BB-UI-091 | AC-17-03 | Keamanan Data | `tests/09-role-keamanan-deploy.spec.ts` | Access token memiliki TTL 15 menit dan mekanisme refresh ditinjau |
| BB-UI-092 | AC-19-01 | Deployment | `tests/09-role-keamanan-deploy.spec.ts` | Sistem dapat dibuka dari jaringan sekolah |
| BB-UI-093 | AC-01-09 | BK: Pemanggilan Orang Tua | `tests/03-bk-pemanggilan.spec.ts` | Nomor surat boleh dikosongkan sesuai keputusan KD-16 |
