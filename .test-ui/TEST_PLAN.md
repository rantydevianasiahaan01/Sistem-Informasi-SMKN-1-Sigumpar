# Rencana Pengujian UI (Playwright Test Plan) — Sistem Informasi SMKN 1 Sigumpar

Dokumen ini berisi rencana pengujian antarmuka pengguna (*end-to-end UI testing*) menggunakan **Playwright** untuk seluruh modul dan peran pada aplikasi **Sistem Informasi SMKN 1 Sigumpar** (Laravel + Inertia.js + React + TypeScript).

## Konfigurasi Lingkungan Uji
- **Base URL**: `http://localhost:7101` (mengikuti `.env` `APP_PORT`)
- **Direktori Pengujian**: `.test-ui/`
- **Akun Demo** (`DemoUserSeeder`, password default: `Sigumpar#2026`):
  - `tu.demo` (Tata Usaha)
  - `kepsek.demo` (Kepala Sekolah)
  - `waka.demo` (Wakil Kepala Sekolah)
  - `guru.demo` (Guru Mata Pelajaran)
  - `walikelas.demo` (Wali Kelas)
  - `bk.demo` (Bimbingan Konseling)
  - `pramuka.demo` (Pembina Pramuka)
  - `vokasi.demo` (Vokasi)

---

## Daftar Test Suite & Test Case

### TS-01: Autentikasi, Profil, & Hak Akses Peran (`tests/01-auth-profile.spec.ts`)
| ID | Nama Test Case | Peran | Langkah Pengujian | Hasil yang Diharapkan |
|----|----------------|-------|-------------------|-----------------------|
| TC-01.1 | Render halaman Login & toggle password | Guest | Buka `/login`, klik tombol tampilkan/sembunyikan password | Form username & password tampil, tipe input berubah antara `password` dan `text` |
| TC-01.2 | Login dengan kredensial salah | Guest | Isi username/password salah, klik `Masuk` | Tetap di `/login` dan tampil pesan error |
| TC-01.3 | Login berhasil per peran & redirect ke Dashboard | `tu.demo` | Isi `tu.demo` + password benar, klik `Masuk` | Redirect ke `/`, tampil sidebar `#1C5891` dan menu Tata Usaha |
| TC-01.4 | Proteksi otorisasi lintas peran | `guru.demo` | Login sebagai `guru.demo`, navigasi langsung ke `/academic/tahun-ajaran` | Akses ditolak (status `403` / halaman error otorisasi) |
| TC-01.5 | Halaman Profil & aksi Logout | `tu.demo` | Buka `/profile`, verifikasi informasi akun, klik tombol Logout di sidebar | Informasi profil tampil lengkap; setelah logout kembali ke `/login` |

### TS-02: Dashboard, Sidebar, & Pengumuman (`tests/02-dashboard.spec.ts`)
| ID | Nama Test Case | Peran | Langkah Pengujian | Hasil yang Diharapkan |
|----|----------------|-------|-------------------|-----------------------|
| TC-02.1 | Tampilan ringkasan Dashboard & daftar pengumuman | `tu.demo` | Login ke `/`, periksa kartu info pengguna dan daftar pengumuman | Kartu profil dan daftar pengumuman tampil tanpa error konsol |
| TC-02.2 | Collapse/expand grup menu & penanda aktif | `vokasi.demo` | Login sebagai `vokasi.demo`, klik grup `Vokasi` -> `PKL` -> `Pelaporan Lokasi PKL` | Grup dan sub-grup terbuka serta item aktif ditandai |

