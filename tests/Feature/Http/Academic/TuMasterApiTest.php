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

/**
 * API data master Tata Usaha `/academic/api/*`: tahun ajaran, kelas, siswa, mapel, guru.
 * Tampilan lama, data di PDM v2 (rombel tahun aktif, pengampu).
 */
final class TuMasterApiTest extends TestCase
{
    use DatabaseTransactions;

    private User $tu;

    private string $ta;

    protected function setUp(): void
    {
        parent::setUp();
        User::lupakanCacheTabelPeran();
        $this->tu = $this->buatUser('tata-usaha');
        DB::table('tahun_ajaran')->update(['is_active' => false]);
        $this->ta = $this->buatTahun('2090/2091', true);
    }

    private function role(string $nama): Role
    {
        return Role::firstOrCreate(['nama' => $nama], ['label' => Str::headline($nama)]);
    }

    private function buatUser(string $peran, ?string $guruId = null): User
    {
        $user = (new User)->forceFill([
            'id' => (string) Str::uuid(),
            'username' => 'uji.tu.'.Str::lower(Str::random(8)),
            'nama_lengkap' => 'Uji TU',
            'password_hash' => Hash::make('Rahasia#123'),
            'role_id' => $this->role($peran)->id,
            'guru_id' => $guruId,
            'dibuat_oleh' => null,
            'is_aktif' => true,
            'harus_ganti_password' => false,
        ]);
        $user->save();

        return $user;
    }

    private function buatTahun(string $label, bool $aktif = false): string
    {
        $id = (string) Str::uuid();
        DB::table('tahun_ajaran')->insert(['id' => $id, 'label' => $label, 'is_active' => $aktif]);

        return $id;
    }

    private function buatGuru(string $nama, ?string $nip = null): string
    {
        $id = (string) Str::uuid();
        DB::table('guru')->insert(['id' => $id, 'nip' => $nip, 'nama_lengkap' => $nama, 'created_at' => now(), 'updated_at' => now()]);

        return $id;
    }

    private function buatKelas(string $nama, string $tingkat = 'X'): string
    {
        $id = (string) Str::uuid();
        DB::table('kelas')->insert(['id' => $id, 'nama_kelas' => $nama, 'tingkat' => $tingkat]);

        return $id;
    }

    private function rombel(string $kelas, ?string $ta = null): ?string
    {
        $id = DB::table('kelas_tahun_ajaran')->where('kelas_id', $kelas)->where('tahun_ajaran_id', $ta ?? $this->ta)->value('id');

        return is_string($id) ? $id : null;
    }

    public function test_halaman_dan_hak_akses(): void
    {
        foreach (['tahun-ajaran' => 'TahunAjaran', 'kelas' => 'Kelas', 'mapel' => 'Mapel', 'guru' => 'Guru', 'siswa' => 'Siswa'] as $url => $komponen) {
            $this->actingAs($this->tu)->get("/academic/{$url}")->assertOk()
                ->assertInertia(fn (AssertableInertia $p) => $p->component("Academic/{$komponen}/Index"));
        }
        $this->actingAs($this->buatUser('guru-mapel'))->getJson('/academic/api/siswa')->assertForbidden();
    }

