# Dokumentasi Migrasi — Sistem Informasi SMKN 1 Sigumpar

Folder ini berisi **rencana dan catatan migrasi** dari sistem lama
(Node.js + Express microservices + React SPA di `_legacy_source/`) ke
**Laravel 13 + Inertia.js v3 + React 19 + TypeScript**.

| Dokumen | Isi |
| --- | --- |
| [daftar-tugas-migrasi.md](daftar-tugas-migrasi.md) | **Daftar tugas utama** — phases M0–M10, status, syarat selesai |
| [arsitektur-target.md](arsitektur-target.md) | Arsitektur target, Clean Architecture, struktur folder, alur data |
| [petakan-fitur.md](petakan-fitur.md) | Pemetaan fitur lama → tugas baru (endpoint, halaman, tabel) |
| [standar-kualitas.md](standar-kualitas.md) | Aturan TDD, coverage 100%, konvensi kode, Definition of Done |

## Cara memakai daftar tugas

1. **Ambil satu task** dari daftar yang berstatus `Belum`.
2. Kerjakan dengan siklus **TDD**: tulis uji yang gagal → tulis kode minimum
   agar lulus → refactor. Lihat [standar-kualitas.md](standar-kualitas.md).
3. Saat task **selesai**, perbarui **langsung** `daftar-tugas-migrasi.md`:
   ubah penanda `- [ ]` menjadi `- [x]`, isi kolom **Evidence** dengan
   tautan PR/commit dan angka coverage.
4. Update [pemapetan-fitur.md](pemapetan-fitur.md) bila ada fitur lama yang
   ditemukan tidak terpakai atau berubah artinya.

### Status

| Penanda | Arti |
| --- | --- |
| `- [ ]` | **Belum** — belum dikerjakan |
| `- [~]` | **Sedang** — sedang dikerjakan (tulis nama PIC dalam kurung) |
| `- [x]` | **Selesai** — lulus uji, coverage 100%, sudah di-*merge* |
| `- [!]` | **Ditunda** — tidak jadi dikerjakan; tulis alasannya |

> [!IMPORTANT]
> Daftar tugas ini adalah **sumber kebenaran** status migrasi. Setiap fitur
> yang selesai di migrasi **wajib** updating file ini di PR yang sama.

## Ringkasan status

| Phase | Nama | Status | Selesai |
| --- | --- | --- | --- |
| M0 | Fondasi & Perkakas | **Selesai** | 8/8 |
| M1 | Skema Database | Belum | 0/9 |
| M2 | Autentikasi, Peran & Akun | Belum | 0/9 |
| M3 | Modul Academic (Tata Usaha) | Belum | 0/14 |
| M4 | Modul Learning | Belum | 0/6 |
| M5 | Modul Nilai | Belum | 0/8 |
| M6 | Modul BK | Belum | 0/10 |
| M7 | Modul Wali Kelas | Belum | 0/6 |
| M8 | Modul Vocational | Belum | 0/12 |
| M9 | Modul Waka & Kepala Sekolah | Belum | 0/8 |
| M10 | Penyelarasan & Penutupan | Belum | 0/8 |
| | **Total** | | **8/98** |

## Sumber kebenaran aturan bisnis

Aturan bisnis **tidak** diubah oleh migrasi. Sumbernya berurutan:

1. [`konteks_ai/docs/keputusan.md`](../konteks_ai/docs/keputusan.md) — keputusan K-xx (menang)
2. [`docs/api/`](../docs/api) — kontrak API
3. [`database/v2/`](../database/v2) — bentuk tabel target (PDM v2, 3NF)

Bila ketiganya bertentangan, **berhenti dan tanyakan** ke PM — jangan menebak.