### TS-03: Tata Usaha — Data Master Akademik (`tests/03-tu-master.spec.ts`)
| ID | Nama Test Case | Peran | Langkah Pengujian | Hasil yang Diharapkan |
|----|----------------|-------|-------------------|-----------------------|
| TC-03.1 | CRUD Tahun Ajaran dengan modal biru & hapus modal merah | `tu.demo` | Buka `/academic/tahun-ajaran`, klik `+ Tambah Tahun Ajaran`, isi label & simpan, klik Ubah, klik Hapus & konfirmasi | Data berhasil ditambah, diubah, dan dihapus; modal header biru/merah & footer abu-abu tampil |
| TC-03.2 | Data Kelas & bilah Impor Massal | `tu.demo` | Buka `/academic/kelas`, periksa tautan Template Excel/JSON, uji modal Tambah Kelas, Ubah, dan Hapus | Bilah impor massal dan CRUD modal berfungsi normal |
| TC-03.3 | Mata Pelajaran & bilah Impor Massal | `tu.demo` | Buka `/academic/mapel`, periksa template Excel/JSON, uji modal Tambah Mapel, Ubah, dan Hapus | Data mapel berhasil ditambah, diubah, dan dihapus |
| TC-03.4 | Data Guru, pencarian, & bilah Impor Massal | `tu.demo` | Buka `/academic/guru`, uji input pencarian, periksa template Excel/JSON, uji modal Tambah Guru, Ubah, dan Hapus | Filter pencarian & CRUD guru berjalan sesuai |
| TC-03.5 | Data Siswa, pencarian, & bilah Impor Massal | `tu.demo` | Buka `/academic/siswa`, uji input pencarian, periksa template Excel/JSON, uji modal Tambah Siswa, Ubah, dan Hapus | Filter pencarian & CRUD siswa berjalan sesuai |

### TS-04: Tata Usaha — Operasional & Jadwal (`tests/04-tu-operasional.spec.ts`)
| ID | Nama Test Case | Peran | Langkah Pengujian | Hasil yang Diharapkan |
|----|----------------|-------|-------------------|-----------------------|
| TC-04.1 | Pengumuman CRUD via modal | `tu.demo` | Buka `/academic/pengumuman`, tambah pengumuman baru, ubah, dan hapus | Pengumuman tersimpan, diperbarui, dan terhapus |
| TC-04.2 | Arsip Surat & `FileUploadField` di modal | `tu.demo` | Buka `/academic/arsip-surat`, klik tombol unggah | Modal tampil dengan tombol `Pilih File` yang jelas (bukan `Choose File` polos) |
| TC-04.3 | Jadwal Mengajar & Pengampu (Impor Excel & Modal) | `tu.demo` | Buka `/academic/jadwal`, verifikasi bilah impor `pengampu` & `jadwal`, buka modal Tambah Pengampu dan Tambah Jadwal | Kedua bilah impor dan kedua modal tampil dan dapat ditutup |
| TC-04.4 | Jadwal Piket (Impor Excel & Modal) | `tu.demo` | Buka `/academic/piket`, verifikasi bilah impor Excel/JSON, buka modal Tambah Jadwal Piket | Bilah impor & modal piket berfungsi |
| TC-04.5 | Jadwal Upacara via modal | `tu.demo` | Buka `/academic/upacara`, buka modal Tambah Jadwal Upacara | Modal tampil dengan header biru dan footer abu-abu |

### TS-05: Guru Mata Pelajaran (`tests/05-guru-mapel.spec.ts`)
| ID | Nama Test Case | Peran | Langkah Pengujian | Hasil yang Diharapkan |
|----|----------------|-------|-------------------|-----------------------|
| TC-05.1 | Input Nilai Siswa (Impor Excel/JSON & Modal Input) | `guru.demo` | Buka `/input-nilai`, cek bilah impor massal Excel/JSON, klik `Input` pada siswa, isi nilai & simpan | Modal nilai terbuka, nilai tersimpan & skor akhir terhitung |
| TC-05.2 | Bobot Penilaian & Konversi Perilaku | `guru.demo` | Klik tab `Bobot & Konversi Perilaku`, ubah nilai bobot/konversi & simpan | Pesan sukses tampil |
| TC-05.3 | Penilaian Harian (Modal & Impor Excel/JSON) | `guru.demo` | Klik tab `Penilaian Harian`, cek bilah impor massal Excel/JSON, klik `Tambah Penilaian Harian`, isi modal & simpan | Modal penilaian harian terbuka dan data tersimpan di riwayat |
| TC-05.4 | Absensi Siswa, Absensi Guru, & Perangkat Pembelajaran | `guru.demo` | Buka `/absensi-siswa`, `/absensi-guru`, `/perangkat-pembelajaran` | Ketiga halaman tampil tanpa error |

