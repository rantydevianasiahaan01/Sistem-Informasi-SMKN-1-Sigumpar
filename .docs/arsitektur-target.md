# Arsitektur Target — Laravel + Inertia + React + TypeScript

Dokumen ini menjelaskan arsitektur **setelah** migrasi. Bandingkan dengan
[`../docs/arsitektur.md`](../docs/arsitektur.md) yang masih menggambarkan
sistem lama (6 microservice Node.js + nginx gateway).

## Ringkasan perubahan

| Aspek | Sistem lama | Sistem baru (target) |
| --- | --- | --- |
| Backend | 6 service Express (port 3003–3008) | 1 aplikasi Laravel 13 |
| Gateway | nginx (api-gateway) + `auth_request` | Route Laravel + middleware Inertia |
| Frontend | React SPA di container nginx, token di `localStorage` | React 19 di Vite, **Inertia.js** (server-driven) |
| API | 201 endpoint REST JSON | Halaman Inertia (server render) + endpoint JSON seperlunya |
| Database | 1 PostgreSQL bersama, 6 service & 65 tabel | 1 PostgreSQL, 65 tabel (skema PDM v2) |
| Auth | JWT RS256 15 mnt + refresh token cookie | Session cookie `httpOnly` (CSRF bawaan Laravel) |
| Otorisasi | `extractIdentity` + `wajibRole()` per route | Policy + Gate + middleware `can:` |
| Error | `{ success, message, data }` manual | Inertia error bag + flash; JSON exception handler |
| Testing | `node:test` per service | PHPUnit/Pest + Vitest, coverage gate 100% |

## Diagram

```
                    Browser
                       │  (form POST, XHR Inertia, cookie session)
                       ▼
        ┌──────────────────────────────────────────┐
        │        Laravel 13 (php artisan serve)     │
        │                                          │
        │  ┌────────────────────────────────────┐  │
        │  │ Presentation                       │  │
        │  │  Controllers (Inertia render)      │  │
        │  │  FormRequest  ·  Policy  ·  Gate   │  │
        │  ├────────────────────────────────────┤  │
        │  │ Application                        │  │
        │  │  Action / UseCase  ·  DTO          │  │
        │  │  Service (Domain service)          │  │
        │  ├────────────────────────────────────┤  │
        │  │ Domain                             │  │
        │  │  Entity  ·  ValueObject             │  │
        │  │  DomainException  ·  Contract      │  │
        │  ├────────────────────────────────────┤  │
        │  │ Infrastructure                     │  │
        │  │  Eloquent Repository  ·  Model      │  │
        │  │  FileStorage  ·  Hash (scrypt→bcrypt)│ │
        │  └────────────────────────────────────┘  │
        │                                          │
        │  Vite dev server (HMR)  ──▶ resources/js │
        └──────────────┬───────────────────────────┘
                       ▼
                  PostgreSQL 16+
```

## Struktur Folder

