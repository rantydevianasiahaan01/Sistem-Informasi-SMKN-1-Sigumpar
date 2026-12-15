<?php

namespace App\Http\Controllers\Academic;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

final class GuruController extends Controller
{
    public function index(): Response
    {
        $guru = DB::table('guru')
            ->select(['id', 'nip', 'nama_lengkap', 'email', 'no_telepon', 'jabatan'])
            ->orderBy('nama_lengkap')
            ->get()
            ->map(static fn (object $row): array => (array) $row)
            ->values()
            ->all();

        /** @var array<string, list<array{id: string, nama: string, label: string}>> $peranTambahan */
        $peranTambahan = [];
        if (User::adaTabelPeranTambahan()) {
            $baris = DB::table('user_roles')
                ->join('roles', 'roles.id', '=', 'user_roles.role_id')
                ->select(['user_roles.user_id', 'roles.id', 'roles.nama', 'roles.label'])
                ->orderBy('roles.label')
                ->get();
            foreach ($baris as $b) {
                $peranTambahan[self::teks($b->user_id)][] = [
                    'id' => self::teks($b->id),
                    'nama' => self::teks($b->nama),
                    'label' => self::teks($b->label),
                ];
            }
        }

        $akunPerGuru = [];
        $akunGuru = DB::table('users')
            ->join('roles', 'roles.id', '=', 'users.role_id')
            ->select(['users.id', 'users.guru_id', 'users.username', 'roles.id as role_id', 'roles.nama as role_nama', 'roles.label as role_label', 'users.is_aktif'])
            ->whereNotNull('users.guru_id')
            ->orderBy('users.username')
            ->get();
        foreach ($akunGuru as $akun) {
            $userId = self::teks($akun->id);
            $roleId = self::teks($akun->role_id);
            $peran = [['id' => $roleId, 'nama' => self::teks($akun->role_nama), 'label' => self::teks($akun->role_label)]];
            foreach ($peranTambahan[$userId] ?? [] as $tambahan) {
                if ($tambahan['id'] !== $roleId) {
                    $peran[] = $tambahan;
                }
            }

            $data = (array) $akun;
            $data['peran'] = $peran;
            $akunPerGuru[self::teks($akun->guru_id)][] = $data;
        }

        $roles = DB::table('roles')
            ->select(['id', 'nama', 'label'])
            ->orderBy('label')
            ->get()
            ->map(static fn (object $row): array => (array) $row)
            ->values()
            ->all();

        return Inertia::render('Academic/Guru/Index', [
            'guru' => $guru,
            'akunPerGuru' => $akunPerGuru,
            'roles' => $roles,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'nip' => ['nullable', 'string', 'max:30', 'unique:guru,nip'],
            'nama_lengkap' => ['required', 'string', 'max:150'],
            'email' => ['nullable', 'email', 'max:150'],
            'no_telepon' => ['nullable', 'string', 'max:20'],
            'jabatan' => ['nullable', 'string', 'max:100'],
        ]);

        DB::table('guru')->insert([
            'id' => (string) Str::uuid(),
            'nip' => $validated['nip'] ?? null,
            'nama_lengkap' => $request->string('nama_lengkap')->trim()->value(),
            'email' => $validated['email'] ?? null,
            'no_telepon' => $validated['no_telepon'] ?? null,
            'jabatan' => $validated['jabatan'] ?? null,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return back()->with('sukses', 'Data guru berhasil ditambahkan.');
    }

    public function update(Request $request, string $id): RedirectResponse
    {
        $validated = $request->validate([
            'nip' => ['nullable', 'string', 'max:30', Rule::unique('guru', 'nip')->ignore($id)],
            'nama_lengkap' => ['required', 'string', 'max:150'],
            'email' => ['nullable', 'email', 'max:150'],
            'no_telepon' => ['nullable', 'string', 'max:20'],
            'jabatan' => ['nullable', 'string', 'max:100'],
        ]);

        DB::table('guru')->where('id', $id)->update([
            'nip' => $validated['nip'] ?? null,
            'nama_lengkap' => $request->string('nama_lengkap')->trim()->value(),
            'email' => $validated['email'] ?? null,
            'no_telepon' => $validated['no_telepon'] ?? null,
            'jabatan' => $validated['jabatan'] ?? null,
            'updated_at' => now(),
        ]);

        return back()->with('sukses', 'Data guru berhasil diperbarui.');
    }

    public function destroy(string $id): RedirectResponse
    {
        if (DB::table('users')->where('guru_id', $id)->exists() || DB::table('pengampu')->where('guru_id', $id)->exists()) {
            return back()->with('error', 'Data guru masih terhubung dengan akun atau pengampu.');
        }

        DB::table('guru')->where('id', $id)->delete();

        return back()->with('sukses', 'Data guru berhasil dihapus.');
    }

    public function buatAkun(Request $request, string $id): RedirectResponse
    {
        $guru = DB::table('guru')->where('id', $id)->first();
        if ($guru === null) {
            return back()->with('error', 'Data guru tidak ditemukan.');
        }

        $validated = $request->validate([
            'username' => ['required', 'string', 'max:50', 'unique:users,username'],
            // K-30: satu akun boleh banyak peran. `role_id` tetap diterima untuk satu peran.
            'role_ids' => ['required_without:role_id', 'array', 'min:1'],
            'role_ids.*' => ['uuid', 'distinct', 'exists:roles,id'],
            'role_id' => ['required_without:role_ids', 'uuid', 'exists:roles,id'],
            'password' => ['required', 'string', 'min:8'],
        ]);

        $roleIds = self::daftarPeran($validated);
        $utama = $roleIds[0];

        if (DB::table('users')->where('guru_id', $id)->where('role_id', $utama)->exists()) {
            return back()->with('error', 'Guru sudah memiliki akun untuk peran tersebut.');
        }

        /** @var User $creator */
        $creator = $request->user();

        $user = (new User)->forceFill([
            'id' => (string) Str::uuid(),
            'username' => $request->string('username')->trim()->lower()->value(),
            'nama_lengkap' => $guru->nama_lengkap,
            'email' => $guru->email,
            'password_hash' => Hash::make($request->string('password')->value()),
            'role_id' => $utama,
            'guru_id' => $id,
            'dibuat_oleh' => $creator->id,
            'is_aktif' => true,
            'harus_ganti_password' => true,
            'password_updated_at' => now(),
        ]);
        $user->save();
        $user->aturPeran($roleIds);

        return back()->with('sukses', 'Akun login guru berhasil dibuat (wajib ganti password saat login pertama).');
    }

    /**
     * Ubah daftar peran akun yang sudah ada (K-30). Peran pertama menjadi peran utama.
     */
    public function ubahPeran(Request $request, string $userId): RedirectResponse
    {
        $validated = $request->validate([
            'role_ids' => ['required', 'array', 'min:1'],
            'role_ids.*' => ['uuid', 'distinct', 'exists:roles,id'],
        ]);

        $user = User::query()->whereKey($userId)->whereNotNull('guru_id')->first();
        if ($user === null) {
            return back()->with('error', 'Akun guru tidak ditemukan.');
        }

        $roleIds = self::daftarPeran($validated);

        $bentrok = DB::table('users')
            ->where('guru_id', $user->guru_id)
            ->where('role_id', $roleIds[0])
            ->where('id', '!=', $user->id)
            ->exists();
        if ($bentrok) {
            return back()->with('error', 'Peran utama itu sudah dipakai akun lain milik guru yang sama.');
        }

        $user->aturPeran($roleIds);

        return back()->with('sukses', 'Peran akun berhasil diperbarui.');
    }

    private static function teks(mixed $nilai): string
    {
        return is_scalar($nilai) ? (string) $nilai : '';
    }

    /**
     * @param  array<mixed>  $validated
     * @return non-empty-list<string>
     */
    private static function daftarPeran(array $validated): array
    {
        $daftar = [];
        $mentah = $validated['role_ids'] ?? [$validated['role_id'] ?? null];
        foreach (is_array($mentah) ? $mentah : [] as $roleId) {
            if (is_string($roleId) && ! in_array($roleId, $daftar, true)) {
                $daftar[] = $roleId;
            }
        }

        return $daftar === [] ? [''] : $daftar;
    }
}