    public function test_tahun_ajaran(): void
    {
        $api = $this->actingAs($this->tu);
        $api->getJson('/academic/api/tahun-ajaran')->assertOk()->assertJsonFragment(['label' => '2090/2091', 'is_active' => true]);

        $api->postJson('/academic/api/tahun-ajaran', ['label' => ' '])->assertStatus(400)->assertJsonPath('message', 'Label tahun ajaran wajib diisi');
        $api->postJson('/academic/api/tahun-ajaran', ['label' => str_repeat('9', 21)])->assertStatus(400)->assertJsonPath('message', 'Label tahun ajaran maksimal 20 karakter');
        $api->postJson('/academic/api/tahun-ajaran', ['label' => '2091/2092', 'tanggal_mulai' => '2091-13-01'])
            ->assertStatus(400)->assertJsonPath('message', 'Tanggal mulai harus berformat YYYY-MM-DD');
        $api->postJson('/academic/api/tahun-ajaran', ['label' => '2091/2092', 'tanggal_mulai' => '2091-07-01', 'tanggal_selesai' => '2091-06-30'])
            ->assertStatus(400)->assertJsonPath('message', 'Tanggal selesai tidak boleh sebelum tanggal mulai');
        $api->postJson('/academic/api/tahun-ajaran', ['label' => '2090/2091'])->assertStatus(409)->assertJsonPath('message', 'Label tahun ajaran sudah dipakai');

        // Tahun baru yang dijadikan aktif menonaktifkan tahun lain.
        $baru = $api->postJson('/academic/api/tahun-ajaran', ['label' => '2091/2092', 'tanggal_mulai' => '2091-07-01', 'tanggal_selesai' => '2092-06-30', 'is_active' => true])
            ->assertCreated()->json('data.id');
        $this->assertFalse((bool) DB::table('tahun_ajaran')->where('id', $this->ta)->value('is_active'));
        $this->assertTrue((bool) DB::table('tahun_ajaran')->where('id', $baru)->value('is_active'));

        $api->putJson('/academic/api/tahun-ajaran/bukan-uuid', ['label' => 'x'])->assertNotFound()->assertJsonPath('message', 'Tahun ajaran tidak ditemukan');
        $api->putJson('/academic/api/tahun-ajaran/'.Str::uuid(), ['label' => 'x'])->assertNotFound();
        $api->putJson("/academic/api/tahun-ajaran/{$this->ta}", ['label' => '2090/2091', 'is_active' => true])->assertOk();
        $this->assertTrue((bool) DB::table('tahun_ajaran')->where('id', $this->ta)->value('is_active'));
        $this->assertFalse((bool) DB::table('tahun_ajaran')->where('id', $baru)->value('is_active'));

        $api->putJson("/academic/api/tahun-ajaran/{$baru}/aktifkan")->assertOk()->assertJsonPath('message', 'Tahun ajaran berhasil diaktifkan');
        $this->assertSame(1, DB::table('tahun_ajaran')->where('is_active', true)->count());

        // Dipakai rombel -> tidak bisa dihapus; tahun kosong bisa.
        DB::table('kelas_tahun_ajaran')->insert(['id' => (string) Str::uuid(), 'kelas_id' => $this->buatKelas('X TA Uji'), 'tahun_ajaran_id' => $this->ta]);
        $api->deleteJson("/academic/api/tahun-ajaran/{$this->ta}")->assertStatus(409)
            ->assertJsonPath('message', 'Tahun ajaran masih dipakai kelas/rombel atau data lain sehingga tidak bisa dihapus');
        $kosong = $this->buatTahun('2099/2100');
        $api->deleteJson("/academic/api/tahun-ajaran/{$kosong}")->assertOk();
        $this->assertFalse(DB::table('tahun_ajaran')->where('id', $kosong)->exists());
    }

    public function test_galat_database_lain_tidak_disamarkan(): void
    {
        DB::statement('ALTER TABLE tahun_ajaran RENAME COLUMN tanggal_mulai TO tanggal_mulai_uji');
        $this->actingAs($this->tu)->postJson('/academic/api/tahun-ajaran', ['label' => '2093/2094'])->assertStatus(500);
    }