```
app/
├── Domain/                        # Murni PHP — tanpa ketergantungan Laravel
│   ├── Auth/
│   │   ├── Entities/Role.php
│   │   ├── ValueObjects/NamaPeran.php
│   │   └── Exceptions/
│   ├── Nilai/
│   │   ├── Entities/NilaiAkhir.php
│   │   ├── ValueObjects/Bobot.php
│   │   ├── Services/KalkulatorNilaiAkhir.php   ← rumus K-02
│   │   └── Policies/BobotPolicy.php
│   └── Bk/
│       ├── Entities/PemanggilanOrtU.php
│       └── Services/AlurPengembalian.php
│
├── Application/                   # Orkestrasi use case
│   ├── Actions/
│   │   ├── Auth/LoginAction.php
│   │   ├── Auth/GantiPasswordAction.php
│   │   ├── Nilai/SimpanNilaiAction.php
│   │   ├── Nilai/HitungNilaiAkhirAction.php
│   │   └── Bk/PutusanPengembalianAction.php
│   ├── DTO/                       # Data Transfer Object (readonly)
│   └── Contracts/                 # Interface repository (ports)
│       ├── Auth/UserRepository.php
│       ├── Nilai/NilaiRepository.php
│       └── Bk/PemanggilanRepository.php
│
├── Infrastructure/                # Implementasi konkret
│   ├── Persistence/
│   │   ├── Models/                # Model Eloquent (bisa `#[Fillable]`)
│   │   │   ├── User.php  Role.php  Guru.php
│   │   │   ├── Siswa.php Kelas.php  Pengampu.php
│   │   │   ├── NilaiSiswa.php  BobotNilai.php  PenilaianHarian.php
│   │   │   └── PemanggilanOrtU.php  PengembalianSiswa.php
│   │   └── Repositories/          # Implementasi Contract
│   │       ├── EloquentUserRepository.php
│   │       └── EloquentNilaiRepository.php
│   ├── Auth/
│   │   └── ScryptHasher.php       # bridge hash lama
│   ├── Files/
│   │   └── LocalFileStorage.php   # nama UUID, MIME→ext
│   └── Services/
│
├── Http/
│   ├── Controllers/
│   │   ├── Auth/       SessionController.php
│   │   ├── Academic/   KelasController.php  SiswaController.php ...
│   │   ├── Learning/   PerangkatController.php ...
│   │   ├── Nilai/      InputNilaiController.php
│   │   ├── Bk/         PemanggilanController.php ...
│   │   └── Vocational/ PklController.php ...
│   ├── Requests/       Validasi per endpoint (FormRequest)
│   ├── Middleware/
│   │   ├── EnsureRole.php
│   │   ├── EnsureHarusGantiPassword.php
│   │   └── ForceJsonResponse.php
│   └── Resources/      Transformer ke array props Inertia
│
├── Policies/           # Otorisasi per model
├── Enums/              # Enum PHP yang memetakan enum PostgreSQL
├── Models/             # (hanya jika tak perlu pisah domain)
└── Support/            # Helper: Tanggal, Semester, NomorSurat
```

### Aturan ketergantungan (Clean Architecture)

```
Presentation  →  Application  →  Domain
       ↓              ↓
   Infrastructure ────┘  (implementasi Contract dari Application)

Domain TIDAK BOLEH mengimpor:
  ✗ Illuminate\*        ✗ App\Models\*        ✗ App\Http\*
  ✗ vendor/pest, vendor/phpunit
```

Domain diuji **unit** tanpa database, tanpa container Laravel — ini yang membuat
coverage 100% masuk akal dan cepat.

## Lapisan per Modul (contoh: Nilai)

| Lapisan | File | Tanggung jawab |
| --- | --- | --- |
| Domain | `app/Domain/Nilai/Services/KalkulatorNilaiAkhir.php` | Rumus K-02 murni, tanpa DB |
| Domain | `app/Domain/Nilai/ValueObjects/Bobot.php` | Validasi total = 100 (K-03) |
| Application | `app/Application/Actions/Nilai/SimpanNilaiAction.php` | Orkestrasi simpan + catat riwayat |
| Application | `app/Application/Contracts/Nilai/NilaiRepository.php` | Port |
| Infrastructure | `app/Infrastructure/Persistence/Repositories/EloquentNilaiRepository.php` | Adapter Eloquent |
| Presentation | `app/Http/Controllers/Nilai/InputNilaiController.php` | Render props |
| Presentation | `app/Http/Requests/Nilai/SimpanNilaiRequest.php` | Validasi input |

### Contoh: Kalkulator Nilai Akhir (Domain, murni)

```php
namespace App\Domain\Nilai\Services;

use App\Domain\Nilai\ValueObjects\Bobot;

/**
 * Rumus nilai akhir (K-02):
 *   Nilai Akhir = Σ (bobot × nilai) / Σ bobot komponen yang ADA nilainya
 *
 * Komponen tanpa nilai (NULL) tidak dihitung — bukan dihitung 0.
 * Perilaku hanya dihitung bila kelima konversi A-E sudah terisi (K-04).
 */
