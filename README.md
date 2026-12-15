# Sistem Informasi Akademik SMK N1 Sigumpar

Aplikasi web untuk pengelolaan akademik SMK N1 Sigumpar: data kelas dan siswa,
jadwal, nilai, absensi guru dan siswa, perangkat pembelajaran, bimbingan
konseling (BK), kegiatan pramuka, PKL, serta UKK.

**Stack:** Laravel 13 (PHP 8.4) dengan Inertia.js, React 19 + TypeScript + Vite +
Tailwind CSS 4 (frontend), PostgreSQL 16, Docker Compose untuk orkestrasi.
Aplikasi berjalan sebagai **satu aplikasi Laravel (monolith)**: login memakai
sesi Laravel, hak akses diatur lewat peran (middleware `role:`), dan halaman
dirender lewat Inertia. Struktur `app/` mengikuti Clean Architecture
(Presentation, Application, Domain, Infrastructure), lihat [`app/README.md`](app/README.md).

## Jalankan dengan Docker

```bash
docker compose up -d --build
```

Compose menjalankan container `app` (Laravel) dan `caddy` sebagai reverse proxy
HTTP di depannya. Port `app` hanya dibuka di jaringan internal Docker, sedangkan
`caddy` yang diekspos ke host lewat `APP_PORT`. PostgreSQL **tidak** dibuat
di dalam Compose; aplikasi terhubung ke database eksternal memakai `DB_*` dari
`.env` (default `host.docker.internal:5432` lewat `extra_hosts`).
Saat `app` mulai, `docker/entrypoint.sh` otomatis menunggu database, membuat
tabel (`.delcom-models`, `db:sync`), mengisi data master (`db:seed`), lalu
membuat akun demo (`DemoUserSeeder`).

| Alamat | Keterangan |
| --- | --- |
| http://localhost:7101 | Aplikasi lewat Caddy (halaman login di `/login`) |

Caddy hanya melayani HTTP di dalam container (`docker/caddy/Caddyfile`); TLS
diterminasi oleh reverse proxy host (mis. Nginx `delcom-deployment`).
Port publik (Caddy) bisa diubah lewat `APP_PORT`, sedangkan koneksi database lewat
`DB_HOST_DOCKER` (default `host.docker.internal`), `DB_PORT`, `DB_DATABASE`,
`DB_USERNAME`, dan `DB_PASSWORD`.
Matikan seed otomatis dengan `AUTO_SEED=false` dan akun demo dengan `SEED_DEMO=false`.

### Akun demo

Password semua akun demo: `Sigumpar#2026`

| Username | Peran |
| --- | --- |
| `tu.demo` | Tata Usaha |
| `kepsek.demo` | Kepala Sekolah |
| `waka.demo` | Wakil Kepala Sekolah |
| `guru.demo` | Guru Mapel |
| `walikelas.demo` | Wali Kelas |
| `bk.demo` | Bimbingan Konseling |
| `pramuka.demo` | Pembina Pramuka |
| `vokasi.demo` | Vokasi |

Akun `admin` (memegang semua peran) dibuat oleh `php artisan db:seed`, bukan
oleh Docker. Atur `ADMIN_USERNAME` dan `ADMIN_PASSWORD` di `.env`. Di server,
`ADMIN_PASSWORD` wajib diisi; bila kosong akun admin tidak dibuat.

## Jalankan tanpa Docker (pengembangan lokal)

Kebutuhan: PHP 8.4, Composer, Node.js 22, dan PostgreSQL 16.

```bash
cp .env.example .env                  # lalu sesuaikan DB_* dan ADMIN_PASSWORD
composer install
php artisan key:generate
npm ci

# Buat tabel dan data master lewat .delcom-models
# (isi .delcom-models/.env dari .env.template: DB_NAME, DB_USER, DB_PASSWORD)
npm --prefix .delcom-models install
npm --prefix .delcom-models run db:sync
npm --prefix .delcom-models run db:seed

php artisan db:seed                   # akun demo + admin
php artisan storage:link

npm run dev                           # terminal 1: Vite
php artisan serve                     # terminal 2: http://localhost:8000
```