    public function test_kelas_dan_wali_kelas_di_tahun_aktif(): void
    {
        $api = $this->actingAs($this->tu);
        $wali = $this->buatGuru('Wali Uji Kelas');
        $this->buatUser('wali-kelas', $wali);
        $bukanWali = $this->buatGuru('Guru Bukan Wali');
        $this->buatUser('guru-mapel', $bukanWali);
        $tambahan = $this->buatGuru('Guru Wali Tambahan');
        $akunTambahan = $this->buatUser('guru-mapel', $tambahan);
        $akunTambahan->aturPeran([$this->role('guru-mapel')->id, $this->role('wali-kelas')->id]);

        $api->getJson('/academic/api/guru/opsi?peran=admin')->assertStatus(400)->assertJsonPath('message', 'Peran harus wali-kelas atau guru-mapel');
        $opsi = $api->getJson('/academic/api/guru/opsi?peran=wali-kelas')->assertOk()->json('data.*.id');
        $this->assertContains($wali, $opsi);
        $this->assertContains($tambahan, $opsi, 'peran tambahan (user_roles) ikut dihitung');
        $this->assertNotContains($bukanWali, $opsi);

        foreach ([
            [['nama_kelas' => ' ', 'tingkat' => 'X'], 'Nama kelas wajib diisi'],
            [['nama_kelas' => 'RPL 1', 'tingkat' => ''], 'Tingkat kelas wajib diisi'],
            [['nama_kelas' => 'RPL 1', 'tingkat' => 'XIII'], 'Tingkat kelas harus X, XI, atau XII'],
            [['nama_kelas' => str_repeat('A', 50), 'tingkat' => 'X'], 'Nama kelas maksimal 50 karakter'],
            [['nama_kelas' => 'RPL 1', 'tingkat' => 'X', 'wali_kelas_id' => 'x'], 'Wali kelas tidak ditemukan'],
        ] as [$isian, $pesan]) {
            $api->postJson('/academic/api/kelas', $isian)->assertStatus(400)->assertJsonPath('message', $pesan);
        }

        // Nama diawali tingkat; awalan tingkat lama diganti.
        $id = $api->postJson('/academic/api/kelas', ['nama_kelas' => '  xi   rpl  7 ', 'tingkat' => 'xii', 'wali_kelas_id' => $wali])
            ->assertCreated()->assertJsonPath('data.nama_kelas', 'XII rpl 7')->json('data.id');
        $this->assertSame($wali, DB::table('kelas_tahun_ajaran')->where('id', $this->rombel($id))->value('wali_kelas_guru_id'));

        $api->getJson('/academic/api/kelas')->assertOk()->assertJsonFragment(['id' => $id, 'wali_kelas_id' => $wali, 'wali_kelas_nama' => 'Wali Uji Kelas']);
        $lain = $this->buatTahun('2088/2089');
        $api->getJson("/academic/api/kelas?tahun_ajaran_id={$lain}")->assertOk()->assertJsonFragment(['id' => $id, 'wali_kelas_id' => null]);
        $api->getJson('/academic/api/kelas?tahun_ajaran_id='.Str::uuid())->assertNotFound();

        $api->putJson('/academic/api/kelas/'.Str::uuid(), ['nama_kelas' => 'A', 'tingkat' => 'X'])->assertNotFound()->assertJsonPath('message', 'Kelas tidak ditemukan');
        $api->putJson("/academic/api/kelas/{$id}", ['nama_kelas' => 'RPL 8', 'tingkat' => 'XII'])->assertOk();
        $this->assertSame('XII RPL 8', DB::table('kelas')->where('id', $id)->value('nama_kelas'));
        $this->assertNull(DB::table('kelas_tahun_ajaran')->where('id', $this->rombel($id))->value('wali_kelas_guru_id'));

        // Tanpa tahun aktif: kelas tetap tersimpan, tanpa rombel.
        DB::table('tahun_ajaran')->update(['is_active' => false]);
        $tanpa = $api->postJson('/academic/api/kelas', ['nama_kelas' => 'TKJ 9', 'tingkat' => 'X', 'wali_kelas_id' => $wali])->assertCreated()->json('data.id');
        $this->assertFalse(DB::table('kelas_tahun_ajaran')->where('kelas_id', $tanpa)->exists());
        DB::table('tahun_ajaran')->where('id', $this->ta)->update(['is_active' => true]);

        // Rombel kosong ikut terhapus; rombel berisi siswa menahan kelas.
        $api->deleteJson("/academic/api/kelas/{$id}")->assertOk();
        $this->assertFalse(DB::table('kelas')->where('id', $id)->exists());
        $isi = $this->buatKelas('X Berisi');
        $siswa = (string) Str::uuid();
        DB::table('siswa')->insert(['id' => $siswa, 'nisn' => 'K'.Str::random(9), 'nama_lengkap' => 'Siswa Kelas', 'created_at' => now(), 'updated_at' => now()]);
        $rombel = (string) Str::uuid();
        DB::table('kelas_tahun_ajaran')->insert(['id' => $rombel, 'kelas_id' => $isi, 'tahun_ajaran_id' => $this->ta]);
        DB::table('siswa_kelas_tahun_ajaran')->insert(['id' => (string) Str::uuid(), 'siswa_id' => $siswa, 'kelas_tahun_ajaran_id' => $rombel, 'status' => 'aktif']);
        $api->deleteJson("/academic/api/kelas/{$isi}")->assertStatus(409)
            ->assertJsonPath('message', 'Kelas masih dipakai siswa, mata pelajaran, atau data lain sehingga tidak bisa dihapus');
        $this->assertTrue(DB::table('kelas_tahun_ajaran')->where('id', $rombel)->exists(), 'dibatalkan seluruhnya');
    }

