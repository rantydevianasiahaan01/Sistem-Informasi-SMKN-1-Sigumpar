# Petakan Fitur — Legacy → Laravel + Inertia

Pemetaan menyeluruh dari kode lama di `_legacy_source/` ke task migrasi.
Gunanya: memastikan **tidak ada fitur yang hilang** dalam migrasi.

## 1. Ringkasan Service

| Service lama | Port | Prefix API | Endpoint | Modul target | Task |
| --- | --- | --- | ---: | --- | --- |
| `auth-service` | 3005 | `/api/auth` | 13 | Autentikasi & Akun | M2 |
| `academic-service` | 3003 | `/api/academic` | 66 | Academic (TU) | M3 |
| `learning-service` | 3006 | `/api/learning` | 9 | Learning | M4 |
| `student-service` | 3008 | `/api/student` | 68 | Nilai, Wali Kelas, BK | M5–M7 |
| `vocational-service` | 3007 | `/api/vocational` | 45 | Pramuka, PKL, UKK | M8 |
| `asset-service` | — | — | 0 | **Tidak dipakai** | — |
| **Total** | | | **201** | | |

> `asset-service` tidak terdaftar di `docker-compose.yml` maupun `nginx.conf`
> (lihat `../docs/struktur-repo.md`). **Tidak dimigrasikan** — catat di M10-01.

## 2. auth-service → M2

| Endpoint lama | Task | Catatan |
| --- | --- | --- |
| `POST /login` | M2-04, M2-05 | JWT → session cookie; bridge scrypt |
| `POST /refresh` | — | Dihapus (session cookie tak perlu refresh) |
| `POST /logout` | M2-04 | Invalidasi session |
| `GET /verify` | — | Dihapus (middleware Laravel) |
| `GET /` (daftar user) | M2-04, M3-04 | Dipindah ke halaman Data Guru |
| `GET /me` | M2-08 | Props Inertia `auth.user` |
| `GET /users/search` | M3-04 | Pencarian guru |
| `POST /me/foto` | M2-08 | Upload foto profil |
| `DELETE /me/foto` | M2-08 | Hapus foto profil |
| `POST /change-password` | M2-04 | Wajib ganti password bila `harus_ganti_password` |
| `POST /users` | M3-04 | Akun dibuat TU (trigger `cek_pembuat_akun`) |
| `PATCH /users/:id` | M2-04, M3-04 | Peran admin tak bisa diubah (lihat `docs/arsitektur.md`) |
| `POST /users/:id/reset-password` | M3-04 | Reset password guru |

Berkas: `auth-service/src/{controllers/authController.js, services/{kunci,sandi,token}.js, middleware/auth.js, config/seed.js}`

## 3. academic-service → M3

| Endpoint lama | Task | Tabel target |
| --- | --- | --- |
| `GET/POST/PUT/DELETE /kelas` | M3-02 | `kelas`, `kelas_tahun_ajaran` |
| `GET /kelas/wali/:waliId` | M3-02 | `kelas_tahun_ajaran.wali_kelas_guru_id` |
| `GET/POST/PUT/DELETE /siswa` | M3-03 | `siswa`, `siswa_kelas_tahun_ajaran` |
| `POST /siswa/assign-kelas` | M3-03 | `siswa_kelas_tahun_ajaran` |
| `GET /siswa/:id/riwayat-kelas` | M3-03 | `siswa_kelas_tahun_ajaran` |
| `GET/POST/PUT/DELETE /tahun-ajaran` | M3-01 | `tahun_ajaran` |
| `GET /tahun-ajaran/aktif` | M3-01 | `tahun_ajaran` (is_active) |
| `PUT /tahun-ajaran/:id/aktifkan` | M3-01 | Nonaktifkan yang lama dulu |
| `GET/POST /kelas-tahun-ajaran` | M3-02 | `kelas_tahun_ajaran` |
| `GET /guru`, `GET /guru/search` | M3-04 | `guru` |
| `GET/POST/PUT/DELETE /guru` | M3-04 | `guru` |
| `GET/POST/PUT/DELETE /pengumuman` | M3-10 | `pengumuman` |
| `GET/POST/PUT/DELETE /arsip-surat` | M3-11 | `arsip_surat` (**read-only**) |
| `GET /arsip-surat/:id/preview` | M3-11 | `arsip_surat` |
| `GET/POST/PUT/DELETE /mapel` | M3-05 | `mata_pelajaran` |
| `GET /mapel/guru/:guruId` | M3-06 | `pengampu` |
| `GET/POST/PUT/DELETE /jadwal` | M3-07 | `jadwal_mengajar` |
| `GET/POST/PUT/DELETE /piket` | M3-08 | `jadwal_piket` |
| `GET/POST/PUT/DELETE /upacara` | M3-09 | `jadwal_upacara` (**TU saja**, K-31) |
| `GET/POST/PUT/DELETE /wakil/supervisi` | M3-12 | `supervisi_guru` |
| `GET/POST/PUT/DELETE /wakil/program-kerja` | M3-13 | `program_kerja` |
| `GET/POST/PUT/DELETE /wakil/perangkat-guru` | M3-14 | `perangkat_guru` |
| `GET/POST/PUT/DELETE /wakil/perangkat` | M3-14 | `perangkat_pembelajaran` (M4-03) |