final class KalkulatorNilaiAkhir
{
    public function hitung(Bobot $bobot, array $nilaiKomponen, ?float $nilaiPerilaku): ?float
    {
        $terhitung = 0.0;
        $totalBobot = 0.0;

        foreach ($nilaiKomponen as $komponen => $nilai) {
            if ($nilai === null) {
                continue; // NULL = belum dinilai, tidak ikut dihitung
            }

            $bobotKomponen = $bobot->untuk($komponen);
            $terhitung += $bobotKomponen * $nilai;
            $totalBobot += $bobotKomponen;
        }

        if ($nilaiPerilaku !== null) {
            $terhitung += $bobot->perilaku() * $nilaiPerilaku;
            $totalBobot += $bobot->perilaku();
        }

        if ($totalBobot === 0.0) {
            return null; // tidak ada nilai sama sekali → belum bisa dihitung
        }

        return round($terhitung / $totalBobot, 2);
    }
}
```

> Fungsi ini menggantikan VIEW `v_nilai_akhir` agar **bisa diuji unit** tanpa
> PostgreSQL. VIEW tetap dipakai untuk laporan/rekap (M5-04 memakai service
> sebagai sumber kebenaran tunggal).

## Konvensi Lapisan

| Lapisan | Boleh | Larangan |
| --- | --- | --- |
| Domain | Scalar type, enum PHP, `final class` | Eloquent, HTTP, Session, Config, DB |
| Application | Contract, DTO, Action | Query builder, model Eloquent langsung |
| Infrastructure | Eloquent, filesystem, hash | Aturan bisnis (harus di Domain) |
| Presentation | Controller, Request, Inertia, View | Query langsung (harus lewat Action/Repository) |

## Enum PHP ↔ Enum PostgreSQL

Enum PostgreSQL dimetakan ke enum PHP.backed, agar nilai invalid tak bisa masuk:

```php
namespace App\Enums;

enum StatusRombel: string
{
    case Aktif = 'aktif';
    case Pindah = 'pindah';
    case Dikembalikan = 'dikembalikan';
    case Lulus = 'lulus';
    case Keluar = 'keluar';
}
```

Di model:

```php
protected function casts(): array
{
    return [
        'status' => StatusRombel::class,
        'tanggal' => 'date',
    ];
}
```

## Pola Inertia

### Controller

```php
namespace App\Http\Controllers\Nilai;

use App\Application\Actions\Nilai\AmbilTabelNilaiAction;
use Inertia\Inertia;
use Inertia\Response;

final class InputNilaiController extends Controller
{
    public function index(AmbilTabelNilaiAction $action): Response
    {
        return Inertia::render('Nilai/InputNilai', [
            'pengampu' => $action->daftarPengampu(),
            'semester' => $action->semesterAktif(),
        ]);
    }
}
```

### Sisi React

```tsx
// resources/js/pages/Nilai/InputNilai.tsx
import { Head, useForm } from '@inertiajs/react';

interface Pengampu {
  id: number;
  mapel: string;
  kelas: string;
}

interface Props {
  pengampu: Pengampu[];
  semester: 'ganjil' | 'genap';
}

