# Catatan Keputusan Proyek

Daftar keputusan yang **sudah disepakati** tim dan/atau klien. Ini sumber kebenaran
tertinggi untuk aturan bisnis (lihat `AGENTS.md`). Setiap keputusan baru ditambahkan
lewat Pull Request, dengan tanggal dan siapa yang memutuskan. Keputusan lama yang
berubah **jangan dihapus**: beri status *Diganti* dan tulis penggantinya.

Format: **K-<nomor>** · tanggal · status · sumber

---

## Input Nilai

**K-01 · Nov 2026 · Berlaku · Tim (Sprint 3)**
Penilaian Harian memakai **sistem tambah**: guru menambah kolom penilaian harian sebanyak
yang dilakukan (bisa 0, 1, 2, atau lebih). Kolom **Harian** pada tabel nilai = rata-rata
seluruh penilaian harian siswa tersebut.

**K-02 · Nov 2026 · Berlaku · Tim (Sprint 3)**
Komponen nilai yang belum/tidak dinilai disimpan **`NULL`**, ditampilkan **"–"**, dan
**tidak ikut dihitung** (bukan dihitung 0). Rumus:

```
Nilai Akhir = Σ (bobot komponen × nilai komponen) / Σ bobot komponen yang ada nilainya
```

Contoh: Tugas 80, Kuis 85, UTS 78, UAS 82, Praktik 88, tanpa Harian, Perilaku B (=85)
→ (10·80 + 10·85 + 20·78 + 25·82 + 15·88 + 10·85) / 90 = **82,56**.
(Jika Harian dihitung 0 hasilnya 74,3, yang tidak adil bagi siswa.)

**K-03 · Nov 2026 · Berlaku · Tim (Sprint 3)**
Bobot default (total **100**), bisa diubah guru di panel *Atur Bobot*, total wajib 100:
Harian 10 · Tugas 10 · Kuis 10 · UTS 20 · UAS 25 · Praktik 15 · Perilaku 10.
Catatan: tabel `nilai_siswa` existing masih punya default lama (20/10/25/30/15, tanpa
Harian & Perilaku). Bobot baru disimpan per pengampu & semester (`bobot_nilai` di
`database/v2/`), tidak per baris nilai.

**K-04 · Nov 2026 · Berlaku · Tim (Sprint 3), menggantikan usulan persetujuan Waka/Kepsek**
**Nilai Perilaku** berupa predikat: A = Sangat baik, B = Baik, C = Cukup, D = Kurang,
E = Sangat kurang. Nilai angka untuk tiap predikat **diisi oleh guru** (modal *Konversi
Nilai Perilaku*), tanpa alur persetujuan Waka/Kepsek. Perilaku **baru ikut dihitung**
setelah kelima konversi (A–E) terisi; sebelum itu dianggap kosong (K-02).

**K-05 · Nov 2026 · Berlaku · Tim**
Riwayat Input Nilai sudah ada di sistem existing; tombol **Riwayat** di halaman Input Nilai
membuka halaman riwayat tersebut.

## BK (Bimbingan Konseling)

**K-10 · Nov 2026 · Berlaku · Tim (Sprint 3)**
Modul BK baru dengan tiga submenu: **Pemanggilan Orang Tua**, **Pendampingan & Pembinaan
Orang Tua**, **Pengembalian Siswa kepada Orang Tua**. Role baru **`bk`** (Guru BK) perlu
ditambahkan; role ini belum ada di sistem existing.

**K-11 · Nov 2026 · Berlaku · Tim (Sprint 3)**
Surat BK dibuat **dari template** yang terisi otomatis dari data form, dengan **pratinjau**
sebelum dicetak. Surat yang sudah diterbitkan disimpan sebagai **arsip read-only**
(tidak bisa diubah/dihapus).

**K-12 · Nov 2026 · Berlaku · Definition of Done Mockup BK (Sprint 3)**
Data BK **tidak punya tombol hapus** (anti-delete). Unggah lampiran maksimal **5 MB**.

**K-13 · 30 Nov 2026 · Berlaku · Klien lewat SA (dicatat di `docs/api/daftar-endpoint.md`, pertanyaan terbuka no. 2)**
Pencatatan BK (pemanggilan, pendampingan, pengembalian, lampiran, surat) **hanya oleh
Guru BK** (role `bk`). Pemanggilan orang tua oleh wali kelas tidak dicatat di sistem.
Akses lihat diatur K-18: data BK hanya untuk Guru BK.