## 4. learning-service → M4

| Endpoint lama | Task | Tabel target |
| --- | --- | --- |
| `GET/POST /absensi-guru`, `GET/PUT/DELETE /absensi-guru/:id` | M4-01 | `absensi_guru` (`guru_id`, bukan `user_id`) |
| `GET/POST /catatan-mengajar`, `GET/PUT/DELETE /catatan-mengajar/:id` | M4-02 | `catatan_mengajar` (`pengampu_id`) |
| `GET/POST/PUT/DELETE /evaluasi-guru` | M4-06 | `evaluasi_guru` (5 kolom aspek) |
| `GET /evaluasi-guru/guru-mapel` | M4-06 | `pengampu` |
| `GET/POST /perangkat` | M4-03 | `perangkat_pembelajaran` |
| `GET /perangkat/:id/download`, `GET /perangkat/:id/view` | M4-03 | |
| `DELETE /perangkat/:id` | M4-03 | |
| `PUT /perangkat/:id/review` | M4-04 | `review_perangkat` |
| `PUT /perangkat/:id/review-kepsek` | M4-04 | `review_perangkat.peran_reviewer` |
| `PUT /perangkat/:id/review-wakasek` | M4-04 | `review_perangkat.peran_reviewer` |
| `GET /perangkat/:id/riwayat-review` | M4-05 | |
| `GET /perangkat/:id/versi` | M4-05 | `perangkat_pembelajaran.parent_id` |

## 5. student-service → M5, M6, M7

### 5a. Input Nilai → M5

| Endpoint lama | Task | Tabel target |
| --- | --- | --- |
| `GET /nilai/pengampu` | M5-01 | `pengampu` |
| `GET /nilai/pengampu/:mapel_id` | M5-02 | `nilai_siswa` + `v_nilai_akhir` |
| `PUT /nilai/pengampu/:mapel_id` | M5-03 | `nilai_siswa` + `riwayat_nilai` |
| `PUT /nilai/pengampu/:mapel_id/bobot` | M5-05 | `bobot_nilai` (total 100, K-03) |
| `PUT /nilai/pengampu/:mapel_id/konversi-perilaku` | M5-06 | `konversi_perilaku` (K-04) |
| `GET /nilai/pengampu/:mapel_id/riwayat` | M5-08 | `riwayat_nilai` |
| `GET/POST /nilai/pengampu/:mapel_id/harian` | M5-07 | `penilaian_harian` (K-01) |
| `GET/PUT/DELETE /nilai/harian/:id` | M5-07 | `penilaian_harian` + `nilai_harian` |
| `GET /nilai/assignments` | M5-01 | `pengampu` |
| `GET /nilai/siswa` | M5-02 | `siswa` |
| `GET /nilai`, `POST /nilai` | M5-03 | `nilai_siswa` |
| `GET /rekap-nilai` | M7-02 | `v_nilai_akhir` |

### 5b. BK → M6

