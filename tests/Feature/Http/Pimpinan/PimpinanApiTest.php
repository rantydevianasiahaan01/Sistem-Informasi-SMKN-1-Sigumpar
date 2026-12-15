<?php

namespace Tests\Feature\Http\Pimpinan;

use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

/**
 * API baca Kepala Sekolah & Waka `/pimpinan/api/*`: rekap absensi guru (semua guru) beserta foto,
 * dan rekap kelas/nilai Wali Kelas tanpa batas kelas yang diwalikan.
 */
final class PimpinanApiTest extends TestCase
{
    use DatabaseTransactions;

    private User $kepsek;

    private string $taId;

    private string $guruA;

    private string $guruB;

    private string $rombel;

    private string $pengampu;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        Storage::fake('public');

        $this->guruA = $this->buatGuru('Andi Pimpinan');
        $this->guruB = $this->buatGuru('Butet Pimpinan');
        // Kepala sekolah yang juga punya data guru tetap melihat semua kelas.
        $this->kepsek = $this->buatUser('kepala-sekolah', $this->buatGuru('Kepsek Pimpinan'));

        DB::table('tahun_ajaran')->update(['is_active' => false]);
        $this->taId = (string) Str::uuid();
        DB::table('tahun_ajaran')->insert(['id' => $this->taId, 'label' => '2090/2091 P', 'is_active' => true, 'tanggal_mulai' => '2090-07-01', 'tanggal_selesai' => '2091-06-30']);

        $kelas = (string) Str::uuid();
        DB::table('kelas')->insert(['id' => $kelas, 'nama_kelas' => 'XII TKJ Pimpinan', 'tingkat' => 'XII']);
        $this->rombel = (string) Str::uuid();
        DB::table('kelas_tahun_ajaran')->insert(['id' => $this->rombel, 'kelas_id' => $kelas, 'tahun_ajaran_id' => $this->taId, 'wali_kelas_guru_id' => $this->guruA]);

        foreach (['Jaringan P' => 'JRK-P', 'Basis Data P' => 'BD-P'] as $nama => $kode) {
            $mapel = (string) Str::uuid();
            DB::table('mata_pelajaran')->insert(['id' => $mapel, 'kode' => $kode, 'nama_mapel' => $nama, 'kkm' => 75]);
            $this->pengampu = (string) Str::uuid();
            DB::table('pengampu')->insert(['id' => $this->pengampu, 'mapel_id' => $mapel, 'kelas_tahun_ajaran_id' => $this->rombel, 'guru_id' => $this->guruA]);
        }

