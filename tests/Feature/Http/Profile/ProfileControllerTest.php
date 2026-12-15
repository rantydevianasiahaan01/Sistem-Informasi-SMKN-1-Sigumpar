<?php

namespace Tests\Feature\Http\Profile;

use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

class ProfileControllerTest extends TestCase
{
    use DatabaseTransactions;

    private function buatUserDenganGuru(): User
    {
        $role = Role::firstOrCreate(['nama' => 'guru-mapel'], ['label' => 'Guru Mapel']);
        $tuRole = Role::firstOrCreate(['nama' => 'tata-usaha'], ['label' => 'Tata Usaha']);
        $pembuatId = User::query()->where('role_id', $tuRole->id)->value('id');

        if ($pembuatId === null && User::query()->exists()) {
            $pembuat = (new User)->forceFill([
                'id' => (string) Str::uuid(),
                'username' => 'tu.prof.'.Str::random(6),
                'nama_lengkap' => 'TU',
                'password_hash' => Hash::make('Rahasia#123'),
                'role_id' => $tuRole->id,
                'dibuat_oleh' => null,
                'is_aktif' => true,
                'harus_ganti_password' => false,
            ]);
            $pembuat->save();
            $pembuatId = $pembuat->id;
        }

        $guruId = (string) Str::uuid();
        DB::table('guru')->insert([
            'id' => $guruId,
            'nip' => 'PROF-'.Str::random(6),
            'nama_lengkap' => 'Guru Profil',
            'email' => 'profil@demo.local',
            'no_telepon' => '08123',
            'jabatan' => 'Guru',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $user = (new User)->forceFill([
            'id' => (string) Str::uuid(),
            'username' => 'prof.'.Str::random(6),
            'nama_lengkap' => 'Guru Profil',
            'password_hash' => Hash::make('Rahasia#123'),
            'role_id' => $role->id,
            'guru_id' => $guruId,
            'dibuat_oleh' => $pembuatId,
            'is_aktif' => true,
            'harus_ganti_password' => false,
        ]);
        $user->save();

        return $user;
    }

    public function test_menampilkan_halaman_profil_beserta_data_guru(): void
    {
        $user = $this->buatUserDenganGuru();

        $this->actingAs($user)
            ->get('/profile')
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->component('Profile/Index')
                ->where('guru.nama_lengkap', 'Guru Profil')
                ->where('guru.mata_pelajaran', null)
            );

        // Mapel yang diampu pada tahun ajaran aktif ikut tampil.
        DB::table('tahun_ajaran')->update(['is_active' => false]);
        $ta = (string) Str::uuid();
        DB::table('tahun_ajaran')->insert(['id' => $ta, 'label' => '2095/2096 Prof', 'is_active' => true]);
        $kelas = (string) Str::uuid();
        DB::table('kelas')->insert(['id' => $kelas, 'nama_kelas' => 'X Prof', 'tingkat' => 'X']);
        $rombel = (string) Str::uuid();
        DB::table('kelas_tahun_ajaran')->insert(['id' => $rombel, 'kelas_id' => $kelas, 'tahun_ajaran_id' => $ta]);
        foreach (['Pemrograman Web' => 'PW-PROF', 'Basis Data' => 'BD-PROF'] as $nama => $kode) {
            $mapel = (string) Str::uuid();
            DB::table('mata_pelajaran')->insert(['id' => $mapel, 'kode' => $kode, 'nama_mapel' => $nama, 'kkm' => 75]);
            DB::table('pengampu')->insert(['id' => (string) Str::uuid(), 'mapel_id' => $mapel, 'kelas_tahun_ajaran_id' => $rombel, 'guru_id' => $user->guru_id]);
        }

        $this->actingAs($user)
            ->get('/profile')
            ->assertInertia(fn (AssertableInertia $page) => $page->where('guru.mata_pelajaran', 'Basis Data, Pemrograman Web'));
    }

    public function test_dapat_mengunggah_mengganti_dan_menghapus_foto_profil(): void
    {
        Storage::fake('public');
        $user = $this->buatUserDenganGuru();

        $this->actingAs($user)
            ->post('/profile/foto', ['foto' => UploadedFile::fake()->image('satu.png')])
            ->assertRedirect();

        $user->refresh();
        $this->assertNotNull($user->foto_profil);
        $pathPertama = str_replace('/storage/', '', (string) $user->foto_profil);
        Storage::disk('public')->assertExists($pathPertama);

        $this->actingAs($user)
            ->post('/profile/foto', ['foto' => UploadedFile::fake()->image('dua.jpg')])
            ->assertRedirect();

        Storage::disk('public')->assertMissing($pathPertama);

        $this->actingAs($user)
            ->delete('/profile/foto')
            ->assertRedirect();

        $user->refresh();
        $this->assertNull($user->foto_profil);
    }
}