| Endpoint lama | Task | Tabel target |
| --- | --- | --- |
| `GET /bk/siswa` | M6-02 | `siswa` + `siswa_kelas_tahun_ajaran` |
| `GET /bk/siswa/:id` | M6-03 | `siswa`, `orang_tua` |
| `POST /bk/siswa/:id/orang-tua` | M6-04 | `orang_tua` (K-51) |
| `GET/POST /bk/pemanggilan`, `GET/PUT /bk/pemanggilan/:id` | M6-05 | `pemanggilan_ortu` |
| `GET/POST /bk/pendampingan`, `GET/PUT /bk/pendampingan/:id` | M6-06 | `pendampingan_ortu` |
| `GET/POST /bk/pengembalian`, `GET/PUT /bk/pengembalian/:id` | M6-07 | `pengembalian_siswa` |
| `GET /bk/pengembalian/:id/riwayat` | M6-07 | `audit_log` |
| `POST /bk/pengembalian/:id/keputusan` | M6-08 | `pengembalian_siswa.diputuskan_oleh` (K-14) |
| `POST /bk/pengembalian/:id/selesai` | M6-08 | `status = selesai` |
| `GET/POST /bk/lampiran`, `GET /bk/lampiran/:id` | M6-09 | `lampiran_bk` (maks 5 MB, K-12) |
| `GET /bk/surat/pratinjau` | M6-10 | Tidak menyimpan |
| `GET/POST /bk/surat`, `GET /bk/surat/:id` | M6-10 | `arsip_surat` (read-only) |

### 5c. Wali Kelas & Absensi → M7

| Endpoint lama | Task | Tabel target |
| --- | --- | --- |
| `GET/POST/PUT/DELETE /kebersihan` | M7-04 | `kebersihan_kelas` (5 kolom aspek) |
| `GET/POST/PUT/DELETE /parenting` | M7-03 | `catatan_parenting` |
| `GET/POST/PUT/DELETE /refleksi` | M7-05 | `refleksi_wali_kelas` |
| `GET/POST/PUT/DELETE /surat-panggilan` | M6-05 | `pemanggilan_ortu` (menggantikan tabel lama) |
| `GET /rekap-kehadiran/kelas` | M7-01 | `kelas_tahun_ajaran` |
| `GET /rekap-kehadiran/siswa` | M7-01 | `presensi_harian` |
| `GET/POST /rekap-kehadiran` | M7-01 | `presensi_harian` |
| `GET /absensi-mapel/jadwal` | M7-06 | `jadwal_mengajar` |
| `GET /absensi-mapel/assignments` | M7-06 | `pengampu` |
| `GET /absensi-mapel/siswa` | M7-06 | `siswa` |
| `GET/POST /absensi-mapel` | M7-06 | `absensi_siswa` |
| `GET /absensi-mapel/rekap` | M7-06 | `absensi_siswa` |
| `GET /kepala-sekolah/rekap-absensi` | M9-02 | `absensi_siswa` |

## 6. vocational-service → M8

| Endpoint lama | Task | Tabel target |
| --- | --- | --- |
| `GET/POST /absensi`, `GET /absensi/rekap` | M8-01 | `kegiatan_pramuka` + `absensi_pramuka` |
| `GET/POST /silabus`, `GET /silabus/:id/view|download`, `DELETE /silabus/:id` | M8-02 | `silabus_pramuka` |
| `GET/POST /laporan-kegiatan`, `GET /laporan-kegiatan/:id/view|download`, `DELETE` | M8-03 | `laporan_pramuka` |
| `GET /siswa`, `GET /kelas` | M8-04, M8-05 | `siswa`, `kelas_tahun_ajaran` |
| `GET/POST /pkl/lokasi`, `PUT/DELETE /pkl/lokasi/:id` | M8-05, M8-06 | `perusahaan_pkl` + `penempatan_pkl` |
| `GET/POST /pkl/perpindahan` | M8-07 | `perpindahan_pkl` (permanen, K-21) |
| `GET/POST /pkl/progres`, `PUT/DELETE /pkl/progres/:id` | M8-09 | `laporan_progres_pkl` |
| `GET/POST /pkl/nilai`, `DELETE /pkl/nilai/:id` | M8-10 | `nilai_pkl` + `pengaturan_pkl` |
| `GET/POST /ukk/progres`, `DELETE /ukk/progres/:id` | M8-12 | `progres_ukk` |
| `GET/PUT /ukk/bobot` | M8-12 | `pengaturan_ukk` |
| `GET/POST /ukk/nilai`, `DELETE /ukk/nilai/:id` | M8-12 | `nilai_ukk` |
| `GET/POST /ukk/soal`, `GET /ukk/soal/:id/view|download` | M8-11 | `soal_ukk` |
| `GET/POST /ukk/sertifikat`, `GET /ukk/sertifikat/:id/view|download`, `DELETE` | M8-12 | `sertifikat_ukk` |

