# Struktur `app/` — Clean Architecture

Empat lapis dengan aturan ketergantungan satu arah. **Domain tak boleh tahu
apa pun tentang Laravel.**

```
Presentation  →  Application  →  Domain
      ↓              ↓
   Infrastructure ──┘   (mengimplementasikan Contract dari Application)
```

| Lapisan | Isi | Larangan |
| --- | --- | --- |
| `Domain/` | Entity, ValueObject, Service domain, Enum domain, Exception domain | `Illuminate\*`, `App\Models\*`, `App\Http\*`, `DB::`, `config()`, `session()` |
| `Application/` | Action (use case), DTO, Contract/Port | Eloquent, `DB::`, query builder |
| `Infrastructure/` | Model Eloquent, Repository, Hasher, FileStorage | Aturan bisnis (harus di Domain) |
| `Presentation/` | Controller, FormRequest, Policy, Resource | Query langsung (harus lewat Action) |

## Aturan praktis

1. **Hitung aturan bisnis di Domain.** Contoh: rumus nilai akhir (K-02) ada di
   `Domain/Nilai/Services/KalkulatorNilaiAkhir.php`, bukan di controller dan
   bukan di SQL VIEW.
2. **Controller tak pernah pegang query.** Controller memanggil satu Action,
   lalu merender props Inertia.
3. **Validasi di FormRequest.** Controller tak memanggil `$request->validate()`
   secara langsung.
4. **Otorisasi lewat Policy.** Bukan `if ($user->role === 'bk')` di controller.
5. **Repository mengimplementasikan Contract.** Domain/Application tak pernah
   menyebut Eloquent.

## Soal Coverage

Coverage 100% berlaku untuk **seluruh** `app/` kecuali pengecualian yang
tertulis di `phpunit.xml`. Domain dan Application **wajib** tercakup penuh —
di situlah logika bisnis berada.

Pengecualian yang saat ini berlaku:

| Path | Alasan |
| --- | --- |
| `app/Providers/` | Registrasi service provider, tak ada logika |
| `app/Models/User.php` | Model lama, dibangun ulang di Phase M2 |

## Referensi

- [Arsitektur target](../.docs/arsitektur-target.md)
- [Standar kualitas](../.docs/standar-kualitas.md)
- [Daftar tugas migrasi](../.docs/daftar-tugas-migrasi.md)