export default function InputNilai({ pengampu, semester }: Props) {
  const { data, setData, post, processing } = useForm({ pengampu_id: '' });

  return (
    <>
      <Head title="Input Nilai" />
      <select value={data.pengampu_id} onChange={(e) => setData('pengampu_id', e.target.value)}>
        <option value="">— Pilih mapel & kelas —</option>
        {pengampu.map((p) => (
          <option key={p.id} value={p.id}>
            {p.mapel} — {p.kelas}
          </option>
        ))}
      </select>
    </>
  );
}
```

### Aturan

1. **Server yang benar-benar pegang data.** Jangan `useEffect` + `fetch` untuk
   memuat daftar — pakai `Inertia::render` props atau `router.reload`.
2. **Satu sumber kebenaran.** Props Inertia = data yang dirender. Jangan simpan
   salinan di state React kecuali untuk form.
3. **TypeScript strict.** `interface Props` eksplisit untuk setiap halaman.
   `tsc --noEmit` harus lulus.
4. **Error 403** → tampil halaman "Akses ditolak", bukan `try/catch` diam-diam.

## Otorisasi

```php
// app/Policies/PengembalianSiswaPolicy.php
final class PengembalianSiswaPolicy
{
    public function view(User $user, PengembalianSiswa $pengembalian): bool
    {
        // K-18: data BK hanya untuk Guru BK.
        // Kepala Sekolah boleh membuka pengajuan untuk memutuskannya (K-14).
        return $user->hasRole('bk') || $user->hasRole('kepala-sekolah');
    }

    public function putuskan(User $user, PengembalianSiswa $pengembalian): bool
    {
        // K-14: hanya Kepala Sekolah, dan tidak boleh akun pengaju sendiri.
        return $user->hasRole('kepala-sekolah')
            && $pengembalian->diajukan_oleh !== $user->id;
    }
}
```

Pemakaian:

```php
// routes/web.php
Route::middleware(['auth'])->group(function (): void {
    Route::get('/bk/pengembalian', [PengembalianController::class, 'index'])
        ->middleware('can:viewAny,PengembalianSiswa');
});
```

## Aturan Unggah File

Berkas dari `../docs/penyimpanan-file.md` diterapkan di
`app/Infrastructure/Files/LocalFileStorage.php`:

```php
private const PETA_MIME = [
    'image/jpeg' => '.jpg',
    'image/png'  => '.png',
    'image/webp' => '.webp',
    'image/gif'  => '.gif',
    'application/pdf' => '.pdf',
];

public function simpan(UploadedFile $file, string $prefiks): string
{
    $ekstensi = self::PETA_MIME[$file->getMimeType()]
        ?? throw new UploadTidakDiizinkan();

    // Nama UUID: jalur /uploads/ sebagian tanpa token, nama tak boleh bisa ditebak.
    $nama = $prefiks.'-'.Str::uuid().$ekstensi;

    $file->storeAs('uploads', $nama, ['disk' => 'uploads']);

    return $nama;
}
```

Saat menyajikan berkas di luar gambar & PDF: `Content-Disposition: attachment`
+ `X-Content-Type-Options: nosniff`.

## Strategi Migrasi Data

Tidak ada *big bang*. Empat tahap:

| Tahap | Isi | Task |
| --- | --- | --- |
| 1 | Skema baru kosong dibuat di DB terpisah | M1 |
| 2 | Skrip impor **read-only** dari DB lama ke DB baru, per tabel, idempoten | M10-02 |
| 3 | Backfill kolom turunan (pengampu, kelas_tahun_ajaran, bobot_nilai) | M10-03, M10-04 |
| 4 | Verifikasi jumlah baris & nilai contoh per tabel, lalu cutover | M10-07 |

**Jangan** menjalankan impor di atas DB lama — selalu ke DB baru.

## Perkakas

| Alat | Versi | Fungsi |
| --- | --- | --- |
| Laravel | 13.46 | Framework |
| Inertia Laravel | 3.8 | Adapter server |
| Inertia React | 2.x | Adapter klien |
| React | 19.1 | UI |
| TypeScript | 5.8 | strict, `tsc --noEmit` |
| Vite | 6.3 | Bundler + HMR |
| Tailwind | 3.4 | Styling |
| Vitest | 3.1 | Uji JS + coverage v8 |
| Testing Library | 16.x | Uji komponen |
| PHPUnit | 12.5 | Uji PHP |
| Pint | 1.27 | Format PHP |
| PHPStan/Larastan | level max | Analisis statis |
| PostgreSQL | 16+ | Database |