## 7. Halaman Frontend Legacy → Task

### Halaman aktif (terpasang di routing)

| Halaman legacy | Task |
| --- | --- |
| `LoginPage.jsx` | M2-09 |
| `profile/ProfilePage.jsx` | M2-08 |
| `dashboard/Dashboard.jsx`, `DetailPengumuman.jsx` | M9-01, M3-10 |
| `tata-usaha/tahun-ajaran/` | M3-01 |
| `tata-usaha/kelas/` | M3-02 |
| `tata-usaha/siswa/` | M3-03 |
| `tata-usaha/guru/` | M3-04 |
| `tata-usaha/mapel/` | M3-05 |
| `tata-usaha/jadwal/` | M3-07 |
| `tata-usaha/piket/` | M3-08 |
| `tata-usaha/upacara/` | M3-09 |
| `tata-usaha/pengumuman/` | M3-10 |
| `tata-usaha/arsip-surat/` | M3-11 |
| `guru-mapel/input-nilai/` (6 file) | M5-01..M5-08 |
| `guru-mapel/absensi-siswa/` | M7-06 |
| `guru-mapel/AbsensiGuruPage.jsx` | M4-01 |
| `guru-mapel/perangkat/` | M4-03 |
| `wali-kelas/PresensiKelasPage.jsx` | M7-01 |
| `wali-kelas/RekapNilaiPage.jsx` | M7-02 |
| `wali-kelas/ParentingPage.jsx` | M7-03 |
| `wali-kelas/KebersihanKelasPage.jsx` | M7-04 |
| `wali-kelas/RefleksiPage.jsx` | M7-05 |
| `bk/` (12 file) | M6-02..M6-10 |
| `kepala-sekolah/` (9 file) | M9-02..M9-07 |
| `waka-sekolah/` (5 file) | M9-08 |
| `wakil-kepala-sekolah/` | M3-12..M3-14, M9-08 |
| `pramuka/` (4 file aktif) | M8-01..M8-03 |
| `vokasi/` (8 file) | M8-05..M8-12 |

### Halaman **belum** terpasang di routing (finding di `../docs/struktur-repo.md`)

| Halaman legacy | Keputusan | Task |
| --- | --- | --- |
| `wakil-kepala-sekolah/perangkat-pembelajaran/` (3 file) | Pasang ke routing | M3-14, M4-03 |
| `wakil-kepala-sekolah/program-kerja/` (2 file) | Pasang ke routing | M3-13 |
| `wakil-kepala-sekolah/supervisi/` (2 file) | Pasang ke routing | M3-12 |
| `wakil-kepala-sekolah/WakakurLaporanPage.jsx` | Tanya pemilik | M10-05 |
| `pramuka/regu/ReguPage.jsx` | Pasang ke routing | M8-04 |
| `pramuka/anggota_regu/AnggotaReguPage.jsx` | Pasang ke routing | M8-04 |
| `kepala-sekolah/KepsekDashboardPage.jsx` | Gabung ke dashboard | M9-01 |

### Sisa scaffold (kode mati — **tidak dimigrasikan**)

| Berkas legacy | Alasan | Task |
| --- | --- | --- |
| `pages/Dashboard.jsx` | Digantikan `pages/dashboard/Dashboard.jsx` | M10-05 |
| `components/layout/AppShell.jsx` | Digantikan layout Inertia | M10-05 |
| `pages/UsersPage.jsx`, `hooks/useUsers.js`, `components/users/UserForm.jsx` | Digantikan halaman Data Guru | M10-05 |
| `pages/TodosPage.jsx`, `hooks/useTodos.js`, `api/todosApi.js` | Rute `/api/todos` tidak ada; `asset-service` tak jalan | M10-01 |
| `components/role/RolePage.jsx`, `components/ui/{Badge,Modal}.jsx` | Digantikan komponen Inertia | M10-05 |
| `api/{absensiSiswaApi,guruApi,wakilKepsekApi}.js` | Digantikan repository | M10-05 |
| `hooks/useTeacherAttendance.js`, `utils/fileUtils.js` | Tanpa pemakai | M10-05 |
| `backend/asset-service/` | Tak terdaftar di compose/nginx | M10-01 |
| `backend/student-service/src/middleware/upload.js` | Tak pernah di-require | M10-01 |