    public function test_opsi_wali_tetap_jalan_tanpa_tabel_user_roles(): void
    {
        $wali = $this->buatGuru('Wali Tanpa Tabel');
        $this->buatUser('wali-kelas', $wali);
        DB::statement('ALTER TABLE user_roles RENAME TO user_roles_uji_tu');
        User::lupakanCacheTabelPeran();

        $opsi = $this->actingAs($this->tu)->getJson('/academic/api/guru/opsi?peran=wali-kelas')->assertOk()->json('data.*.id');
        $this->assertContains($wali, $opsi);

        DB::statement('ALTER TABLE user_roles_uji_tu RENAME TO user_roles');
        User::lupakanCacheTabelPeran();
    }

    public function test_siswa_dan_penempatan_kelas(): void
    {
        $api = $this->actingAs($this->tu);
        $kelasA = $this->buatKelas('X Siswa A');
        $kelasB = $this->buatKelas('X Siswa B');

        $api->postJson('/academic/api/siswa', ['nisn' => '', 'nama_lengkap' => 'A'])->assertStatus(400)->assertJsonPath('message', 'NISN wajib diisi');
        $api->postJson('/academic/api/siswa', ['nisn' => str_repeat('1', 21), 'nama_lengkap' => 'A'])->assertStatus(400)->assertJsonPath('message', 'NISN maksimal 20 karakter');
        $api->postJson('/academic/api/siswa', ['nisn' => '1', 'nama_lengkap' => ''])->assertStatus(400)->assertJsonPath('message', 'Nama lengkap wajib diisi');
        $api->postJson('/academic/api/siswa', ['nisn' => '1', 'nama_lengkap' => 'A', 'kelas_id' => Str::uuid()->toString()])
            ->assertStatus(400)->assertJsonPath('message', 'Kelas tidak ditemukan');

        $nisn = 'U'.Str::random(9);
        $id = $api->postJson('/academic/api/siswa', ['nisn' => $nisn, 'nama_lengkap' => 'Siswa Uji TU', 'kelas_id' => $kelasA])->assertCreated()->json('data.id');
        $api->postJson('/academic/api/siswa', ['nisn' => $nisn, 'nama_lengkap' => 'Kembar'])->assertStatus(409)->assertJsonPath('message', 'NISN sudah terdaftar');
        $tanpaKelas = $api->postJson('/academic/api/siswa', ['nisn' => 'V'.Str::random(9), 'nama_lengkap' => 'Siswa Tanpa Kelas'])->assertCreated()->json('data.id');

        $api->getJson('/academic/api/siswa')->assertOk()
            ->assertJsonFragment(['id' => $id, 'kelas_id' => $kelasA, 'nama_kelas' => 'X Siswa A'])
            ->assertJsonFragment(['id' => $tanpaKelas, 'kelas_id' => null]);

        // Ganti kelas di tahun aktif: penempatan lama menjadi `pindah`.
        $api->putJson('/academic/api/siswa/'.Str::uuid(), ['nisn' => '1', 'nama_lengkap' => 'A'])->assertNotFound()->assertJsonPath('message', 'Siswa tidak ditemukan');
        $api->putJson("/academic/api/siswa/{$id}", ['nisn' => $nisn, 'nama_lengkap' => 'Siswa Uji Ubah', 'kelas_id' => $kelasB])->assertOk();
        $status = DB::table('siswa_kelas_tahun_ajaran')->where('siswa_id', $id)->pluck('status', 'kelas_tahun_ajaran_id');
        $this->assertSame('pindah', $status[$this->rombel($kelasA)]);
        $this->assertSame('aktif', $status[$this->rombel($kelasB)]);

        // Naik/pindah kelas: kembali ke rombel lama mengaktifkannya lagi.
        $api->postJson("/academic/api/siswa/{$id}/pindah-kelas", ['tahun_ajaran_id' => $this->ta])->assertStatus(400)
            ->assertJsonPath('message', 'Pilih tahun ajaran dan kelas tujuan terlebih dahulu');
        $api->postJson("/academic/api/siswa/{$id}/pindah-kelas", ['tahun_ajaran_id' => $this->ta, 'kelas_id' => $kelasA])->assertOk();
        $this->assertSame('aktif', DB::table('siswa_kelas_tahun_ajaran')->where('siswa_id', $id)->where('kelas_tahun_ajaran_id', $this->rombel($kelasA))->value('status'));
        $this->assertSame('pindah', DB::table('siswa_kelas_tahun_ajaran')->where('siswa_id', $id)->where('kelas_tahun_ajaran_id', $this->rombel($kelasB))->value('status'));
        $berikut = $this->buatTahun('2091/2092');
        $api->postJson("/academic/api/siswa/{$id}/pindah-kelas", ['tahun_ajaran_id' => $berikut, 'kelas_id' => $kelasB])->assertOk();
        $api->getJson("/academic/api/siswa?tahun_ajaran_id={$berikut}")->assertOk()->assertJsonFragment(['id' => $id, 'kelas_id' => $kelasB]);

        // Penempatan ikut terhapus; data terkait lain menahan siswa.
        $api->deleteJson("/academic/api/siswa/{$id}")->assertOk();
        $this->assertFalse(DB::table('siswa')->where('id', $id)->exists());
        DB::table('orang_tua')->insert(['id' => (string) Str::uuid(), 'siswa_id' => $tanpaKelas, 'nama' => 'Ayah Uji', 'hubungan' => 'ayah']);
        $api->deleteJson("/academic/api/siswa/{$tanpaKelas}")->assertStatus(409)
            ->assertJsonPath('message', 'Siswa masih memiliki data terkait (nilai, absensi, BK, dll) sehingga tidak bisa dihapus');
    }