        $siswa = (string) Str::uuid();
        DB::table('siswa')->insert(['id' => $siswa, 'nisn' => 'P'.Str::random(9), 'nama_lengkap' => 'Siswa Pimpinan', 'created_at' => now(), 'updated_at' => now()]);
        DB::table('siswa_kelas_tahun_ajaran')->insert(['id' => (string) Str::uuid(), 'siswa_id' => $siswa, 'kelas_tahun_ajaran_id' => $this->rombel, 'status' => 'aktif']);
    }

    private function buatGuru(string $nama): string
    {
        $id = (string) Str::uuid();
        DB::table('guru')->insert(['id' => $id, 'nama_lengkap' => $nama, 'created_at' => now(), 'updated_at' => now()]);

        return $id;
    }

    private function buatUser(string $peran, ?string $guruId = null): User
    {
        $role = Role::firstOrCreate(['nama' => $peran], ['label' => ucfirst($peran)]);
        $user = (new User)->forceFill([
            'id' => (string) Str::uuid(), 'username' => 'pimpinan.api.'.Str::lower(Str::random(6)), 'nama_lengkap' => 'Penguji',
            'password_hash' => bcrypt('Sigumpar#2026'), 'role_id' => $role->id, 'guru_id' => $guruId,
            'is_aktif' => true, 'harus_ganti_password' => false,
        ]);
        $user->save();

        return $user;
    }

    /** @param array<string, mixed> $isi */
    private function absen(string $guruId, string $tanggal, string $status, array $isi = []): string
    {
        $id = (string) Str::uuid();
        DB::table('absensi_guru')->insert([
            'id' => $id, 'guru_id' => $guruId, 'tanggal' => $tanggal, 'status' => $status,
            'jam_masuk' => null, 'jam_keluar' => null, 'keterangan' => null, 'foto' => null, 'foto_pulang' => null, ...$isi,
        ]);

        return $id;
    }

    public function test_hanya_kepala_sekolah_dan_waka(): void
    {
        $this->actingAs($this->buatUser('waka-sekolah'))->getJson('/pimpinan/api/absensi-guru')->assertOk();
        $this->actingAs($this->buatUser('waka-sekolah'))->getJson('/pimpinan/api/kelas')->assertOk();
        $this->actingAs($this->buatUser('tata-usaha'))->getJson('/pimpinan/api/absensi-guru')->assertForbidden();
        $this->actingAs($this->buatUser('wali-kelas', $this->guruA))->getJson('/pimpinan/api/rekap-nilai')->assertForbidden();
    }

    public function test_rekap_absensi_guru_per_hari_range_dan_status(): void
    {
        $a = $this->absen($this->guruA, '2090-12-14', 'hadir', [
            'jam_masuk' => '2090-12-14 00:15:00+00', 'jam_keluar' => '2090-12-14 08:00:00+00', 'foto' => '/storage/absen/a.jpg',
        ]);
        $this->absen($this->guruB, '2090-12-14', 'terlambat', ['keterangan' => 'Macet', 'foto_pulang' => 'absen/b.jpg']);
        $this->absen($this->guruB, '2090-12-10', 'izin');
        $this->absen($this->guruB, '2089-01-10', 'sakit');

        // Default: seluruh tahun ajaran aktif, terbaru dulu lalu nama guru.
        $this->actingAs($this->kepsek)->getJson('/pimpinan/api/absensi-guru')->assertOk()
            ->assertJsonCount(3, 'data')
            ->assertJsonPath('data.0.id', $a)
            ->assertJsonPath('data.0.nama_guru', 'Andi Pimpinan')
            ->assertJsonPath('data.0.mata_pelajaran', 'Basis Data P, Jaringan P')
            ->assertJsonPath('data.0.jam_masuk', '2090-12-14T00:15:00+00:00')
            ->assertJsonPath('data.0.jam_keluar', '2090-12-14T08:00:00+00:00')
            ->assertJsonPath('data.0.foto_url', "/pimpinan/api/absensi-guru/{$a}/foto/masuk")
            ->assertJsonPath('data.0.foto_pulang_url', null)
            ->assertJsonPath('data.1.mata_pelajaran', null)
            ->assertJsonPath('data.1.keterangan', 'Macet')
            ->assertJsonPath('data.1.foto_url', null)
            ->assertJsonPath('data.1.jam_masuk', null)
            ->assertJsonPath('data.2.tanggal', '2090-12-10');

        $this->actingAs($this->kepsek)->getJson('/pimpinan/api/absensi-guru?tanggal=2090-12-14')->assertOk()->assertJsonCount(2, 'data');
        $this->actingAs($this->kepsek)->getJson('/pimpinan/api/absensi-guru?tanggal_mulai=2090-12-01&tanggal_akhir=2090-12-12')->assertOk()
            ->assertJsonCount(1, 'data')->assertJsonPath('data.0.status', 'izin');
        $this->actingAs($this->kepsek)->getJson('/pimpinan/api/absensi-guru?status=terlambat')->assertOk()
            ->assertJsonCount(1, 'data')->assertJsonPath('data.0.nama_guru', 'Butet Pimpinan');

        $this->actingAs($this->kepsek)->getJson('/pimpinan/api/absensi-guru?status=bolos')->assertStatus(400)
            ->assertJsonPath('message', 'Status harus hadir, terlambat, izin, sakit, atau alpa');
        $this->actingAs($this->kepsek)->getJson('/pimpinan/api/absensi-guru?tanggal=14-12-2090')->assertStatus(400);

        // Tahun ajaran tanpa tanggal: tidak dibatasi rentang (data 2089 ikut).
        $taLama = (string) Str::uuid();
        DB::table('tahun_ajaran')->insert(['id' => $taLama, 'label' => '2088/2089 P', 'is_active' => false]);
        $jumlah = $this->actingAs($this->kepsek)->getJson("/pimpinan/api/absensi-guru?tahun_ajaran_id={$taLama}")->assertOk()->json('data');
        $this->assertIsArray($jumlah);
        $this->assertContains('2089-01-10', array_column($jumlah, 'tanggal'));
        $this->actingAs($this->kepsek)->getJson('/pimpinan/api/absensi-guru?tahun_ajaran_id='.Str::uuid())->assertNotFound();
    }

    public function test_foto_absensi_guru(): void
    {
        $png = base64_encode((string) base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', true));
        Storage::disk('public')->put('absen/a.jpg', 'foto-publik');
        Storage::disk('local')->put('absen/b.jpg', 'foto-lokal');
        $id = $this->absen($this->guruB, '2090-12-14', 'hadir', ['foto' => "data:image/png;base64,{$png}", 'foto_pulang' => '/storage/absen/a.jpg']);

        $this->actingAs($this->kepsek)->get("/pimpinan/api/absensi-guru/{$id}/foto/masuk")->assertOk()->assertHeader('Content-Type', 'image/png');
        $this->actingAs($this->kepsek)->get("/pimpinan/api/absensi-guru/{$id}/foto/pulang")->assertOk();

        DB::table('absensi_guru')->where('id', $id)->update(['foto' => 'absen/b.jpg', 'foto_pulang' => null]);
        $this->actingAs($this->kepsek)->get("/pimpinan/api/absensi-guru/{$id}/foto/masuk")->assertOk();
        $this->actingAs($this->kepsek)->getJson("/pimpinan/api/absensi-guru/{$id}/foto/pulang")->assertNotFound()
            ->assertJsonPath('message', 'Foto tidak ditemukan');

        DB::table('absensi_guru')->where('id', $id)->update(['foto' => 'data:image/png;base64,@@@', 'foto_pulang' => '/storage/hilang.jpg']);
        $this->actingAs($this->kepsek)->getJson("/pimpinan/api/absensi-guru/{$id}/foto/masuk")->assertNotFound();
        $this->actingAs($this->kepsek)->getJson("/pimpinan/api/absensi-guru/{$id}/foto/pulang")->assertNotFound();
        $this->actingAs($this->kepsek)->getJson("/pimpinan/api/absensi-guru/{$id}/foto/samping")->assertNotFound();
        $this->actingAs($this->kepsek)->getJson('/pimpinan/api/absensi-guru/bukan-uuid/foto/masuk')->assertNotFound();
        $this->actingAs($this->kepsek)->getJson('/pimpinan/api/absensi-guru/'.Str::uuid().'/foto/masuk')->assertNotFound();
    }

    public function test_rekap_kelas_semua_kelas_untuk_pimpinan(): void
    {
        // Kelas ini diwalikan guru A, bukan kepala sekolah, tetapi tetap tampil.
        $kelas = $this->actingAs($this->kepsek)->getJson("/pimpinan/api/kelas?tahun_ajaran_id={$this->taId}")->assertOk()->json('data');
        $this->assertIsArray($kelas);
        $this->assertContains($this->rombel, array_column($kelas, 'id'));

        $this->actingAs($this->kepsek)->getJson("/pimpinan/api/kelas/{$this->rombel}/mapel")->assertOk()->assertJsonCount(2, 'data');
        $this->actingAs($this->kepsek)->getJson("/pimpinan/api/presensi/rekap-mapel?kelas_id={$this->rombel}")->assertOk()
            ->assertJsonCount(1, 'data')->assertJsonPath('data.0.nama_lengkap', 'Siswa Pimpinan');
        $this->actingAs($this->kepsek)->getJson("/pimpinan/api/rekap-nilai?kelas_id={$this->rombel}&pengampu_id={$this->pengampu}")->assertOk();

        // Wali kelas lain tetap dibatasi kelasnya sendiri di /wali/api.
        $this->actingAs($this->buatUser('wali-kelas', $this->guruB))->getJson("/wali/api/kelas/{$this->rombel}/mapel")->assertNotFound();
    }

    public function test_monitoring_vokasi_baca_saja(): void
    {
        $api = '/pimpinan/api/vokasi';
        $kelas = $this->actingAs($this->kepsek)->getJson("{$api}/kelas")->assertOk()->json('data');
        $this->assertIsArray($kelas);
        $this->assertContains($this->rombel, array_column($kelas, 'id'));
        $this->actingAs($this->kepsek)->getJson("{$api}/siswa?kelas_id={$this->rombel}")->assertOk()->assertJsonPath('data.0.nama_lengkap', 'Siswa Pimpinan');
        $this->actingAs($this->kepsek)->getJson("{$api}/pkl/lokasi")->assertOk();
        $this->actingAs($this->kepsek)->getJson("{$api}/pkl/progres?kelas_id={$this->rombel}")->assertOk();
        $this->actingAs($this->kepsek)->getJson("{$api}/pkl/nilai?kelas_id={$this->rombel}")->assertOk()->assertJsonCount(1, 'data.siswa');
        foreach (['soal', 'progres', 'nilai', 'sertifikat'] as $ukk) {
            $this->actingAs($this->kepsek)->getJson("{$api}/ukk/{$ukk}?kelas_id={$this->rombel}")->assertOk()->assertJsonCount(0, 'data');
        }
        foreach (['pkl/lokasi/%s/foto', 'ukk/soal/%s/berkas', 'ukk/sertifikat/%s/berkas'] as $berkas) {
            $this->actingAs($this->kepsek)->getJson($api.'/'.sprintf($berkas, Str::uuid()))->assertNotFound();
        }

        // Tidak ada rute ubah untuk pimpinan; role lain tidak boleh membaca.
        $this->actingAs($this->kepsek)->postJson("{$api}/pkl/nilai", [])->assertStatus(405);
        $this->actingAs($this->buatUser('vokasi'))->getJson("{$api}/kelas")->assertForbidden();
    }
}