## 8. Aturan Bisnis yang Harus Dijaga

Semua aturan berikut berasal dari `../konteks_ai/docs/keputusan.md` dan **tidak
berubah** karena migrasi.

| Kode | Aturan | Task impacted |
| --- | --- | --- |
| K-01 | Penilaian harian sistem tambah (0..n); kolom Harian = rata-rata | M5-07 |
| K-02 | Komponen kosong = NULL, tampil "–", tidak dihitung 0 | M5-02, M5-04 |
| K-03 | Total bobot wajib 100 | M5-05 |
| K-04 | Perilaku A–E; nilai angka diisi guru; dihitung bila 5 konversi terisi | M5-06 |
| K-05 | Riwayat nilai sudah ada | M5-08 |
| K-10 | Role baru `bk` | M6 |
| K-11 | Surat BK dari template + pratinjau; arsip read-only | M6-10 |
| K-12 | Data BK anti-hapus; lampiran maks 5 MB | M6-09 |
| K-13 | Pencatatan BK hanya Guru BK | M6-01 |
| K-14 | Pengembalian wajib disetujui Kepsek; tak bisa diputuskan pengaju | M6-08, M9-07 |
| K-15 | Nomor surat manual, maks 60, unik | M6-10 |
| K-16 | Siswa dikembalikan permanen tak tampil di daftar aktif | M6-02, M3-03 |
| K-17 | Penandatangan surat BK (menunggu konfirmasi) | M6-10 |
| K-18 | Data BK hanya Guru BK; Kepsek terbatas | M6-01 |
| K-19 | Surat pengembalian hanya terbit setelah disetujui | M6-10 |
| K-20 | Sertifikat PKL tidak dibuat sistem | — (tidak ada di target) |
| K-21 | Perpindahan PKL permanen | M8-07 |
| K-30 | Akun dibuat TU; 1 akun boleh >1 role | M2-01, M3-04 |
| K-31 | Jadwal upacara hanya TU | M3-09 |
| K-40 | PDM v2 acuan bentuk tabel | M1 |
| K-41 | Sistem tetap jalan di skema existing → **berlaku untuk sistem lama** | — |
| K-42 | Prioritas: Input Nilai → BK → PKL | Urutan M5 → M6 → M8 |
| K-43 | Semua perubahan lewat PR; PM merge | Alur kerja |
| K-50 | REQ-017 tidak dikerjakan | M7-06 |
| K-51 | Orang tua dikelola Guru BK | M6-04 |

## 9. Aturan Keamanan File

Dari `../docs/penyimpanan-file.md` — wajib diimplementasikan di
`app/Infrastructure/Files/`:

1. Ekstensi dari **MIME** (peta sendiri), bukan nama berkas kiriman.
2. Nama berkas = **UUID** + prefiks.
3. Hanya sajikan berkas milik modul sendiri.
4. Di luar gambar & PDF → `Content-Disposition: attachment` + `nosniff`.
5. Batas ukuran: BK 5 MB; parenting/kebersihan/silabus/laporan/soal/sertifikat 5 MB.

## 10. Checklist "Tidak Ada Fitur yang Hilang"

Sebelum M10-01 (hapus `_legacy_source/`), verifikasi:

- [ ] Semua 201 endpoint legacy punya task (tabel §2–§6)
- [ ] Semua 101 halaman legacy punya task (tabel §7)
- [ ] Semua 65 tabel PDM v2 punya migration (M1-03..M1-07)
- [ ] Semua K-xx & T-xx tercatat di §8
- [ ] Semua halaman yang tak terpasang routing diputuskan (M10-05)
- [ ] 5 aturan keamanan file diterapkan (§9)
- [ ] `asset-service` & kode mati dihapus dengan persetujuan pemilik (M10-01)