    public function test_mapel_dengan_kelas_dan_guru_mapel(): void
    {
        $api = $this->actingAs($this->tu);
        $kelasA = $this->buatKelas('X Mapel A');
        $kelasB = $this->buatKelas('X Mapel B');
        $guru = $this->buatGuru('Guru Mapel Uji');

        $api->postJson('/academic/api/mapel', ['nama_mapel' => ''])->assertStatus(400)->assertJsonPath('message', 'Nama mata pelajaran wajib diisi');
        $api->postJson('/academic/api/mapel', ['nama_mapel' => 'Fisika Uji', 'kelas_id' => $kelasA])->assertStatus(400)
            ->assertJsonPath('message', 'Kelas dan guru mapel harus diisi bersamaan');

        // Mapel tanpa kelas, lalu nama yang sama ditolak.
        $api->postJson('/academic/api/mapel', ['nama_mapel' => 'Kimia  Uji'])->assertCreated();
        $api->postJson('/academic/api/mapel', ['nama_mapel' => 'kimia uji'])->assertStatus(409)->assertJsonPath('message', 'Mata pelajaran sudah terdaftar');
        $kimia = DB::table('mata_pelajaran')->where('nama_mapel', 'Kimia Uji')->value('id');
        $this->assertIsString($kimia);

        // Mapel + kelas + guru membuat pengampu di rombel aktif; nama dipakai bersama.
        $p1 = $api->postJson('/academic/api/mapel', ['nama_mapel' => 'Fisika Uji', 'kelas_id' => $kelasA, 'guru_id' => $guru])->assertCreated()->json('data.pengampu_id');
        $p2 = $api->postJson('/academic/api/mapel', ['nama_mapel' => 'fisika uji', 'kelas_id' => $kelasB, 'guru_id' => $guru])->assertCreated()->json('data.pengampu_id');
        $fisika = DB::table('pengampu')->where('id', $p1)->value('mapel_id');
        $this->assertSame($fisika, DB::table('pengampu')->where('id', $p2)->value('mapel_id'));
        $api->postJson('/academic/api/mapel', ['nama_mapel' => 'Fisika Uji', 'kelas_id' => $kelasA, 'guru_id' => $guru])->assertStatus(409)
            ->assertJsonPath('message', 'Mata pelajaran ini sudah punya guru di kelas tersebut');

        $api->getJson('/academic/api/mapel')->assertOk()
            ->assertJsonFragment(['id' => "p-{$p1}", 'nama_kelas' => 'X Mapel A', 'nama_guru' => 'Guru Mapel Uji'])
            ->assertJsonFragment(['id' => "m-{$kimia}", 'nama_kelas' => null]);

        // Ganti nama saat nama lama masih dipakai kelas lain -> mapel baru khusus baris ini.
        $api->putJson("/academic/api/mapel/p-{$p2}", ['nama_mapel' => 'Fisika Terapan', 'kelas_id' => $kelasB, 'guru_id' => $guru])->assertOk();
        $terapan = DB::table('pengampu')->where('id', $p2)->value('mapel_id');
        $this->assertNotSame($fisika, $terapan);
        $this->assertSame('Fisika Uji', DB::table('mata_pelajaran')->where('id', $fisika)->value('nama_mapel'));
        // Satu-satunya pemakai -> nama diganti di tempat.
        $api->putJson("/academic/api/mapel/p-{$p2}", ['nama_mapel' => 'Fisika Lanjut', 'kelas_id' => $kelasB, 'guru_id' => $guru])->assertOk();
        $this->assertSame('Fisika Lanjut', DB::table('mata_pelajaran')->where('id', $terapan)->value('nama_mapel'));
        // Nama mapel lain yang sudah ada -> pindah ke mapel itu.
        $api->putJson("/academic/api/mapel/p-{$p2}", ['nama_mapel' => 'KIMIA UJI', 'kelas_id' => $kelasB, 'guru_id' => $guru])->assertOk();
        $this->assertSame($kimia, DB::table('pengampu')->where('id', $p2)->value('mapel_id'));
        // Bentrok dengan pengampu lain di kelas yang sama.
        $api->putJson("/academic/api/mapel/p-{$p2}", ['nama_mapel' => 'Fisika Uji', 'kelas_id' => $kelasA, 'guru_id' => $guru])->assertStatus(409);
        // Kelas & guru dikosongkan -> pengampu dihapus, mapel tetap.
        $api->putJson("/academic/api/mapel/p-{$p2}", ['nama_mapel' => 'Kimia Uji'])->assertOk();
        $this->assertFalse(DB::table('pengampu')->where('id', $p2)->exists());
        $this->assertTrue(DB::table('mata_pelajaran')->where('id', $kimia)->exists());

        // Baris mapel tanpa pengampu: ganti nama (bentrok ditolak) dan tambahkan kelas.
        $api->putJson("/academic/api/mapel/m-{$kimia}", ['nama_mapel' => 'Fisika Uji'])->assertStatus(409)->assertJsonPath('message', 'Mata pelajaran dengan nama itu sudah ada');
        $api->putJson("/academic/api/mapel/m-{$kimia}", ['nama_mapel' => 'Kimia Dasar', 'kelas_id' => $kelasB, 'guru_id' => $guru])->assertOk();
        $this->assertTrue(DB::table('pengampu')->where('mapel_id', $kimia)->exists());
        $api->putJson("/academic/api/mapel/m-{$kimia}", ['nama_mapel' => 'Kimia Dasar'])->assertOk();

        // Id baris tidak dikenal.
        $api->putJson('/academic/api/mapel/x-1', ['nama_mapel' => 'A'])->assertNotFound()->assertJsonPath('message', 'Mata pelajaran tidak ditemukan');
        $api->deleteJson('/academic/api/mapel/p-'.Str::uuid())->assertNotFound();

        // Hapus: mapel yang masih punya pengampu ditolak; pengampu lalu mapel kosong bisa.
        $api->deleteJson("/academic/api/mapel/m-{$fisika}")->assertStatus(409)
            ->assertJsonPath('message', 'Mata pelajaran masih dipakai jadwal, nilai, atau data lain sehingga tidak bisa dihapus');
        $api->deleteJson("/academic/api/mapel/p-{$p1}")->assertOk();
        $api->deleteJson("/academic/api/mapel/m-{$fisika}")->assertOk();
        $this->assertFalse(DB::table('mata_pelajaran')->where('id', $fisika)->exists());

        // Tanpa tahun aktif kelas tidak bisa dipilih.
        DB::table('tahun_ajaran')->update(['is_active' => false]);
        $api->postJson('/academic/api/mapel', ['nama_mapel' => 'Biologi Uji', 'kelas_id' => $kelasA, 'guru_id' => $guru])->assertStatus(400)
            ->assertJsonPath('message', 'Belum ada tahun ajaran aktif. Aktifkan tahun ajaran dahulu sebelum memilih kelas.');
    }

