<?php

namespace Database\Seeders;

use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * Akun `admin` yang memegang semua peran (K-30), sama seperti sistem lama.
 *
 * - Username dari ADMIN_USERNAME (bawaan `admin`), dibaca lewat config/admin.php.
 * - Password dari ADMIN_PASSWORD. Bila kosong, hanya di lingkungan local/testing
 *   dipakai password demo `Sigumpar#2026`; di lingkungan lain akun tidak dibuat.
 * - Password hanya diisi saat akun dibuat. Menjalankan ulang seeder tidak
 *   mengubah password, tetapi memasang kembali semua peran yang hilang.
 */
class AdminSeeder extends Seeder
{
    public const PASSWORD_DEMO = 'Sigumpar#2026';

    public function run(): void
    {
        $usernameConfig = config('admin.username');
        $username = Str::lower(trim(is_string($usernameConfig) && $usernameConfig !== '' ? $usernameConfig : 'admin'));
        $passwordConfig = config('admin.password');
        $password = is_string($passwordConfig) ? $passwordConfig : '';

        if ($password === '' && app()->environment(['local', 'testing'])) {
            $password = self::PASSWORD_DEMO;
        }

        /** @var array<string, string> $roleIds */
        $roleIds = [];
        foreach (Role::query()->orderBy('nama')->get(['id', 'nama']) as $role) {
            $roleIds[$role->nama] = $role->id;
        }
        if (! isset($roleIds['tata-usaha'])) {
            $this->command?->warn('Tabel roles kosong. Jalankan dulu: npm --prefix .delcom-models run db:seed');

            return;
        }

        // Tata usaha sebagai peran utama, sisanya sebagai peran tambahan.
        $utama = $roleIds['tata-usaha'];
        unset($roleIds['tata-usaha']);
        $urutan = [$utama, ...array_values($roleIds)];

        $admin = User::query()->where('username', $username)->first();

        if ($admin === null) {
            if ($password === '') {
                $this->command?->warn('ADMIN_PASSWORD kosong, akun admin tidak dibuat.');

                return;
            }

            $admin = (new User)->forceFill([
                'id' => (string) Str::uuid(),
                'username' => $username,
                'nama_lengkap' => 'Administrator',
                'email' => null,
                'password_hash' => Hash::make($password),
                'role_id' => $utama,
                'guru_id' => null,
                'dibuat_oleh' => null,
                'is_aktif' => true,
                'harus_ganti_password' => false,
                'password_updated_at' => now(),
            ]);
            $admin->save();
        } else {
            $admin->forceFill(['is_aktif' => true])->save();
        }

        $admin->aturPeran($urutan);
    }
}
