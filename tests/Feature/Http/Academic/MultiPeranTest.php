<?php

namespace Tests\Feature\Http\Academic;

use App\Models\Role;
use App\Models\User;
use Database\Seeders\AdminSeeder;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

/**
 * K-30: satu akun boleh memegang banyak peran, dan akun `admin` memegang semua peran.
 */
class MultiPeranTest extends TestCase
{
    use DatabaseTransactions;

    private const SEMUA_PERAN = [
        'bk' => 'Bimbingan Konseling',
        'guru-mapel' => 'Guru Mata Pelajaran',
        'kepala-sekolah' => 'Kepala Sekolah',
        'pramuka' => 'Pembina Pramuka',
        'tata-usaha' => 'Tata Usaha',
        'vokasi' => 'Vokasi',
        'waka-sekolah' => 'Wakil Kepala Sekolah',
        'wali-kelas' => 'Wali Kelas',
    ];

    protected function setUp(): void
    {
        parent::setUp();
        User::lupakanCacheTabelPeran();
    }

    private function role(string $nama): Role
    {
        return Role::firstOrCreate(['nama' => $nama], ['label' => self::SEMUA_PERAN[$nama]]);
    }

    private function user(string $peranUtama, ?string $guruId = null): User
    {
        $user = (new User)->forceFill([
            'id' => (string) Str::uuid(),
            'username' => 'uji.multi.'.Str::lower(Str::random(6)),
            'nama_lengkap' => 'Uji Multi Peran',
            'password_hash' => Hash::make('Rahasia#123'),
            'role_id' => $this->role($peranUtama)->id,
            'guru_id' => $guruId,
            'dibuat_oleh' => null,
            'is_aktif' => true,
            'harus_ganti_password' => false,
        ]);
        $user->save();

        return $user;
    }

    private function guru(): string
    {
        $id = (string) Str::uuid();
        DB::table('guru')->insert([
            'id' => $id,
            'nip' => 'MP-'.Str::random(8),
            'nama_lengkap' => 'Guru Multi Peran',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return $id;
    }

    public function test_tu_membuat_satu_akun_dengan_dua_peran(): void
    {
        $tu = $this->user('tata-usaha');
        $guruId = $this->guru();
        $guruMapel = $this->role('guru-mapel');
        $wali = $this->role('wali-kelas');

        $this->actingAs($tu)->post("/academic/guru/{$guruId}/akun", [
            'username' => 'Guru.Multi',
            'role_ids' => [$guruMapel->id, $wali->id],
            'password' => 'Rahasia#123',
        ])->assertSessionHas('sukses');

        $akun = User::query()->where('username', 'guru.multi')->firstOrFail();
        $this->assertSame($guruMapel->id, $akun->role_id, 'peran pertama menjadi peran utama');
        $this->assertSame(['guru-mapel', 'wali-kelas'], $akun->peran());
        $this->assertSame(1, DB::table('user_roles')->where('user_id', $akun->id)->count());

        // Halaman TU menampilkan kedua peran pada akun itu.
        $this->actingAs($tu)->get('/academic/guru')
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $p) => $p
                ->component('Academic/Guru/Index')
                ->where("akunPerGuru.{$guruId}.0.peran.0.nama", 'guru-mapel')
                ->where("akunPerGuru.{$guruId}.0.peran.1.nama", 'wali-kelas'));

        // Akun bisa membuka menu dari kedua peran.
        $this->assertNotSame(403, $this->actingAs($akun)->get('/input-nilai')->status());
        $this->assertNotSame(403, $this->actingAs($akun)->get('/wali/refleksi')->status());
        $this->actingAs($akun)->get('/bk/pemanggilan')->assertForbidden();
    }

    public function test_peran_utama_yang_sudah_dipakai_akun_lain_ditolak(): void
    {
        $tu = $this->user('tata-usaha');
        $guruId = $this->guru();
        $this->user('guru-mapel', $guruId);

        $this->actingAs($tu)->post("/academic/guru/{$guruId}/akun", [
            'username' => 'guru.dobel.'.Str::lower(Str::random(4)),
            'role_ids' => [$this->role('guru-mapel')->id],
            'password' => 'Rahasia#123',
        ])->assertSessionHas('error');

        $this->actingAs($tu)->post("/academic/guru/{$guruId}/akun", [
            'username' => 'guru.kosong',
            'role_ids' => [],
            'password' => 'Rahasia#123',
        ])->assertSessionHasErrors('role_ids');
    }

