# Standar Kualitas — TDD, Coverage 100%, Konvensi Kode

Standar ini wajib berlaku untuk **setiap** task migrasi. Kalau sebuah task
menyimpang dari standar, tulis alasannya di kolom **Evidence** pada
[`daftar-tugas-migrasi.md`](daftar-tugas-migrasi.md).

## 1. Siklus TDD

```text
        ┌──────────────────────────────────────────┐
        │  1. RED    — tulis uji yang GAGAL        │
        │            (uji dulu, implementasi belum)│
        └───────────────────┬──────────────────────┘
                            ▼
        ┌──────────────────────────────────────────┐
        │  2. GREEN  — implementasi MINIMAL        │
        │            agar uji lulus                 │
        └───────────────────┬──────────────────────┘
                            ▼
        ┌──────────────────────────────────────────┐
        │  3. REFACTOR — rapikan, TANPA mengubah   │
        │            perilaku; uji tetap hijau      │
        └──────────────────────────────────────────┘
                            │
                            ▼
                     coverage 100%?
```

### Aturan

1. **Uji ditulis sebelum implementasi.** Kalau butuh implementsial dulu,
   tulis uji setelahnya di commit yang sama dan jelaskan alasannya di PR.
2. **Satu siklus = satucommit** dengan pesan `feat(PB-xx): ...` +
   `test(PB-xx): ...` atau satu commit `feat(PB-xx): ...` berisi uji & kode.
3. **Uji harus gagal dulu** — buktikan dengan membalik implementasi
   sementara, atau tulis pesan commit "RED" lalu "GREEN".
4. **Tidak ada implementasi tanpa uji.** Kalau baris kode tak tercakup, itu
   bug (atau kode mati yang harus dihapus) — bukan "cukup close".
5. **Uji gagal karena alasan yang salah = uji salah.** Pastikan uji benar-benar
   menguji perilaku yang dimaksud (assert nilai, bukan hanya "tidak error").

### Contoh siklus (M5-04 — Kalkulator Nilai Akhir)

```php
// 1. RED — tests/Unit/Domain/Nilai/KalkulatorNilaiAkhirTest.php
it('menghitung nilai akhir dari komponen yang ada nilainya', function (): void {
    $bobot = Bobot::default(); // 10/10/10/20/25/15/10

    $nilai = new KalkulatorNilaiAkhir()->hitung(
        $bobot,
        ['tugas' => 80.0, 'kuis' => 85.0, 'uts' => 78.0, 'uas' => 82.0, 'praktik' => 88.0],
        null,
    );

    // K-02: komponen tanpa nilai (harian & perilaku) tidak ikut dihitung.
    // (10·80 + 10·85 + 20·78 + 25·82 + 15·88) / 90 = 82.56
    expect($nilai)->toBe(82.56);
});

// 2. GREEN — app/Domain/Nilai/Services/KalkulatorNilaiAkhir.php
// 3. REFACTOR — pecah jadi method kecil, tambahkan test edge case
```

## 2. Coverage 100%

### Tool yang dipakai

| Bahasa | Tool | Perintah | Konfigurasi |
| --- | --- | --- | --- |
| PHP | PHPUnit 12 + Xdebug/PCOV | `php artisan test --coverage --min=100` | `phpunit.xml` |
| TypeScript | Vitest 3 + `@vitest/coverage-v8` | `npm run test:coverage` | `vite.config.ts` |

### Yang dihitung

```xml
<!-- phpunit.xml -->
<source>
    <include>
        <directory>app</directory>
    </include>
</source>
```

```ts
// vite.config.ts
test: {
  coverage: {
    provider: 'v8',
    include: ['resources/js/**/*.{ts,tsx}'],
    thresholds: {
      lines: 100,
      functions: 100,
      branches: 100,
      statements: 100,
    },
  },
},
```

### Aturan

1. **100% untuk `app/` (PHP) dan `resources/js/` (TS/TSX).**
2. **Tidak ada pengecualian** tanpa alasan tertulis di PR + tabel di bawah.
3. **Tidak ada `@codeCoverageIgnore`** untuk logika bisnis. Boleh hanya untuk
   file bootstrap/adapter trivial, dan **wajib** diberi alasan.
4. **File yang belum dikerjakan** dikecualikan sementara lewat
   `#[CoversNothing]`/exclude yang **dihapus** di PR yang menyelesaikan
   task-nya. Daftar pengecualian harus **meningkat monoton** — kalau naik,
   CI gagal.
5. **Branch coverage 100%**, bukan cuma line..if/else, `?:`, `??`, dan early
   return harus punya uji untuk **kedua** cabangnya.

### Pengecualian yang Disetujui

| Pola | Alasan | Cara |
| --- | --- | --- |
| `bootstrap/app.php`, `routes/*` | File bootstrap, tak ada logika | `#[\Laravel\...\ExcludeFromCoverage]` atau exclude di config |
| `app/Providers/*` | Registrasi service provider | Exclude config |
| Adapter yang memanggil method framework (`Eloquent*Repository`) | Thin wrapper; logikanya diuji lewat Action | Uji Action-nya, bukan adapter-nya |
| `main.tsx` / `ssr.tsx` | Entry point | Exclude config |

