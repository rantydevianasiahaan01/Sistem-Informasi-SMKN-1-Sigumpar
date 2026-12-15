<?php

namespace Tests\Feature\Http\Academic;

use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

class AcademicBatchATest extends TestCase
{
    use DatabaseTransactions;

    private function userTu(): User
    {
        $role = Role::firstOrCreate(['nama' => 'tata-usaha'], ['label' => 'Tata Usaha']);
        $user = (new User)->forceFill([
            'id' => (string) Str::uuid(),
            'username' => 'tu.batcha.'.Str::random(6),
            'nama_lengkap' => 'TU Batch A',
            'password_hash' => Hash::make('Rahasia#123'),
            'role_id' => $role->id,
            'dibuat_oleh' => null,
            'is_aktif' => true,
            'harus_ganti_password' => false,
        ]);
        $user->save();

        return $user;
    }

    public function test_crud_kelas_dan_rombel(): void
    {
        $tu = $this->userTu();
        DB::table('tahun_ajaran')->insert([
            'id' => (string) Str::uuid(),
            'label' => '2090/2091',
            'is_active' => true,
        ]);

        $this->actingAs($tu)->get('/academic/kelas')
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $p) => $p->component('Academic/Kelas/Index'));

        $this->actingAs($tu)->post('/academic/kelas', [
            'nama_kelas' => 'XII RPL 9',
            'tingkat' => 'XII',
            'jurusan' => 'RPL',
        ])->assertRedirect();

        $kelas = DB::table('kelas')->where('nama_kelas', 'XII RPL 9')->first();
        $this->assertNotNull($kelas);

        $this->actingAs($tu)->put("/academic/kelas/{$kelas->id}", [
            'nama_kelas' => 'XII RPL 10',
            'tingkat' => 'XII',
        ])->assertRedirect();

        // Masih terhubung dengan kelas_tahun_ajaran -> ditolak
        $this->actingAs($tu)->delete("/academic/kelas/{$kelas->id}")
            ->assertSessionHas('error');

        DB::table('kelas_tahun_ajaran')->where('kelas_id', $kelas->id)->delete();

        $this->actingAs($tu)->put("/academic/kelas/{$kelas->id}", [
            'nama_kelas' => 'XII RPL 10',
            'tingkat' => 'XII',
        ])->assertRedirect();

        DB::table('kelas_tahun_ajaran')->where('kelas_id', $kelas->id)->delete();
        $this->actingAs($tu)->delete("/academic/kelas/{$kelas->id}")
            ->assertSessionHas('sukses');
    }

    public function test_crud_mapel(): void
    {
        $tu = $this->userTu();

        $this->actingAs($tu)->get('/academic/mapel')
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $p) => $p->component('Academic/Mapel/Index'));

        $this->actingAs($tu)->post('/academic/mapel', [
            'kode' => 'TST-01',
            'nama_mapel' => 'Basis Data',
            'kkm' => 75,
        ])->assertRedirect();

        $mapel = DB::table('mata_pelajaran')->where('kode', 'TST-01')->first();
        $this->assertNotNull($mapel);

        $this->actingAs($tu)->put("/academic/mapel/{$mapel->id}", [
            'kode' => 'TST-01',
            'nama_mapel' => 'Basis Data Lanjut',
            'kkm' => 80,
        ])->assertRedirect();

        $this->actingAs($tu)->delete("/academic/mapel/{$mapel->id}")
            ->assertSessionHas('sukses');
    }

    public function test_crud_guru_dan_buat_akun(): void
    {
        $tu = $this->userTu();

        $this->actingAs($tu)->get('/academic/guru')
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $p) => $p->component('Academic/Guru/Index'));

        $this->actingAs($tu)->post('/academic/guru', [
            'nip' => 'NIP-9999',
            'nama_lengkap' => 'Guru Uji',
            'email' => 'guru.uji@demo.local',
            'jabatan' => 'Guru Produktif',
        ])->assertRedirect();

        $guru = DB::table('guru')->where('nip', 'NIP-9999')->first();
        $this->assertNotNull($guru);

        $this->actingAs($tu)->put("/academic/guru/{$guru->id}", [
            'nip' => 'NIP-9999',
            'nama_lengkap' => 'Guru Uji Update',
        ])->assertRedirect();

        $roleGuru = Role::firstOrCreate(['nama' => 'guru-mapel'], ['label' => 'Guru Mapel']);
        $this->actingAs($tu)->post("/academic/guru/{$guru->id}/akun", [
            'username' => 'guru.uji.'.Str::random(5),
            'role_id' => $roleGuru->id,
            'password' => 'Rahasia#123',
        ])->assertSessionHas('sukses');

        // Duplikat peran untuk guru yang sama -> error
        $this->actingAs($tu)->post("/academic/guru/{$guru->id}/akun", [
            'username' => 'guru.uji2.'.Str::random(5),
            'role_id' => $roleGuru->id,
            'password' => 'Rahasia#123',
        ])->assertSessionHas('error');

        // Guru tidak ditemukan
        $this->actingAs($tu)->post('/academic/guru/'.Str::uuid().'/akun', [
            'username' => 'x',
            'role_id' => $roleGuru->id,
            'password' => 'Rahasia#123',
        ])->assertSessionHas('error');

        // Guru masih punya akun -> tidak bisa hapus
        $this->actingAs($tu)->delete("/academic/guru/{$guru->id}")
            ->assertSessionHas('error');

        DB::table('users')->where('guru_id', $guru->id)->delete();
        $this->actingAs($tu)->delete("/academic/guru/{$guru->id}")
            ->assertSessionHas('sukses');
    }

    public function test_crud_siswa(): void
    {
        $tu = $this->userTu();
        $taId = (string) Str::uuid();
        DB::table('tahun_ajaran')->insert(['id' => $taId, 'label' => '2091/2092', 'is_active' => true]);
        $kelasId = (string) Str::uuid();
        DB::table('kelas')->insert(['id' => $kelasId, 'nama_kelas' => 'X Uji', 'tingkat' => 'X']);
        $rombelId = (string) Str::uuid();
        DB::table('kelas_tahun_ajaran')->insert(['id' => $rombelId, 'kelas_id' => $kelasId, 'tahun_ajaran_id' => $taId]);

        $this->actingAs($tu)->get('/academic/siswa')
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $p) => $p->component('Academic/Siswa/Index'));

        $this->actingAs($tu)->post('/academic/siswa', [
            'nisn' => 'NISN-9999',
            'nama_lengkap' => 'Siswa Uji',
            'jenis_kelamin' => 'L',
            'kelas_tahun_ajaran_id' => $rombelId,
        ])->assertRedirect();

        $siswa = DB::table('siswa')->where('nisn', 'NISN-9999')->first();
        $this->assertNotNull($siswa);

        $this->actingAs($tu)->put("/academic/siswa/{$siswa->id}", [
            'nisn' => 'NISN-9999',
            'nama_lengkap' => 'Siswa Uji Update',
            'jenis_kelamin' => 'P',
            'kelas_tahun_ajaran_id' => $rombelId,
        ])->assertRedirect();

        $this->actingAs($tu)->delete("/academic/siswa/{$siswa->id}")
            ->assertSessionHas('sukses');
    }
}