    public function test_tu_mengubah_peran_akun_yang_sudah_ada(): void
    {
        $tu = $this->user('tata-usaha');
        $guruId = $this->guru();
        $akun = $this->user('guru-mapel', $guruId);
        $bk = $this->role('bk');
        $wali = $this->role('wali-kelas');

        $this->actingAs($tu)->put("/academic/guru/akun/{$akun->id}/peran", [
            'role_ids' => [$wali->id, $bk->id],
        ])->assertSessionHas('sukses');

        $akun->refresh();
        $this->assertSame($wali->id, $akun->role_id);
        $this->assertSame(['wali-kelas', 'bk'], $akun->peran());

        // Kembali ke satu peran: peran tambahan terhapus.
        $this->actingAs($tu)->put("/academic/guru/akun/{$akun->id}/peran", [
            'role_ids' => [$bk->id],
        ])->assertSessionHas('sukses');
        $this->assertSame(['bk'], $akun->refresh()->peran());
        $this->assertSame(0, DB::table('user_roles')->where('user_id', $akun->id)->count());
    }

    public function test_ubah_peran_ditolak_bila_bentrok_atau_akun_tidak_ada(): void
    {
        $tu = $this->user('tata-usaha');
        $guruId = $this->guru();
        $akunGuru = $this->user('guru-mapel', $guruId);
        $akunWali = $this->user('wali-kelas', $guruId);

        // Peran utama wali-kelas sudah dipakai akun lain milik guru yang sama.
        $this->actingAs($tu)->put("/academic/guru/akun/{$akunGuru->id}/peran", [
            'role_ids' => [$this->role('wali-kelas')->id],
        ])->assertSessionHas('error');
        $this->assertSame(['wali-kelas'], $akunWali->refresh()->peran());

        // Akun tanpa guru (misalnya admin) dan akun yang tidak ada tidak bisa diubah di sini.
        $this->actingAs($tu)->put("/academic/guru/akun/{$tu->id}/peran", [
            'role_ids' => [$this->role('bk')->id],
        ])->assertSessionHas('error');
        $this->actingAs($tu)->put('/academic/guru/akun/'.Str::uuid().'/peran', [
            'role_ids' => [$this->role('bk')->id],
        ])->assertSessionHas('error');

        $this->actingAs($tu)->put("/academic/guru/akun/{$akunGuru->id}/peran", [
            'role_ids' => [],
        ])->assertSessionHasErrors('role_ids');
    }

    public function test_peran_tidak_dobel_dan_aman_bila_tabel_user_roles_belum_ada(): void
    {
        $akun = $this->user('guru-mapel');
        DB::table('user_roles')->insert([
            'id' => (string) Str::uuid(),
            'user_id' => $akun->id,
            'role_id' => $this->role('guru-mapel')->id,
            'created_at' => now(),
        ]);
        $this->assertSame(['guru-mapel'], $akun->peran(), 'peran utama yang juga ada di user_roles tidak dobel');

        // Database lama sebelum `npm run db:sync`: tabel belum ada, peran utama tetap jalan.
        DB::statement('ALTER TABLE user_roles RENAME TO user_roles_uji');
        User::lupakanCacheTabelPeran();
        $this->assertFalse(User::adaTabelPeranTambahan());
        $this->assertSame(['guru-mapel'], $akun->peran());

        $tu = $this->user('tata-usaha');
        $this->actingAs($tu)->get('/academic/guru')->assertOk();

        DB::statement('ALTER TABLE user_roles_uji RENAME TO user_roles');
        User::lupakanCacheTabelPeran();
    }

    public function test_admin_seeder_membuat_admin_dengan_semua_peran(): void
    {
        foreach (array_keys(self::SEMUA_PERAN) as $nama) {
            $this->role($nama);
        }
        DB::table('users')->where('username', 'admin')->delete();

        $this->seed(AdminSeeder::class);

        $admin = User::query()->where('username', 'admin')->firstOrFail();
        $this->assertSame($this->role('tata-usaha')->id, $admin->role_id);
        $peran = $admin->peran();
        sort($peran);
        $this->assertSame(array_keys(self::SEMUA_PERAN), $peran);
        $this->assertTrue(Hash::check(AdminSeeder::PASSWORD_DEMO, $admin->password_hash));

        // Peran yang hilang dipasang kembali, password tidak diubah.
        DB::table('user_roles')->where('user_id', $admin->id)->delete();
        $admin->forceFill(['password_hash' => Hash::make('PasswordBaru#1')])->save();
        $this->seed(AdminSeeder::class);
        $this->assertCount(8, $admin->refresh()->peran());
        $this->assertTrue(Hash::check('PasswordBaru#1', $admin->password_hash));

        // Admin bisa membuka halaman dari peran mana pun.
        foreach (['/academic/guru', '/input-nilai', '/wali/refleksi', '/bk/pemanggilan', '/kepsek/rekap-nilai-final', '/waka/kurikulum'] as $url) {
            $this->assertNotSame(403, $this->actingAs($admin)->get($url)->status(), $url);
        }
    }
}