> **Penting:** domain & action **tidak boleh** dikecualikan. Di situlah logika
> bisnis berada dan di situ coverage harus 100%.

## 3. Lapisan Uji

| Jenis | Lokasi |-Isi | Database |
| --- | --- | --- | --- |
| **Unit** | `tests/Unit/Domain/` | Value object, domain service, enum | Tidak |
| **Unit** | `tests/Unit/Application/` | Action dengan Contract di-mock | Tidak |
| **Feature** | `tests/Feature/Http/` | Route, middleware, Policy, FormRequest | Ya (SQLite in-memory) |
| **Feature** | `tests/Feature/Inertia/` | Props Inertia, struktur komponen | Ya (SQLite in-memory) |
| **JS** | `resources/js/**/*.test.tsx` | Komponen React, util | Tidak (jsdom) |

### Konvensi nama file

```
tests/Unit/Domain/Nilai/Services/KalkulatorNilaiAkhirTest.php
tests/Feature/Http/Nilai/InputNilaiControllerTest.php
resources/js/pages/Nilai/InputNilai.test.tsx
```

Nama file uji **mengikuti** path file yang diuji, dengan `Test` di akhir.

## 4. Database saat Uji

```php
// tests/TestCase.php
abstract class TestCase extends BaseTestCase
{
    use RefreshDatabase;

    protected function defineEnvironment($app): void
    {
        $app['config']->set('database.default', 'testing');   // sqlite :memory:
    }
}
```

Aturan:

1. **`RefreshDatabase`** untuk uji Feature. Uji tak boleh bergantung pada
   data dari uji lain.
2. **Data uji lewat Factory**, bukan `Model::create()` manual di dalam uji —
   kecuali punya nilai khusus yang memang diuji.
3. **Factory memakai nilai valid** (mis. `email` unik, `nisn` format SMK).
4. **Nilai ekstrem harus diuji**: string kosong, `null`, angka negatif, nilai
   di luar rentang, duplikat, dan data milik orang lain (uji otorisasi).

## 5. Uji Otorisasi (wajib)

Setiap Policy **wajib** punya uji matriks peran:

```php
it('menolak wali kelas dan waka untuk data BK', function (string $peran): void {
    $user = User::factory()->withRole($peran)->create();
    $pengembalian = PengembalianSiswa::factory()->create();

    $this->actingAs($user)
        ->get(route('bk.pengembalian.show', $pengembalian))
        ->assertForbidden();
})->with(['wali-kelas', 'waka-sekolah']);
```

Peran yang wajib diuji untuk setiap modul: `kepala-sekolah`, `waka-sekolah`,
`tata-usaha`, `wali-kelas`, `guru-mapel`, `pramuka`, `vokasi`, `bk`.

## 6. Konvensi Kode

### PHP

```php
// 1. Format: PSR-12 + Laravel Pint
// 2. Tipe: property & parameter wajib bertipe, return type wajib
final class SimpanNilaiAction
{
    public function __construct(
        private readonly NilaiRepository $repository,
    ) {}

    public function handle(SimpanNilaiData $data): SimpanNilaiResult
    {
        // ...
    }
}
```

| Aturan | Detail |
| --- | --- |
| `final` | Class domain & action `final` (bukan `abstract`) |
| `readonly` | DTO & property yang tak berubah |
| Tipe | Nullable ditulis `?Type`; tanpa `mixed` tanpa alasan |
| Constructor promotion | Untuk dependency |
| Named argument | Untuk argumen yang tak jelas |
| Enum | Untuk status/kategori — bukan string bebas |
| Exception | Exception domain sendiri di `App\Domain\...\Exceptions` |
| Pint | `composer pint` sebelum commit |

### TypeScript

```ts
// 1. strict: true — tanpa exception
// 2. type untuk data dari server, bukan 'any'
interface Pengampu {
  id: number;
  mapel: string;
  kelas: string;
}

// 3. Props selalu eksplisit
interface Props {
  pengampu: Pengampu[];
  semester: 'ganjil' | 'genap';
}

export default function InputNilai({ pengampu, semester }: Props) { /* ... */ }
```

| Aturan | Detail |
| --- | --- |
| `strict` | `tsconfig.json` → `"strict": true` |
| Tidak ada `any` | Gunakan `unknown` + type guard |
| Props eksplisit | Setiap halaman punya `interface Props` |
| Union untuk enum | `'ganjil' \| 'genap'`, bukan `string` |
| Type dari server | Satu sumber: `resources/js/types/` |

### Nama

