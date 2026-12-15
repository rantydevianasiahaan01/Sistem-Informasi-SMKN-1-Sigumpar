<?php

namespace Tests\Feature\Http\Auth;

use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

class SessionControllerTest extends TestCase
{
    use DatabaseTransactions;

    /**
     * @param  array<string, mixed>  $attrs
     */
    private function buatAkun(Role $role, array $attrs = []): User
    {
        $tuRole = Role::firstOrCreate(['nama' => 'tata-usaha'], ['label' => 'Tata Usaha']);
        $pembuatId = User::query()
            ->where('role_id', $tuRole->id)
            ->where('is_aktif', true)
            ->value('id');

        if ($pembuatId === null && User::query()->exists()) {
            $pembuat = (new User)->forceFill([
                'id' => (string) Str::uuid(),
                'username' => 'tu.pembuat.'.Str::random(6),
                'nama_lengkap' => 'TU Pembuat',
                'password_hash' => Hash::make('Rahasia#123'),
                'role_id' => $tuRole->id,
                'dibuat_oleh' => null,
                'is_aktif' => true,
                'harus_ganti_password' => false,
            ]);
            $pembuat->save();
            $pembuatId = $pembuat->id;
        }

        $user = (new User)->forceFill([
            'id' => (string) Str::uuid(),
            'username' => 'uji.'.Str::random(8),
            'nama_lengkap' => 'Pengguna Uji',
            'password_hash' => Hash::make('Rahasia#123'),
            'role_id' => $role->id,
            'dibuat_oleh' => $pembuatId,
            'is_aktif' => true,
            'harus_ganti_password' => false,
            ...$attrs,
        ]);
        $user->save();

        return $user;
    }

    public function test_menampilkan_halaman_login(): void
    {
        $this->get('/login')
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page->component('Auth/Login'));
    }

    public function test_login_dengan_hash_scrypt_legacy_berhasil_dan_otomatis_rehash_ke_bcrypt(): void
    {
        $role = Role::firstOrCreate(['nama' => 'tata-usaha'], ['label' => 'Tata Usaha']);
        $user = $this->buatAkun($role, [
            'nama_lengkap' => 'Staf Tata Usaha',
            'password_hash' => 'scrypt$16384$8$1$MasV1+wmdA9b99JVKzN3Xg==$6B4V73X/9yJECrbJkNTwQJhhvarGQc2DAAWpJhHNAyI=',
        ]);

        $this->post('/login', [
            'username' => strtoupper($user->username),
            'password' => 'Sigumpar#2026',
        ])->assertRedirect('/');

        $this->assertAuthenticatedAs($user);
        $user->refresh();
        $this->assertStringStartsWith('$2y$', $user->password_hash);
        $this->assertSame(1, DB::table('audit_log')->where('actor_user_id', $user->id)->where('aksi', 'LOGIN')->count());
    }

    public function test_login_menolak_akun_nonaktif_atau_terkunci_atau_password_salah(): void
    {
        $role = Role::firstOrCreate(['nama' => 'guru-mapel'], ['label' => 'Guru Mapel']);
        $nonaktif = $this->buatAkun($role, ['is_aktif' => false]);

        $this->post('/login', ['username' => $nonaktif->username, 'password' => 'Rahasia#123'])
            ->assertSessionHasErrors('username');

        $terkunci = $this->buatAkun($role, ['terkunci_sampai' => now()->addMinutes(10)]);

        $this->post('/login', ['username' => $terkunci->username, 'password' => 'Rahasia#123'])
            ->assertSessionHasErrors('username');

        $aktif = $this->buatAkun($role, ['gagal_login' => 4]);

        $this->post('/login', ['username' => $aktif->username, 'password' => 'Salah'])
            ->assertSessionHasErrors('username');

        $aktif->refresh();
        $this->assertSame(5, (int) $aktif->gagal_login);
        $this->assertNotNull($aktif->terkunci_sampai);
    }

    public function test_akun_baru_wajib_ganti_password_setelah_login(): void
    {
        $role = Role::firstOrCreate(['nama' => 'bk'], ['label' => 'Bimbingan Konseling']);
        $user = $this->buatAkun($role, [
            'password_hash' => Hash::make('Sementara#123'),
            'harus_ganti_password' => true,
        ]);

        $this->post('/login', [
            'username' => $user->username,
            'password' => 'Sementara#123',
        ])->assertRedirect('/ganti-password');

        $this->actingAs($user)
            ->get('/ganti-password')
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page->component('Auth/GantiPassword'));

        $this->actingAs($user)
            ->post('/ganti-password', [
                'password_lama' => 'Salah',
                'password_baru' => 'PasswordBaru#123',
                'password_baru_confirmation' => 'PasswordBaru#123',
            ])->assertSessionHasErrors('password_lama');

        $this->actingAs($user)
            ->post('/ganti-password', [
                'password_lama' => 'Sementara#123',
                'password_baru' => 'PasswordBaru#123',
                'password_baru_confirmation' => 'PasswordBaru#123',
            ])->assertRedirect('/');

        $user->refresh();
        $this->assertFalse($user->harus_ganti_password);
        $this->assertTrue(Hash::check('PasswordBaru#123', $user->password_hash));
    }

    public function test_logout_mengakhiri_sesi_dan_mencatat_audit_log(): void
    {
        $role = Role::firstOrCreate(['nama' => 'pramuka'], ['label' => 'Pembina Pramuka']);
        $user = $this->buatAkun($role);

        $this->actingAs($user)
            ->post('/logout')
            ->assertRedirect('/login');

        $this->assertGuest();
        $this->assertSame(1, DB::table('audit_log')->where('actor_user_id', $user->id)->where('aksi', 'LOGOUT')->count());
    }
}