**K-14 · 30 Nov 2026 · Berlaku · Klien lewat SA (dicatat di `docs/api/daftar-endpoint.md`, pertanyaan terbuka no. 2); diperluas Sprint 5**
Setiap pengembalian siswa (sementara maupun permanen) **wajib disetujui Kepala Sekolah
di sistem**. Hanya role `kepala-sekolah` yang dapat menyetujui atau menolak; penolakan
wajib disertai catatan; keputusan tidak dapat diubah. Form pengajuan tidak memiliki tombol
Cetak Surat; surat pengembalian baru dapat diterbitkan setelah pengajuan disetujui.
Sprint 5: akun yang mengajukan **tidak boleh memutuskan** pengajuannya sendiri (PR #27).


**K-15 · 8 Des 2026 · Berlaku · Tim (menjawab T-01)**
Nomor surat BK **diisi manual oleh Guru BK**, tidak dibuat otomatis oleh sistem. Klien
menyatakan tidak ada ketentuan penomoran yang pasti, tetapi menurut tim nomor surat sekolah
tetap punya struktur sendiri, sehingga Guru BK yang menuliskannya.
- Isian nomor surat ada di form Pemanggilan dan Pengajuan Pengembalian, maksimal
  60 karakter.
- Nomor yang sudah dipakai tidak boleh dipakai lagi (409 "Nomor surat sudah dipakai").
- Nomor yang sudah masuk arsip tidak berubah; cetak ulang memakai nomor yang sama.
- Usulan penomoran otomatis 7 Des dibatalkan.

**K-16 · 3 Des 2026 · Berlaku · Tim (Sprint 5, PR #21)**
Siswa yang **dikembalikan permanen** (pengajuan disetujui Kepala Sekolah) berstatus
`dikembalikan` di rombel tahun ajaran aktif. Siswa tersebut **tidak tampil** di daftar
siswa aktif: Input Nilai, absensi, dan pencarian siswa BK. Datanya **tetap tersimpan**:
Data Siswa Tata Usaha, rekap, laporan, dan riwayat BK yang sudah tercatat tetap memuatnya.
Pengembalian sementara tidak mengubah status siswa.

**K-17 · 8 Des 2026 · Usulan (menunggu konfirmasi PM/klien) · Tim (Sprint 6)**
Surat BK ditandatangani **Guru BK** dan diketahui **Kepala Sekolah**. Nama dan **NIP**
keduanya terisi otomatis dari **hak akses** di Data Guru, bukan diketik manual:
Guru BK = akun yang membuat surat; Kepala Sekolah = satu-satunya akun aktif ber-role
`kepala-sekolah` yang terhubung ke Data Guru. Jika kepala sekolah atau Guru BK berganti,
cukup pindahkan hak aksesnya di Data Guru. Jika tidak ada atau ada lebih dari satu
Kepala Sekolah, nama dikosongkan dan pratinjau memberi peringatan (sistem tidak menebak).
Surat yang sudah diterbitkan tetap memakai nama dan NIP saat diterbitkan (arsip read-only).

**K-18 · 8 Des 2026 · Berlaku · Klien (sekolah), menjawab T-04**
Data BK **hanya untuk Guru BK**. Saat ditanya "apakah wali kelas bisa melihat data BK
siswa walinya?", sekolah menjawab "Tidak, Guru BK saja." Tim menegaskan bahwa Waka juga
tidak boleh melihat. Menu dan halaman BK tidak tampil untuk wali kelas dan Waka, dan semua
endpoint BK menjawab 403 untuk role `wali-kelas` dan `waka-sekolah`.
Pengecualian (asumsi tim, belum ditanyakan ke sekolah): Kepala Sekolah tetap bisa membuka
pengajuan pengembalian, lampirannya, dan profil siswa yang diajukan, karena harus
memutuskan pengajuan itu (K-14). Data BK lain (pemanggilan, pendampingan, arsip surat,
pencarian siswa) ditolak untuk Kepala Sekolah.

**K-19 · 7 Des 2026 · Berlaku · Tim (menjawab T-05; dulu ditulis K-17 di dokumen uji)**
Surat pengembalian siswa **hanya dapat diterbitkan setelah pengajuannya disetujui Kepala
Sekolah**. Penerbitan untuk pengajuan berstatus Diajukan atau Ditolak dijawab 409.

## PKL

**K-20 · Nov 2026 · Berlaku · PB-07 dropped**
**Sertifikat PKL tidak dibuat oleh sistem**: sertifikat diterbitkan langsung oleh instansi
tempat PKL. Menu sertifikat PKL dihapus dari desain.

**K-21 · Nov 2026 · Berlaku · Tim (Sprint 3)**
Riwayat perpindahan lokasi PKL mencatat tanggal, alasan, dan pihak penyetuju; data
perpindahan bersifat **permanen** (tidak bisa diubah/dihapus).

## Akun & Hak Akses

**K-30 · Nov 2026, diperbarui 3 Des 2026 · Berlaku · Klien/Tim**
Akun dibuat **oleh Tata Usaha** (halaman Data Guru). Satu akun **boleh memegang lebih
dari satu role**, sesuai sistem Tata Usaha yang sudah berjalan: guru yang memegang dua
jabatan (mis. Guru Mapel + Wali Kelas) cukup satu akun dengan dua hak akses, dipilih oleh
Tata Usaha. Akun admin awal dari `.env` memegang **semua role** dan dipakai untuk
menentukan siapa saja yang memegang Tata Usaha (lihat `docs/arsitektur.md`). Akun baru
wajib ganti password saat login pertama. Akun demo satu per role hanya untuk laptop
pengembang (`SEED_DEMO=true`), tidak di server sekolah.

**K-31 · Nov 2026 · Berlaku · Klien/Tim**
**Jadwal upacara** hanya bisa dikelola oleh **Tata Usaha**; role lain hanya melihat.

## Lingkup

**K-50 · 7 Des 2026 · Berlaku · Tim**
REQ-017 (penyederhanaan tampilan Absensi Siswa) **tidak dikerjakan**. Halaman Absensi
Siswa tetap seperti sistem existing. Bukti persetujuan klien dan dosen disimpan di Coda.

**K-51 · 8 Des 2026 · Berlaku · Tim (PM)**
PB-22 (data orang tua/wali dikelola Tata Usaha) **dibatalkan**. Data orang tua/wali siswa
dimasukkan manual oleh **Guru BK** langsung dari form BK
(`POST /api/student/bk/siswa/{id}/orang-tua`) dan hanya dipakai di modul BK (K-18). Tidak
ada halaman Tata Usaha untuk data orang tua. Aturan orang tua masuk ke PB-21 (AC-BK-09 s.d.
AC-BK-12).

## Database & Proses

**K-40 · 25 Nov 2026 · Berlaku · Tim (Sprint 3)**
`database/v2/` (PDM v2, PostgreSQL, 3NF) adalah **acuan bentuk tabel**. Arsip surat
read-only, audit log append-only, dicegah oleh trigger di database.

**K-41 · 26 Nov 2026 · Berlaku · Tim (Sprint 4)**
Sistem tetap berjalan di skema existing. Perubahan untuk Sprint 4 dibuat sebagai
**migration lanjutan per service** (idempoten) dengan definisi tabel mengikuti
`database/v2/`. Perpindahan penuh ke skema v2 dicicil di sprint berikutnya.

**K-42 · 26 Nov 2026 · Berlaku · PM**
Prioritas Sprint 4: **Input Nilai → BK → PKL** (urgensi akhir semester, kesiapan
kebutuhan, ketergantungan, risiko). API PKL dilanjutkan di Sprint 5.

**K-43 · 26 Nov 2026 · Berlaku · PM**
Tidak ada push langsung ke `main`. Semua perubahan lewat Pull Request; **hanya PM yang
melakukan merge**. Dilarang `git push --force`. Lihat `CONTRIBUTING.md`.

## Belum Diputuskan (T-xx)

Hal di bawah ini belum disepakati. Kode boleh memakai perilaku sementara, tetapi acceptance
criteria terkait tetap berstatus *Menunggu konfirmasi* sampai keputusannya ditulis sebagai K-xx.

| Kode | Pertanyaan | Perilaku sementara di kode | AC terkait | Ditanyakan ke |
|---|---|---|---|---|
| T-01 (sisa) | Siapa penandatangan surat BK di template | Usulan K-17: Guru BK dan Kepala Sekolah, nama dan NIP otomatis dari Data Guru; menunggu konfirmasi PM/klien | AC-08-01 | Tim + sekolah |
| T-07 | Apakah nomor surat wajib diisi sebelum surat dicetak | Boleh kosong; surat tercetak dengan nomor titik-titik | AC-08-08 | Tim |
| T-08 | Apakah surat pendampingan/pembinaan juga perlu nomor surat | Form pendampingan tidak punya isian nomor | AC-08-08 | Tim + Guru BK |
| – | Alur status pemanggilan dan kunci data berstatus Selesai (pemanggilan, pendampingan) | Alur Dijadwalkan → Hadir/Tidak Hadir/Dijadwal Ulang → Selesai; data Selesai tidak dapat diubah (409) | AC-01-05, AC-01-07, AC-02-06 | Tim + Guru BK |
| – | Satu pengajuan pengembalian aktif per siswa | Ditolak (409) bila masih ada pengajuan Diajukan/Disetujui | AC-03-04 | Tim + Guru BK |
| – | Guru boleh menghapus kolom penilaian harian | `DELETE /nilai/harian/{id}` tersedia | AC-05-07 | Tim + guru mapel |
| – | Konversi perilaku wajib berurutan A ≥ B ≥ C ≥ D ≥ E | Ditolak (400) bila tidak berurutan | AC-05-12 | Tim + guru mapel |
| – | Role yang boleh mencatat dan melihat perpindahan PKL | Catat: `vokasi`; lihat: `vokasi`, `kepala-sekolah`, `waka-sekolah` | AC-06-06 | SA / PM |
| – | Isi halaman Riwayat Input Nilai: ringkasan per siswa, atau rincian setiap perubahan (komponen, nilai lama, nilai baru, pengubah, waktu) | Ringkasan per siswa; rincian sudah tersimpan di tabel `riwayat_nilai` | AC-05-17 | Tim + guru mapel |
| – | Data apa yang dienkripsi di database (PB-17) | Belum ada enkripsi data selain password (scrypt) | AC-17-02 | Tim + dosen Kripto |

Catatan: T-02 dan T-03 dirujuk di rencana Sprint 4 tetapi isinya tidak tercatat di repo.
Tambahkan isinya atau tandai selesai.