| Jenis | Konvensi | Contoh |
| --- | --- | --- |
| Class | PascalCase | `KalkulatorNilaiAkhir` |
| Method/fungsi | camelCase | `hitungNilaiAkhir()` |
| Controller | PascalCase + suffix | `InputNilaiController` |
| Action | PascalCase + suffix `Action` | `SimpanNilaiAction` |
| Policy | PascalCase + suffix `Policy` | `PengembalianSiswaPolicy` |
| Enum | PascalCase | `StatusRombel` |
| Enum case | PascalCase | `case Dikembalikan` |
| Kolom DB | snake_case | `wali_kelas_guru_id` |
| Route | kebab-case | `/bk/pengembalian` |
| Nama file | kebab-case (TS) / PascalCase (PHP) | `input-nilai.test.tsx` |
| Komponen React | PascalCase | `InputNilai.tsx` |

## 7. Format Respons & Pesan

Semua pesan ke pengguna dalam **Bahasa Indonesia**.

### Pesan error validasi

```php
$request->validate([
    'bobot.total' => ['required', 'numeric', 'in:100'],
], [
    'bobot.total.in' => 'Total bobot harus tepat 100.',
]);
```

### Pesan error domain

```php
throw new BobotTidakValid('Total bobot harus 100, saat ini 90.');
```

### Halaman error

| Kode | Nama | When |
| --- | --- | --- |
| 403 | `Akses Ditolak` | Role tak berhak (K-18) |
| 404 | `Tidak Ditemukan` | Data tak ada / bukan milik pengguna |
| 409 | `Konflik Data` | Duplikat (nomor surat), status locked (K-15, alur "selesai") |
| 422 | `Validasi Gagal` | Input tak valid |

### Notifikasi sukses

```php
return back()->with('sukses', 'Nilai berhasil disimpan.');
```

Di sisi React:

```tsx
const { flash } = usePage().props;

useEffect(() => {
  if (flash?.sukses) toast.success(flash.sukses);
  if (flash?.error) toast.error(flash.error);
}, [flash]);
```

## 8. Definition of Done (per task)

Satu task dianggap **selesai** bila **SEMUA** hal ini terpenuhi:

- [ ] Uji ditulis (RED → GREEN → REFACTOR terdokumentasi di PR)
- [ ] `php artisan test --coverage --min=100` lulus
- [ ] `npm run test:coverage` lulus (untuk task yang menyentuh React)
- [ ] `tsc --noEmit` lulus (untuk task yang menyentuh TypeScript)
- [ ] `pint --test` & `phpstan analyse` lulus
- [ ] Implementasi mengikuti Clean Architecture (logika bisnis di Domain/Application)
- [ ] Validasi di `FormRequest`, bukan manual di controller
- [ ] Otorisasi via Policy/Gate — **bukan** cek `if` manual di controller
- [ ] Uji matriks peran untuk modul yang punya akses terbatas
- [ ] Uji batas (null, kosong, duplikat, nilai di luar rentang, data milik orang lain)
- [ ] Tidak ada `dd()`, `dump()`, `var_dump()`, `console.log()` tersisa
- [ ] Tidak ada komentar dalam bahasa Inggris pada kode & pesan
- [ ] **Daftar tugas di `.docs/daftar-tugas-migrasi.md` di-update** (centang + Evidence)
- [ ] **Petakan fitur di-update** bila ada perubahan cakupan
- [ ] Dokumentasi (`docs/`) diperbarui bila kontrak berubah

## 9. Anti-pattern yang Dilarang

| ❌ Jangan | ✅ Lakukan |
| --- | --- |
| `if ($user->role === 'bk')` di controller | Policy + `can:` middleware |
| Query Eloquent di controller | Lewat Action → Repository |
| `DB::raw()` untuk hitung nilai akhir | Domain service murni |
| Simpan `nilai_akhir` di kolom | Hitung saat baca (K-02) |
| `catch (Exception $e) { return [] }` | Biarkan exception naik; tampilkan pesan user |
| Uji yang hanya assert "tidak error" | Assert nilai & pesan spesifik |
| Menyalin data master (nama siswa di tabel nilai) | Relasi (PDM v2 3NF) |
| `dd()` / `console.log` | Hapus sebelum commit |
| Komentar berbahasa Inggris | Bahasa Indonesia |
| Mengubah `_legacy_source/` | Sumber baca saja |
| Menulis `catatan`/`komentar` generik AI | Komentar yang menjelaskan **kenapa**, bukan **apa** |

## 10. Checklist Anti-slop

Sebelum membuka PR, cek:

- [ ] Komentar menjelaskan **kenapa**, bukan **apa** (kode sudah jelas menunjukkan "apa")
- [ ] Tak ada komentar yang mengulang nama variabel/fungsi
- [ ] Tak ada `TODO`/`FIXME` tanpa tiket
- [ ] Nama variabel & fungsi spesifik, bukan `data`, `item`, `temp`, `handle`
- [ ] Tak ada duplikasi logika antar modul
- [ ] Tak ada abstraksi yang belum dipakai dua kali
- [ ] Copy/paste dari sumber dicek: nama, komentar, dan logika sesuai konteks
