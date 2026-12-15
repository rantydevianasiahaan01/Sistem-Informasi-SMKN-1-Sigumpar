<?php

namespace Database\Seeders;

use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class DemoUserSeeder extends Seeder
{
    private const DEFAULT_PASSWORD = 'Sigumpar#2026';

    /** @var list<array{username: string, nama_lengkap: string, role: string, nip: ?string}> */
    private const AKUN_DEMO = [
        ['username' => 'tu.demo', 'nama_lengkap' => 'Staf Tata Usaha', 'role' => 'tata-usaha', 'nip' => null],
        ['username' => 'kepsek.demo', 'nama_lengkap' => 'Mangatas Simanjuntak', 'role' => 'kepala-sekolah', 'nip' => 'DEMO-0001'],
        ['username' => 'waka.demo', 'nama_lengkap' => 'Rosmaida Sitorus', 'role' => 'waka-sekolah', 'nip' => 'DEMO-0002'],
        ['username' => 'guru.demo', 'nama_lengkap' => 'Hotman Pardede', 'role' => 'guru-mapel', 'nip' => 'DEMO-0003'],
        ['username' => 'walikelas.demo', 'nama_lengkap' => 'Hotman Pardede', 'role' => 'wali-kelas', 'nip' => 'DEMO-0003'],
        ['username' => 'bk.demo', 'nama_lengkap' => 'Lestari Hutapea', 'role' => 'bk', 'nip' => 'DEMO-0004'],
        ['username' => 'pramuka.demo', 'nama_lengkap' => 'Benny Silaban', 'role' => 'pramuka', 'nip' => 'DEMO-0005'],
        ['username' => 'vokasi.demo', 'nama_lengkap' => 'Juniar Manurung', 'role' => 'vokasi', 'nip' => 'DEMO-0006'],
    ];

    public function run(): void
    {
        $passwordHash = Hash::make(self::DEFAULT_PASSWORD);
        $roleMap = Role::query()->pluck('id', 'nama')->all();
        $guruMap = DB::table('guru')->whereNotNull('nip')->pluck('id', 'nip')->all();
        $existingUsers = User::query()
            ->whereIn('username', array_column(self::AKUN_DEMO, 'username'))
            ->get()
            ->keyBy('username');

        $tuId = null;

        foreach (self::AKUN_DEMO as $akun) {
            $roleId = $roleMap[$akun['role']] ?? null;
            if ($roleId === null) {
                continue;
            }

            $guruId = $akun['nip'] !== null ? ($guruMap[$akun['nip']] ?? null) : null;
            $user = $existingUsers->get($akun['username']);

            if ($user === null) {
                $user = (new User)->forceFill([
                    'id' => (string) Str::uuid(),
                    'username' => $akun['username'],
                    'nama_lengkap' => $akun['nama_lengkap'],
                    'email' => $akun['username'].'@demo.local',
                    'password_hash' => $passwordHash,
                    'role_id' => $roleId,
                    'guru_id' => $guruId,
                    'dibuat_oleh' => $akun['username'] === 'tu.demo' ? null : $tuId,
                    'is_aktif' => true,
                    'harus_ganti_password' => false,
                    'password_updated_at' => now(),
                ]);
                $user->save();
            } else {
                $user->forceFill([
                    'password_hash' => $passwordHash,
                    'role_id' => $roleId,
                    'guru_id' => $guruId,
                    'is_aktif' => true,
                    'harus_ganti_password' => false,
                ])->save();
            }

            if ($akun['username'] === 'tu.demo') {
                $tuId = $user->id;
            }
        }
    }
}