## Peran dan area aplikasi

| Peran | Area utama |
| --- | --- |
| Tata Usaha (`tata-usaha`) | `/academic`: tahun ajaran, kelas, mapel, guru, siswa, jadwal, piket, upacara, pengumuman, arsip surat, import data master |
| Guru Mapel (`guru-mapel`) | Absensi guru dan siswa, input nilai, perangkat pembelajaran |
| Wali Kelas (`wali-kelas`) | Presensi harian, rekap nilai, kebersihan kelas, parenting, refleksi |
| BK (`bk`) | Pemanggilan, pendampingan, pengembalian siswa, surat BK |
| Pramuka (`pramuka`) | Kegiatan pramuka |
| Vokasi (`vokasi`) | PKL dan UKK |
| Kepala Sekolah (`kepala-sekolah`) dan Waka (`waka-sekolah`) | Dashboard pemantauan |

## API

Selain halaman Inertia, aplikasi menyediakan:

- **JSON dengan sesi Laravel** untuk halaman internal, contoh `/academic/api/*` (khusus Tata Usaha), didefinisikan di `routes/web.php`.
- **REST API dengan Bearer token** di prefix `/api` (`routes/api.php`): `POST /api/auth/login`, lalu `/api/student/nilai/...`, `/api/student/bk/...`, dan `/api/vocational/pkl/...`.

## Pengujian dan kualitas

```bash
php artisan test tests/Unit tests/Feature/Http   # backend (PHPUnit)
vendor/bin/phpstan analyse                       # analisis statis (Larastan)
vendor/bin/pint --test                           # gaya kode
npm run typecheck && npm test                    # frontend (TypeScript + Vitest)
npm --prefix .test-ui test                       # E2E (Playwright, butuh server di :7101)
```

CI (`.github/workflows/ci.yml`) menjalankan backend, frontend, dan Playwright
pada setiap push dan Pull Request ke `main`/`master`, dengan ambang cakupan
kode 100%. Uji performa (k6) ada di [`.test-performance/`](.test-performance/README.md).

## Struktur folder singkat

| Folder | Isi |
| --- | --- |
| `app/` | Kode backend Laravel (Presentation, Application, Domain, Infrastructure) |
| `resources/js/` | Frontend React + TypeScript (halaman, fitur per peran, komponen) |
| `routes/` | `web.php` (halaman dan JSON sesi), `api.php` (REST Bearer) |
| `database/seeders/` | `DemoUserSeeder`, `AdminSeeder` |
| `database/v2/` | Skema PDM v2 (SQL migration, seed, uji) |
| `.delcom-models/` | Model Sequelize untuk `db:sync` dan `db:seed` |
| `tests/` | Uji PHPUnit (Unit dan Feature) |
| `.test-ui/`, `.test-performance/` | Playwright (E2E) dan k6 (performa) |

## Dokumentasi

- [Database v2](database/v2/README.md): skema PDM v2, migration, seed, akun demo, uji
- [Struktur `app/`](app/README.md): aturan Clean Architecture
- [Aturan kerja Git](CONTRIBUTING.md): branch, commit, Pull Request, dan siapa yang boleh merge
- [Spesifikasi API](docs/api/README.md): `openapi.yaml` dan daftar endpoint
- [Catatan keputusan](konteks_ai/docs/keputusan.md): aturan bisnis yang sudah disepakati (K-xx) dan yang belum (T-xx)
- [Rencana sprint](konteks_ai/docs/sprint/): Sprint 4 dan Sprint 5
- [Konteks untuk asisten AI](konteks_ai/AGENTS.md): aturan yang dibaca asisten AI tim
- [Indeks dokumen `docs/`](docs/README.md): arsitektur, pengembangan, database, penyimpanan file, struktur repo