    public function test_guru_dan_akun_login(): void
    {
        $api = $this->actingAs($this->tu);
        $this->role('guru-mapel');
        $this->role('wali-kelas');

        $api->getJson('/academic/api/peran')->assertOk()->assertJsonFragment(['nama' => 'wali-kelas']);

        foreach ([
            [['nama_lengkap' => ''], 'Nama lengkap wajib diisi'],
            [['nama_lengkap' => 'A', 'nip' => str_repeat('1', 31)], 'NIP maksimal 30 karakter'],
            [['nama_lengkap' => 'A', 'email' => 'bukan-email'], 'Format email tidak valid'],
            [['nama_lengkap' => 'A', 'akun' => ['buat' => true, 'username' => '']], 'Username wajib diisi'],
            [['nama_lengkap' => 'A', 'akun' => ['buat' => true, 'username' => 'guru.uji.tu', 'password' => 'pendek']], 'Password minimal 8 karakter'],
            [['nama_lengkap' => 'A', 'akun' => ['buat' => true, 'username' => 'guru.uji.tu', 'password' => 'Rahasia#123', 'roles' => []]], 'Pilih minimal satu hak akses'],
            [['nama_lengkap' => 'A', 'akun' => ['buat' => true, 'username' => 'guru.uji.tu', 'password' => 'Rahasia#123', 'roles' => ['penyihir']]], 'Hak akses "penyihir" tidak dikenal'],
        ] as [$isian, $pesan]) {
            $api->postJson('/academic/api/guru', $isian)->assertStatus(400)->assertJsonPath('message', $pesan);
        }
        $api->postJson('/academic/api/guru', ['nama_lengkap' => 'A', 'akun' => ['buat' => true, 'username' => $this->tu->username]])
            ->assertStatus(409)->assertJsonPath('message', 'Username sudah dipakai');

        // Guru + akun dua peran dalam satu langkah.
        $id = $api->postJson('/academic/api/guru', [
            'nip' => 'NIP-UJI-TU-1', 'nama_lengkap' => 'Guru Uji TU', 'email' => 'guru@uji.sch.id', 'no_telepon' => '0812',
            'akun' => ['buat' => true, 'username' => 'Guru.Uji.TU', 'password' => 'Rahasia#123', 'roles' => ['guru-mapel', 'wali-kelas']],
        ])->assertCreated()->assertJsonPath('message', 'Guru baru dan akun login "guru.uji.tu" berhasil dibuat')->json('data.id');
        $akun = User::query()->where('username', 'guru.uji.tu')->firstOrFail();
        $this->assertSame($id, $akun->guru_id);
        $this->assertSame(['guru-mapel', 'wali-kelas'], $akun->peran());
        $this->assertTrue((bool) $akun->harus_ganti_password);

        $api->postJson('/academic/api/guru', ['nip' => 'NIP-UJI-TU-1', 'nama_lengkap' => 'Kembar'])->assertStatus(400)->assertJsonPath('message', 'NIP sudah terdaftar');
        $tanpaAkun = $api->postJson('/academic/api/guru', ['nama_lengkap' => 'Guru Tanpa Akun'])->assertCreated()
            ->assertJsonPath('message', 'Guru baru berhasil ditambahkan')->json('data.id');

        // Daftar: akun, peran, dan mapel dari menu Mata Pelajaran.
        $kelas = $this->buatKelas('X Guru Uji');
        $mapel = (string) Str::uuid();
        DB::table('mata_pelajaran')->insert(['id' => $mapel, 'nama_mapel' => 'Informatika Uji']);
        $rombel = (string) Str::uuid();
        DB::table('kelas_tahun_ajaran')->insert(['id' => $rombel, 'kelas_id' => $kelas, 'tahun_ajaran_id' => $this->ta]);
        DB::table('pengampu')->insert(['id' => (string) Str::uuid(), 'mapel_id' => $mapel, 'kelas_tahun_ajaran_id' => $rombel, 'guru_id' => $id]);
        $daftar = collect($api->getJson('/academic/api/guru')->assertOk()->json('data'))->keyBy('id');
        $this->assertSame(['guru-mapel', 'wali-kelas'], $daftar[$id]['akun']['roles']);
        $this->assertSame(['Informatika Uji (X Guru Uji)'], $daftar[$id]['mapel']);
        $this->assertNull($daftar[$tanpaAkun]['akun']);

        // Ubah guru yang punya akun: peran dan reset password.
        $api->putJson('/academic/api/guru/'.Str::uuid(), ['nama_lengkap' => 'A'])->assertNotFound()->assertJsonPath('message', 'Data guru tidak ditemukan');
        $api->putJson("/academic/api/guru/{$tanpaAkun}", ['nip' => 'NIP-UJI-TU-1', 'nama_lengkap' => 'A'])->assertStatus(400)->assertJsonPath('message', 'NIP sudah dipakai guru lain');
        $api->putJson("/academic/api/guru/{$id}", ['nama_lengkap' => 'Guru Uji TU', 'akun' => ['password' => 'pendek', 'roles' => ['wali-kelas']]])
            ->assertStatus(400)->assertJsonPath('message', 'Password minimal 8 karakter');
        $api->putJson("/academic/api/guru/{$id}", ['nip' => 'NIP-UJI-TU-1', 'nama_lengkap' => 'Guru Uji Ganti', 'akun' => ['password' => '', 'roles' => ['wali-kelas']]])
            ->assertOk()->assertJsonPath('message', 'Data guru berhasil diperbarui');
        $this->assertSame(['wali-kelas'], $akun->refresh()->peran());
        $this->assertSame('Guru Uji Ganti', $akun->nama_lengkap);
        $api->putJson("/academic/api/guru/{$id}", ['nama_lengkap' => 'Guru Uji Ganti', 'akun' => ['password' => 'PasswordBaru#1', 'roles' => ['wali-kelas', 'guru-mapel']]])
            ->assertOk()->assertJsonPath('message', 'Data guru diperbarui. Password direset, guru wajib menggantinya saat masuk berikutnya.');
        $this->assertTrue(Hash::check('PasswordBaru#1', $akun->refresh()->password_hash));

        // Peran utama yang sudah dipakai akun lain milik guru yang sama ditolak.
        $kedua = $this->buatUser('guru-mapel', $id);
        $kedua->forceFill(['username' => 'zz.'.$kedua->username])->save();
        $api->putJson("/academic/api/guru/{$id}", ['nama_lengkap' => 'Guru Uji Ganti', 'akun' => ['roles' => ['guru-mapel']]])
            ->assertStatus(409)->assertJsonPath('message', 'Peran utama itu sudah dipakai akun lain milik guru yang sama');

        // Guru tanpa akun: dibuatkan saat diubah, atau cukup data gurunya.
        $api->putJson("/academic/api/guru/{$tanpaAkun}", ['nama_lengkap' => 'Guru Tanpa Akun'])->assertOk();
        $api->putJson("/academic/api/guru/{$tanpaAkun}", [
            'nama_lengkap' => 'Guru Tanpa Akun', 'akun' => ['buat' => true, 'username' => 'guru.baru.tu', 'password' => 'Rahasia#123', 'roles' => ['guru-mapel']],
        ])->assertOk()->assertJsonPath('message', 'Data guru diperbarui dan akun login "guru.baru.tu" dibuat');
        $this->assertSame($tanpaAkun, User::query()->where('username', 'guru.baru.tu')->value('guru_id'));

        // Hapus: guru yang masih punya akun ditolak; guru tanpa keterkaitan bisa.
        $api->deleteJson("/academic/api/guru/{$tanpaAkun}")->assertStatus(409)
            ->assertJsonPath('message', 'Guru masih terhubung dengan akun login, mata pelajaran, jadwal, atau data lain sehingga tidak bisa dihapus');
        $bebas = $this->buatGuru('Guru Bebas');
        $api->deleteJson("/academic/api/guru/{$bebas}")->assertOk();
        $this->assertFalse(DB::table('guru')->where('id', $bebas)->exists());
    }
}