### TS-06: Wali Kelas (`tests/06-wali-kelas.spec.ts`)
| ID | Nama Test Case | Peran | Langkah Pengujian | Hasil yang Diharapkan |
|----|----------------|-------|-------------------|-----------------------|
| TC-06.1 | Presensi Harian Kelas (Modal & Impor Excel/JSON) | `walikelas.demo` | Buka `/wali/absensi-siswa`, cek bilah impor massal, klik `Catat Presensi Harian`, ubah status & simpan | Modal presensi terbuka, perubahan tersimpan ke tabel |
| TC-06.2 | Rekap Nilai Kelas Perwalian | `walikelas.demo` | Buka `/wali/rekap-nilai` | Tabel rekap nilai tampil |
| TC-06.3 | Parenting, Kebersihan Kelas, & Refleksi | `walikelas.demo` | Buka `/wali/parenting`, `/wali/kebersihan-kelas`, `/wali/refleksi` dan cek tombol/modal tambah | Seluruh halaman & modal tambah tampil |

### TS-07: Bimbingan Konseling (`tests/07-bk.spec.ts`)
| ID | Nama Test Case | Peran | Langkah Pengujian | Hasil yang Diharapkan |
|----|----------------|-------|-------------------|-----------------------|
| TC-07.1 | Pemanggilan Orang Tua | `bk.demo` | Buka `/bk/pemanggilan` | Halaman & daftar pemanggilan tampil |
| TC-07.2 | Pendampingan & Pembinaan Orang Tua | `bk.demo` | Buka `/bk/pendampingan` | Halaman & daftar pendampingan tampil |
| TC-07.3 | Pengembalian Siswa ke Orang Tua | `bk.demo` | Buka `/bk/pengembalian` | Halaman & form pengajuan pengembalian tampil |

### TS-08: Pembina Pramuka (`tests/08-pramuka.spec.ts`)
| ID | Nama Test Case | Peran | Langkah Pengujian | Hasil yang Diharapkan |
|----|----------------|-------|-------------------|-----------------------|
| TC-08.1 | Absensi Pramuka | `pramuka.demo` | Buka `/vocational/absensi` | Daftar siswa/regu & tombol simpan tampil |
| TC-08.2 | Silabus & Laporan Kegiatan Pramuka via modal | `pramuka.demo` | Buka `/pramuka/silabus` dan `/pramuka/laporan`, buka modal tambah | Modal tambah silabus & laporan tampil |

### TS-09: Koordinator Vokasi — PKL & UKK (`tests/09-vokasi.spec.ts`)
| ID | Nama Test Case | Peran | Langkah Pengujian | Hasil yang Diharapkan |
|----|----------------|-------|-------------------|-----------------------|
| TC-09.1 | Seluruh menu PKL | `vokasi.demo` | Buka `/vokasi/lokasi-pkl`, `/vokasi/progres-pkl`, `/vokasi/nilai-pkl`, `/vokasi/perpindahan-pkl` | Keempat halaman PKL tampil tanpa error |
| TC-09.2 | Seluruh menu UKK | `vokasi.demo` | Buka `/vokasi/soal-ukk`, `/vokasi/progres-ukk`, `/vokasi/nilai-ukk`, `/vokasi/sertifikat-ukk` | Keempat halaman UKK tampil tanpa error |

