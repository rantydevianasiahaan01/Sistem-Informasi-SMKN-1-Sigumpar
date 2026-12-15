<?php

namespace Tests\Feature\Http\Waka;

use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/**
 * Halaman Waka Sekolah: rekap Kurikulum (props) dan API JSON monitoring `/waka/api/*`
 * (absensi guru, perangkat ajar, parenting) seperti halaman Waka sistem lama.
 */
final class WakaApiTest extends TestCase
{
    use DatabaseTransactions;

    private User $waka;

    private string $taId;

    private string $taLama;

    private string $rombel;

    private string $rombel2;

    private string $guru;

    private string $guru2;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        $this->travelTo('2090-12-01 09:00:00');
        $this->waka = $this->buatUser();

        DB::table('tahun_ajaran')->update(['is_active' => false]);
        $this->taId = (string) Str::uuid();
        $this->taLama = (string) Str::uuid();
        DB::table('tahun_ajaran')->insert([
            ['id' => $this->taId, 'label' => '2090/2091 W', 'is_active' => true, 'tanggal_mulai' => '2090-07-01', 'tanggal_selesai' => '2091-06-30'],
            ['id' => $this->taLama, 'label' => 'Tanpa Tanggal W', 'is_active' => false, 'tanggal_mulai' => null, 'tanggal_selesai' => null],
        ]);
        $this->rombel = $this->buatRombel('XI WAKA 1', 'XI', $this->taId);
        $this->rombel2 = $this->buatRombel('X WAKA 2', 'X', $this->taId);