### TS-10: Kepala Sekolah & Wakil Kepala Sekolah (`tests/10-kepsek-waka.spec.ts`)
| ID | Nama Test Case | Peran | Langkah Pengujian | Hasil yang Diharapkan |
|----|----------------|-------|-------------------|-----------------------|
| TC-10.1 | Evaluasi Kinerja Guru (Impor Excel, Modal Tambah/Ubah/Hapus) | `kepsek.demo` | Buka `/kepsek/evaluasi-kinerja`, cek bilah impor massal, tambah evaluasi via modal (dengan 5 label bobot & estimasi skor), ubah evaluasi, dan hapus evaluasi | Seluruh siklus CRUD modal & bilah impor berjalan normal |
| TC-10.2 | Menu monitoring Kepala Sekolah lainnya | `kepsek.demo` | Buka `/kepsek/absensi-guru`, `/kepsek/absensi-siswa`, `/kepsek/perangkat-ajar`, `/kepsek/pkl`, `/kepsek/ukk`, `/kepsek/persetujuan-pengembalian`, `/kepsek/rekap-nilai-final` | Seluruh halaman tampil tanpa error |
| TC-10.3 | Waka Kurikulum & Supervisi Guru (2 Tab + Modal CRUD) | `waka.demo` | Buka `/waka/kurikulum`, tambah/ubah/hapus pada tab `Program Kerja`, pindah ke tab `Supervisi Guru`, tambah/ubah/hapus supervisi | Kedua tab dan tombol `Ubah` & `Hapus` berfungsi pada masing-masing tab |
| TC-10.4 | Menu monitoring Waka Sekolah lainnya | `waka.demo` | Buka `/waka/jadwal`, `/waka/absensi-guru`, `/waka/perangkat`, `/waka/parenting` | Seluruh halaman tampil tanpa error |


---

## Pemetaan dengan Dokumen Uji Resmi `.docs/testing-plans.xlsx` (`QA-TC-001`)

| Test Suite Playwright | Pemetaan Sheet `TC_Web` / `TC_Sistem_Internal` | Kebutuhan RTM Terkait |
|-----------------------|------------------------------------------------|-----------------------|
| `TS-01` (`01-auth-profile.spec.ts`) | `TC-16-01a` s.d. `TC-16-05a`, `TC-S6-HA-01` s.d. `TC-S6-HA-04` | `NFR-01`, `NFR-02` |
| `TS-02` (`02-dashboard.spec.ts`) | `TC-16-03a`, navigasi sidebar & breadcrumb | `NFR-02` |
| `TS-03` & `TS-04` (`03-tu-master`, `04-tu-operasional`) | Master Akademik, `TC-08-03a` (Arsip), Jadwal & Piket | `NFR-04` |
| `TS-05` (`05-guru-mapel.spec.ts`) | `TC-05-*` (Input Nilai, Harian, Bobot, Konversi Perilaku) | `REQ-001`, `REQ-002`, `REQ-004`, `REQ-005` |
| `TS-06` (`06-wali-kelas.spec.ts`) | `TC-05-19a` (Rekap Nilai), Presensi Harian, Parenting, Kebersihan, Refleksi | `REQ-001`, `REQ-005` |
| `TS-07` (`07-bk.spec.ts`) | `TC-01-*` (Pemanggilan), `TC-02-*` (Pendampingan), `TC-03-*` (Pengembalian), `TC-BK-*` | `REQ-009` s.d. `REQ-016` |
| `TS-08` & `TS-09` (`08-pramuka`, `09-vokasi`) | `TC-06-01a` s.d. `TC-06-08a` (Riwayat & Perpindahan PKL), UKK, Pramuka | `REQ-007` |
| `TS-10` (`10-kepsek-waka.spec.ts`) | `TC-09-01a` s.d. `TC-09-11a` (Persetujuan Kepsek), Evaluasi Kinerja, Kurikulum & Supervisi | `REQ-013`, `REQ-016`, `NFR-02` |