        $this->guru = $this->buatGuru('Andi Waka');
        $this->guru2 = $this->buatGuru('Budi Waka');
        $this->buatPengampu('Matematika W', $this->rombel, $this->guru);
        $this->buatPengampu('Fisika W', $this->rombel, $this->guru);
    }

    private function buatUser(): User
    {
        $role = Role::firstOrCreate(['nama' => 'waka-sekolah'], ['label' => 'Waka Sekolah']);
        $user = (new User)->forceFill([
            'id' => (string) Str::uuid(), 'username' => 'waka.api.'.Str::lower(Str::random(6)), 'nama_lengkap' => 'Waka Kurikulum',
            'password_hash' => bcrypt('Sigumpar#2026'), 'role_id' => $role->id, 'is_aktif' => true, 'harus_ganti_password' => false,
        ]);
        $user->save();

        return $user;
    }

    private function buatRombel(string $nama, string $tingkat, string $ta): string
    {
        $kelas = (string) Str::uuid();
        DB::table('kelas')->insert(['id' => $kelas, 'nama_kelas' => $nama, 'tingkat' => $tingkat]);
        $id = (string) Str::uuid();
        DB::table('kelas_tahun_ajaran')->insert(['id' => $id, 'kelas_id' => $kelas, 'tahun_ajaran_id' => $ta]);

        return $id;
    }

    private function buatGuru(string $nama): string
    {
        $id = (string) Str::uuid();
        DB::table('guru')->insert(['id' => $id, 'nama_lengkap' => $nama, 'created_at' => now(), 'updated_at' => now()]);

        return $id;
    }

    private function buatPengampu(string $mapel, string $rombel, string $guru): string
    {
        $mapelId = (string) Str::uuid();
        DB::table('mata_pelajaran')->insert(['id' => $mapelId, 'kode' => Str::upper(Str::random(6)), 'nama_mapel' => $mapel, 'kkm' => 75]);
        $id = (string) Str::uuid();
        DB::table('pengampu')->insert(['id' => $id, 'mapel_id' => $mapelId, 'kelas_tahun_ajaran_id' => $rombel, 'guru_id' => $guru]);

        return $id;
    }

    public function test_kurikulum_merekap_kelas_mapel_dan_jadwal(): void
    {
        $pengampu = $this->buatPengampu('Kimia W', $this->rombel, $this->guru2);
        DB::table('jadwal_mengajar')->insert(['id' => (string) Str::uuid(), 'pengampu_id' => $pengampu, 'hari' => 'Senin', 'waktu_mulai' => '08:00', 'waktu_berakhir' => '10:00']);

        $this->actingAs($this->waka)->get('/waka/kurikulum')->assertOk()
            ->assertInertia(fn (Assert $p) => $p->component('Waka/Kurikulum', false)
                ->where('rekap.total_mapel', DB::table('mata_pelajaran')->count())
                ->where('rekap.total_jadwal', DB::table('jadwal_mengajar')->count())
                ->where('rekap.kelas', fn ($kelas): bool => collect($kelas)->contains(
                    fn (array $k): bool => $k['nama_kelas'] === 'XI WAKA 1' && $k['tingkat'] === 'XI' && $k['mapel'] === ['Fisika W', 'Kimia W', 'Matematika W'],
                ) && collect($kelas)->contains(fn (array $k): bool => $k['nama_kelas'] === 'X WAKA 2' && $k['mapel'] === [])));
    }

    public function test_halaman_monitoring_dirender_tanpa_props(): void
    {
        foreach (['absensi-guru' => 'Waka/AbsensiGuru', 'perangkat' => 'Waka/Perangkat', 'parenting' => 'Waka/Parenting'] as $url => $komponen) {
            $this->actingAs($this->waka)->get("/waka/{$url}")->assertOk()
                ->assertInertia(fn (Assert $p) => $p->component($komponen, false));
        }
    }

    public function test_absensi_guru_per_tahun_ajaran_dan_tanggal_dengan_foto(): void
    {
        $file = Storage::disk('local')->put('absensi-guru/a.png', 'PNG');
        $this->assertTrue($file);
        $hadir = (string) Str::uuid();
        $izin = (string) Str::uuid();
        DB::table('absensi_guru')->insert([
            ['id' => $hadir, 'guru_id' => $this->guru, 'tanggal' => '2090-12-01', 'jam_masuk' => '2090-12-01 00:30:00+00', 'jam_keluar' => null,
                'status' => 'hadir', 'keterangan' => null, 'foto' => 'data:image/png;base64,'.base64_encode('PNGDATA')],
            ['id' => $izin, 'guru_id' => $this->guru2, 'tanggal' => '2090-11-30', 'jam_masuk' => null, 'jam_keluar' => '2090-11-30 09:00:00+00',
                'status' => 'izin', 'keterangan' => 'Rapat dinas', 'foto' => 'absensi-guru/a.png'],
            ['id' => (string) Str::uuid(), 'guru_id' => $this->guru, 'tanggal' => '2090-01-05', 'jam_masuk' => null, 'jam_keluar' => null,
                'status' => 'alpa', 'keterangan' => null, 'foto' => null],
        ]);

        $semua = $this->actingAs($this->waka)->getJson('/waka/api/absensi-guru')->assertOk()->json('data');
        $this->assertSame([$hadir, $izin], array_column($semua, 'id'));
        $this->assertSame('Fisika W, Matematika W', $semua[0]['mata_pelajaran']);
        $this->assertSame('2090-12-01T00:30:00+00:00', $semua[0]['jam_masuk']);
        $this->assertNull($semua[1]['mata_pelajaran']);
        $this->assertSame('Rapat dinas', $semua[1]['keterangan']);
        $this->assertSame("/waka/api/absensi-guru/{$izin}/foto", $semua[1]['foto_url']);

        $hari = $this->getJson("/waka/api/absensi-guru?tahun_ajaran_id={$this->taId}&tanggal=2090-11-30")->assertOk()->json('data');
        $this->assertSame([$izin], array_column($hari, 'id'));
        // Tahun ajaran tanpa tanggal = tanpa batas; mapel diambil dari tahun ajaran itu (tidak ada).
        $lama = $this->getJson("/waka/api/absensi-guru?tahun_ajaran_id={$this->taLama}")->assertOk()->json('data');
        $this->assertCount(3, $lama);
        $this->assertNull($lama[2]['foto_url']);

        $this->getJson('/waka/api/absensi-guru?tanggal=01-12-2090')->assertStatus(400);
        $this->getJson('/waka/api/absensi-guru?tahun_ajaran_id=salah')->assertNotFound();

        $this->get("/waka/api/absensi-guru/{$hadir}/foto")->assertOk()->assertHeader('Content-Type', 'image/png');
        $this->assertSame('PNGDATA', $this->get("/waka/api/absensi-guru/{$hadir}/foto")->getContent());
        $this->get("/waka/api/absensi-guru/{$izin}/foto")->assertOk()->assertHeader('Content-Type', 'image/png');
        $this->getJson('/waka/api/absensi-guru/'.Str::uuid().'/foto')->assertNotFound();
    }

    public function test_perangkat_seluruh_guru_berkas_dan_review(): void
    {
        Storage::disk('local')->put('perangkat/rpp.pdf', '%PDF');
        $rpp = (string) Str::uuid();
        $modul = (string) Str::uuid();
        $mapel = DB::table('mata_pelajaran')->where('nama_mapel', 'Fisika W')->value('id');
        DB::table('perangkat_pembelajaran')->insert([
            ['id' => $rpp, 'guru_id' => $this->guru, 'mapel_id' => $mapel, 'nama_dokumen' => 'RPP Fisika', 'jenis_dokumen' => 'RPP',
                'file_name' => 'rpp.pdf', 'file_path' => 'perangkat/rpp.pdf', 'file_mime' => 'application/pdf', 'versi' => 2, 'tanggal_upload' => '2090-11-30 17:30:00+00'],
            ['id' => $modul, 'guru_id' => $this->guru2, 'mapel_id' => null, 'nama_dokumen' => 'Modul Lama', 'jenis_dokumen' => 'Modul',
                'file_name' => 'modul.docx', 'file_path' => 'perangkat/hilang.docx', 'file_mime' => null, 'versi' => 1, 'tanggal_upload' => '2089-01-01 01:00:00+00'],
        ]);

        $aktif = $this->actingAs($this->waka)->getJson('/waka/api/perangkat')->assertOk()->json('data');
        $this->assertCount(1, $aktif);
        $this->assertSame(['id' => $rpp, 'nama_dokumen' => 'RPP Fisika', 'jenis_dokumen' => 'RPP', 'file_name' => 'rpp.pdf',
            'file_mime' => 'application/pdf', 'versi' => 2, 'guru_nama' => 'Andi Waka', 'nama_mapel' => 'Fisika W',
            'tanggal_upload' => '2090-12-01 00:30', 'status_review' => 'menunggu', 'catatan_review' => null, 'peran_reviewer' => null], $aktif[0]);

        $lama = $this->getJson("/waka/api/perangkat?tahun_ajaran_id={$this->taLama}")->assertOk()->json('data');
        $this->assertSame([$rpp, $modul], array_column($lama, 'id'));
        $this->assertSame(1, $lama[1]['versi']);
        $this->assertNull($lama[1]['nama_mapel']);

        $this->get("/waka/api/perangkat/{$rpp}/berkas")->assertOk()->assertHeader('Content-Type', 'application/pdf');
        $this->get("/waka/api/perangkat/{$rpp}/berkas?unduh=1")->assertOk()->assertDownload('rpp.pdf');
        $this->getJson("/waka/api/perangkat/{$modul}/berkas")->assertNotFound();
        $this->getJson('/waka/api/perangkat/bukan-uuid/berkas')->assertNotFound();

        $this->postJson("/waka/api/perangkat/{$rpp}/review", ['status' => 'setuju'])->assertStatus(400)
            ->assertJsonPath('message', 'Status review harus disetujui, revisi, atau ditolak');
        $this->postJson("/waka/api/perangkat/{$rpp}/review", ['status' => 'revisi', 'komentar' => ' '])->assertStatus(400)
            ->assertJsonPath('message', 'Komentar wajib diisi untuk revisi atau penolakan');
        $this->postJson("/waka/api/perangkat/{$rpp}/review", ['status' => 'revisi', 'komentar' => 'Kurang lengkap'])->assertOk()
            ->assertJsonPath('data.status_review', 'revisi')
            ->assertJsonPath('data.catatan_review', 'Kurang lengkap')
            ->assertJsonPath('data.peran_reviewer', 'waka-sekolah');
        $this->travel(1)->minutes();
        $this->postJson("/waka/api/perangkat/{$rpp}/review", ['status' => 'disetujui'])->assertOk()
            ->assertJsonPath('data.status_review', 'disetujui')
            ->assertJsonPath('data.catatan_review', null);
        $this->postJson('/waka/api/perangkat/'.Str::uuid().'/review', ['status' => 'disetujui'])->assertNotFound();
    }

    public function test_parenting_per_kelas_dan_dokumentasi(): void
    {
        $lainTa = $this->buatRombel('XII LAMA', 'XII', $this->taLama);
        $id = [];
        foreach ([
            ['pdf', $this->rombel, '2090-11-01', 'parenting/a.pdf', 25, 'Ringkas'],
            ['png', $this->rombel2, '2090-11-02', 'parenting/b.png', null, null],
            ['webp', $this->rombel2, '2090-10-01', 'parenting/c.webp', 3, null],
            ['jpg', $this->rombel, '2090-09-01', 'parenting/d.jpg', 4, null],
            ['kosong', $this->rombel, '2090-08-01', null, 5, null],
            ['lama', $lainTa, '2089-08-01', null, 9, null],
        ] as [$kunci, $kelas, $tanggal, $path, $hadir, $ringkas]) {
            $id[$kunci] = (string) Str::uuid();
            if ($path !== null) {
                Storage::disk('local')->put($path, 'isi');
            }
            DB::table('catatan_parenting')->insert([
                'id' => $id[$kunci], 'kelas_tahun_ajaran_id' => $kelas, 'tanggal' => $tanggal, 'kehadiran_ortu' => $hadir,
                'agenda' => "Agenda {$kunci}", 'ringkasan' => $ringkas, 'dokumentasi_url' => $path,
            ]);
        }

        $kelas = $this->actingAs($this->waka)->getJson('/waka/api/kelas')->assertOk()->json('data');
        $this->assertEqualsCanonicalizing(['X WAKA 2', 'XI WAKA 1'], array_column($kelas, 'nama_kelas'));

        $semua = $this->getJson('/waka/api/parenting')->assertOk()->json('data');
        $this->assertSame([$id['png'], $id['pdf'], $id['webp'], $id['jpg'], $id['kosong']], array_column($semua, 'id'));
        $this->assertSame(['id' => $id['pdf'], 'kelas_id' => $this->rombel, 'nama_kelas' => 'XI WAKA 1', 'tanggal' => '2090-11-01',
            'agenda' => 'Agenda pdf', 'kehadiran_ortu' => 25, 'ringkasan' => 'Ringkas',
            'foto_url' => "/waka/api/parenting/{$id['pdf']}/dokumentasi"], $semua[1]);
        $this->assertSame(0, $semua[0]['kehadiran_ortu']);
        $this->assertNull($semua[4]['foto_url']);

        $satu = $this->getJson("/waka/api/parenting?kelas_id={$this->rombel2}")->assertOk()->json('data');
        $this->assertSame([$id['png'], $id['webp']], array_column($satu, 'id'));
        $this->assertSame([$id['lama']], array_column($this->getJson("/waka/api/parenting?tahun_ajaran_id={$this->taLama}")->json('data'), 'id'));
        $this->getJson('/waka/api/parenting?kelas_id='.Str::uuid())->assertNotFound();

        foreach (['pdf' => 'application/pdf', 'png' => 'image/png', 'webp' => 'image/webp', 'jpg' => 'image/jpeg'] as $kunci => $mime) {
            $this->get("/waka/api/parenting/{$id[$kunci]}/dokumentasi")->assertOk()->assertHeader('Content-Type', $mime);
        }
        $this->getJson("/waka/api/parenting/{$id['kosong']}/dokumentasi")->assertNotFound();
        $this->getJson('/waka/api/parenting/'.Str::uuid().'/dokumentasi')->assertNotFound();
    }

    public function test_api_waka_ditolak_untuk_peran_lain_dan_tanpa_tahun_aktif(): void
    {
        $role = Role::firstOrCreate(['nama' => 'guru'], ['label' => 'Guru']);
        $guru = (new User)->forceFill([
            'id' => (string) Str::uuid(), 'username' => 'guru.waka.'.Str::lower(Str::random(6)), 'nama_lengkap' => 'Guru',
            'password_hash' => bcrypt('Sigumpar#2026'), 'role_id' => $role->id, 'is_aktif' => true, 'harus_ganti_password' => false,
        ]);
        $guru->save();
        $this->actingAs($guru)->getJson('/waka/api/perangkat')->assertForbidden();

        DB::table('tahun_ajaran')->update(['is_active' => false]);
        $this->actingAs($this->waka)->getJson('/waka/api/parenting')->assertStatus(400)
            ->assertJsonPath('message', 'Belum ada tahun ajaran aktif');
    }
}
