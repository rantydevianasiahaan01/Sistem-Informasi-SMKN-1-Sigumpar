<?php

namespace Tests\Feature\Http\Wali;

use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/**
 * API JSON Wali Kelas `/wali/api/*` — presensi harian, rekap, rekap mapel, rekap nilai,
 * refleksi, parenting, dan kebersihan kelas (aturan sama dengan sistem lama).
 */
final class WaliApiTest extends TestCase
{
    use DatabaseTransactions;

    private User $wali;

    private string $guruId;

    private string $taId;

    private string $rombel;

    private string $pengampu;

    /** @var list<string> [Andreas aktif, Bunga aktif, Citra dikembalikan] */
    private array $siswa = [];

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        Storage::fake('public');

        $this->guruId = $this->buatGuru('Wali Uji');
        $this->wali = $this->buatUser('wali-kelas', $this->guruId);

        DB::table('tahun_ajaran')->update(['is_active' => false]);
        $this->taId = (string) Str::uuid();
        DB::table('tahun_ajaran')->insert(['id' => $this->taId, 'label' => '2090/2091 W', 'is_active' => true, 'tanggal_mulai' => '2090-07-01', 'tanggal_selesai' => '2091-06-30']);

        $kelas = (string) Str::uuid();
        DB::table('kelas')->insert(['id' => $kelas, 'nama_kelas' => 'XI TKJ Wali', 'tingkat' => 'XI']);
        $this->rombel = (string) Str::uuid();
        DB::table('kelas_tahun_ajaran')->insert(['id' => $this->rombel, 'kelas_id' => $kelas, 'tahun_ajaran_id' => $this->taId, 'wali_kelas_guru_id' => $this->guruId]);

        $mapel = (string) Str::uuid();
        DB::table('mata_pelajaran')->insert(['id' => $mapel, 'kode' => 'JRK-W', 'nama_mapel' => 'Jaringan Wali', 'kkm' => 75]);
        $this->pengampu = (string) Str::uuid();
        DB::table('pengampu')->insert(['id' => $this->pengampu, 'mapel_id' => $mapel, 'kelas_tahun_ajaran_id' => $this->rombel, 'guru_id' => $this->guruId]);

        foreach (['Andreas Wali' => 'aktif', 'Bunga Wali' => 'aktif', 'Citra Wali' => 'dikembalikan'] as $nama => $status) {
            $id = (string) Str::uuid();
            DB::table('siswa')->insert(['id' => $id, 'nisn' => 'W'.Str::random(9), 'nama_lengkap' => $nama, 'created_at' => now(), 'updated_at' => now()]);
            DB::table('siswa_kelas_tahun_ajaran')->insert(['id' => (string) Str::uuid(), 'siswa_id' => $id, 'kelas_tahun_ajaran_id' => $this->rombel, 'status' => $status]);
            $this->siswa[] = $id;
        }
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
            'id' => (string) Str::uuid(), 'username' => 'wali.api.'.Str::lower(Str::random(6)), 'nama_lengkap' => 'Penguji',
            'password_hash' => bcrypt('Sigumpar#2026'), 'role_id' => $role->id, 'guru_id' => $guruId,
            'is_aktif' => true, 'harus_ganti_password' => false,
        ]);
        $user->save();

        return $user;
    }

    /** @param  array<string, mixed>  $data */
    private function api(string $method, string $url, array $data = [], ?User $sebagai = null): TestResponse
    {
        return $this->actingAs($sebagai ?? $this->wali)->json($method, '/wali/api'.$url, $data);
    }

    /** @param  array<string, mixed>  $data */
    private function kirim(string $url, array $data, ?User $sebagai = null): TestResponse
    {
        return $this->actingAs($sebagai ?? $this->wali)->post('/wali/api'.$url, $data, ['Accept' => 'application/json']);
    }

    private function gagal(TestResponse $res, int $status, string $pesan): void
    {
        $res->assertStatus($status)->assertJson(['success' => false, 'message' => $pesan]);
    }

    public function test_halaman_kelas_dan_hak_akses(): void
    {
        foreach (['absensi-siswa', 'rekap-nilai', 'parenting', 'kebersihan-kelas', 'refleksi'] as $hal) {
            $this->actingAs($this->wali)->get("/wali/{$hal}")->assertOk();
        }
        $this->api('GET', '/kelas', [], $this->buatUser('guru-mapel'))->assertForbidden();
        $this->actingAs($this->wali)->getJson('/tahun-ajaran/daftar')->assertOk()->assertJsonFragment(['id' => $this->taId, 'label' => '2090/2091 W', 'is_active' => true]);

        $this->api('GET', '/kelas')->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $this->rombel)
            ->assertJsonPath('data.0.nama_kelas', 'XI TKJ Wali')
            ->assertJsonPath('data.0.tanggal_mulai', '2090-07-01');

        // Wali lain tidak melihat kelas ini; admin (tanpa data guru) melihat semua.
        $lain = $this->buatUser('wali-kelas', $this->buatGuru('Wali Lain'));
        $this->api('GET', '/kelas', [], $lain)->assertOk()->assertJsonCount(0, 'data');
        $this->gagal($this->api('GET', "/presensi/siswa?kelas_id={$this->rombel}", [], $lain), 404, 'Kelas tidak ditemukan');
        $this->gagal($this->api('GET', '/presensi/siswa'), 400, 'kelas_id wajib diisi');
        $this->gagal($this->api('GET', '/presensi/siswa?kelas_id=x'), 404, 'Kelas tidak ditemukan');
        $this->api('GET', '/kelas', [], $this->buatUser('wali-kelas'))->assertOk()->assertJsonFragment(['id' => $this->rombel]);

        // Tahun ajaran lain dan tidak dikenal
        $ta = (string) Str::uuid();
        DB::table('tahun_ajaran')->insert(['id' => $ta, 'label' => '2091/2092 W', 'is_active' => false]);
        $this->api('GET', "/kelas?tahun_ajaran_id={$ta}")->assertOk()->assertJsonCount(0, 'data');
        $this->gagal($this->api('GET', '/kelas?tahun_ajaran_id=x'), 404, 'Tahun ajaran tidak ditemukan');
        DB::table('tahun_ajaran')->update(['is_active' => false]);
        $this->gagal($this->api('GET', '/kelas'), 400, 'Belum ada tahun ajaran aktif');

        // Mapel kelas
        $this->api('GET', "/kelas/{$this->rombel}/mapel")->assertOk()
            ->assertJsonPath('data.0.id', $this->pengampu)
            ->assertJsonPath('data.0.nama_mapel', 'Jaringan Wali')
            ->assertJsonPath('data.0.nama_guru', 'Wali Uji');
    }

    public function test_presensi_harian_riwayat_dan_rekap(): void
    {
        [$a, $b, $c] = $this->siswa;
        $this->api('GET', "/presensi/siswa?kelas_id={$this->rombel}")->assertOk()
            ->assertJsonCount(2, 'data')->assertJsonPath('data.0.nama_lengkap', 'Andreas Wali');

        $muatan = fn (string $tgl, array $data): array => ['kelas_id' => $this->rombel, 'tanggal' => $tgl, 'data_absensi' => $data];
        $this->api('POST', '/presensi', $muatan('2090-12-14', [
            ['siswa_id' => $a, 'status' => 'Hadir'],
            ['siswa_id' => $b, 'status' => 'sakit', 'keterangan' => ' Demam '],
        ]))->assertCreated()->assertJson(['message' => 'Presensi kelas berhasil disimpan'])->assertJsonPath('data.jumlah', 2);
        // Ubah di tanggal yang sama
        $this->api('POST', '/presensi', $muatan('2090-12-14', [['siswa_id' => $b, 'status' => 'izin']]))->assertCreated();
        $this->api('POST', '/presensi', $muatan('2090-12-15', [['siswa_id' => $a, 'status' => 'alpa'], ['siswa_id' => $b, 'status' => 'hadir']]))->assertCreated();

        $this->api('GET', "/presensi?kelas_id={$this->rombel}&tanggal=2090-12-14")->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.status', 'hadir')
            ->assertJsonPath('data.0.keterangan', null)
            ->assertJsonPath('data.1.status', 'izin')
            ->assertJsonPath('data.1.tanggal', '2090-12-14');
        $this->gagal($this->api('GET', "/presensi?kelas_id={$this->rombel}"), 400, 'tanggal harus berformat YYYY-MM-DD');

        // Citra (dikembalikan) punya catatan lama: ikut rekap. Siswa aktif tanpa catatan tetap tampil dengan nol.
        DB::table('presensi_harian')->insert(['id' => (string) Str::uuid(), 'siswa_id' => $c, 'tanggal' => '2090-12-01', 'status' => 'terlambat']);
        $this->api('GET', "/presensi/rekap?kelas_id={$this->rombel}")->assertOk()
            ->assertJsonCount(3, 'data')
            ->assertJsonPath('data.0.hadir', 1)->assertJsonPath('data.0.alpa', 1)->assertJsonPath('data.0.total', 2)->assertJsonPath('data.0.persen_hadir', 50)
            ->assertJsonPath('data.2.nama_lengkap', 'Citra Wali')->assertJsonPath('data.2.terlambat', 1);
        $this->api('GET', "/presensi/rekap?kelas_id={$this->rombel}&tanggal_mulai=2090-12-15&tanggal_akhir=2090-12-15")->assertOk()
            ->assertJsonCount(2, 'data')->assertJsonPath('data.1.hadir', 1)->assertJsonPath('data.1.persen_hadir', 100);
        $this->gagal($this->api('GET', "/presensi/rekap?kelas_id={$this->rombel}&tanggal_mulai=15-12-2090"), 400, 'tanggal_mulai harus berformat YYYY-MM-DD');

        // Tahun ajaran tanpa rentang tanggal: semua catatan
        DB::table('tahun_ajaran')->where('id', $this->taId)->update(['tanggal_mulai' => null, 'tanggal_selesai' => null]);
        $this->api('GET', "/presensi/rekap?kelas_id={$this->rombel}")->assertOk()->assertJsonPath('data.0.total', 2);
    }

    public function test_validasi_presensi(): void
    {
        [$a, , $c] = $this->siswa;
        $wajib = 'kelas_id, tanggal, dan data_absensi wajib diisi';
        $this->gagal($this->api('POST', '/presensi', ['tanggal' => '2090-12-14', 'data_absensi' => []]), 400, $wajib);
        $this->gagal($this->api('POST', '/presensi', ['kelas_id' => $this->rombel, 'data_absensi' => []]), 400, $wajib);
        $this->gagal($this->api('POST', '/presensi', ['kelas_id' => $this->rombel, 'tanggal' => '2090-12-14', 'data_absensi' => 'x']), 400, $wajib);
        $this->gagal($this->api('POST', '/presensi', ['kelas_id' => $this->rombel, 'tanggal' => '2090-12-14', 'data_absensi' => []]), 400, 'data_absensi tidak boleh kosong');
        $baik = ['siswa_id' => $a, 'status' => 'hadir'];
        $this->gagal($this->api('POST', '/presensi', ['kelas_id' => $this->rombel, 'tanggal' => '2090-12-14', 'data_absensi' => array_fill(0, 201, $baik)]), 400, 'Paling banyak 200 siswa per penyimpanan');
        $kirim = fn (array $data): TestResponse => $this->api('POST', '/presensi', ['kelas_id' => $this->rombel, 'tanggal' => '2090-12-14', 'data_absensi' => $data]);
        $this->gagal($kirim(['bukan']), 400, 'Siswa ID - tidak terdaftar di kelas ini');
        $this->gagal($kirim([['siswa_id' => $c, 'status' => 'hadir']]), 400, "Siswa ID {$c} tidak terdaftar di kelas ini");
        $this->gagal($kirim([['siswa_id' => $a, 'status' => 'bolos']]), 400, "Status presensi siswa ID {$a} tidak valid");
        $this->assertSame(0, DB::table('presensi_harian')->whereIn('siswa_id', $this->siswa)->count());
    }

    public function test_rekap_mapel_dan_rekap_nilai(): void
    {
        [$a, $b] = $this->siswa;
        $jadwal = (string) Str::uuid();
        DB::table('jadwal_mengajar')->insert(['id' => $jadwal, 'pengampu_id' => $this->pengampu, 'hari' => 'Kamis', 'waktu_mulai' => '07:30', 'waktu_berakhir' => '09:00']);
        foreach ([['2090-12-14', $a, 'hadir'], ['2090-12-21', $a, 'sakit'], ['2090-12-14', $b, 'alpa']] as [$tgl, $s, $st]) {
            DB::table('absensi_siswa')->insert(['id' => (string) Str::uuid(), 'jadwal_id' => $jadwal, 'siswa_id' => $s, 'tanggal' => $tgl, 'status' => $st]);
        }
        $this->api('GET', "/presensi/rekap-mapel?kelas_id={$this->rombel}")->assertOk()
            ->assertJsonPath('data.0.hadir', 1)->assertJsonPath('data.0.sakit', 1)->assertJsonPath('data.1.alpa', 1);
        $this->api('GET', "/presensi/rekap-mapel?kelas_id={$this->rombel}&pengampu_id={$this->pengampu}&tanggal_akhir=2090-12-14")->assertOk()
            ->assertJsonPath('data.0.total', 1);
        $this->api('GET', "/presensi/rekap-mapel?kelas_id={$this->rombel}&pengampu_id=bukan-uuid")->assertOk()
            ->assertJsonPath('data.0.total', 0);

        // Rekap nilai: dua semester, harian, konversi lengkap, bobot kustom.
        DB::table('nilai_siswa')->insert([
            ['id' => (string) Str::uuid(), 'siswa_id' => $a, 'pengampu_id' => $this->pengampu, 'semester' => 'ganjil', 'tugas' => 80, 'kuis' => 80, 'uts' => 80, 'uas' => 80, 'praktik' => 80, 'predikat_perilaku' => 'A', 'updated_at' => now()],
            ['id' => (string) Str::uuid(), 'siswa_id' => $a, 'pengampu_id' => $this->pengampu, 'semester' => 'genap', 'tugas' => null, 'kuis' => null, 'uts' => 70, 'uas' => null, 'praktik' => null, 'predikat_perilaku' => null, 'updated_at' => now()],
        ]);
        foreach (['A' => 95, 'B' => 85, 'C' => 75, 'D' => 65, 'E' => 50] as $p => $n) {
            DB::table('konversi_perilaku')->insert(['id' => (string) Str::uuid(), 'pengampu_id' => $this->pengampu, 'predikat' => $p, 'nilai_angka' => $n]);
        }
        $ph = (string) Str::uuid();
        DB::table('penilaian_harian')->insert(['id' => $ph, 'pengampu_id' => $this->pengampu, 'semester' => 'ganjil', 'urutan' => 1, 'judul' => 'Kuis 1', 'jenis' => 'kuis', 'tanggal' => '2090-08-01']);
        DB::table('nilai_harian')->insert(['id' => (string) Str::uuid(), 'penilaian_harian_id' => $ph, 'siswa_id' => $a, 'nilai' => 90]);

        $res = $this->api('GET', "/rekap-nilai?kelas_id={$this->rombel}")->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.nama_siswa', 'Andreas Wali')
            ->assertJsonPath('data.0.nama_mapel', 'Jaringan Wali')
            ->assertJsonPath('data.0.semester', 'ganjil')
            ->assertJsonPath('data.0.predikat_perilaku', 'A')
            ->assertJsonPath('data.1.semester', 'genap')
            ->assertJsonPath('data.1.tugas', null)
            ->assertJsonPath('data.1.rata_harian', null)
            ->assertJsonPath('data.1.nilai_perilaku', null);
        $this->assertEqualsWithDelta(90.0, $res->json('data.0.rata_harian'), 0.001);
        $this->assertEqualsWithDelta(95.0, $res->json('data.0.nilai_perilaku'), 0.001);
        $this->assertIsNumeric($res->json('data.0.nilai_akhir'));

        $this->api('GET', "/rekap-nilai?kelas_id={$this->rombel}&pengampu_id={$this->pengampu}")->assertOk()->assertJsonCount(2, 'data');
        $this->api('GET', "/rekap-nilai?kelas_id={$this->rombel}&pengampu_id=".Str::uuid())->assertOk()->assertJsonCount(0, 'data');
    }

    public function test_refleksi_parenting_dan_kebersihan(): void
    {
        // Refleksi
        $this->gagal($this->api('POST', '/refleksi', ['kelas_id' => $this->rombel, 'tanggal' => '2090-12-14', 'capaian' => ' ']), 400, 'Isi minimal satu kolom refleksi');
        $this->gagal($this->api('POST', '/refleksi', ['kelas_id' => $this->rombel, 'tanggal' => 'kemarin', 'capaian' => 'x']), 400, 'tanggal harus berformat YYYY-MM-DD');
        $this->api('POST', '/refleksi', ['kelas_id' => $this->rombel, 'tanggal' => '2090-12-14', 'capaian' => 'Modul 3 selesai', 'rencana' => 'Remedial'])
            ->assertCreated()->assertJson(['message' => 'Refleksi berhasil disimpan']);
        $this->api('GET', "/refleksi?kelas_id={$this->rombel}")->assertOk()
            ->assertJsonPath('data.0.capaian', 'Modul 3 selesai')->assertJsonPath('data.0.tantangan', null)->assertJsonPath('data.0.tanggal', '2090-12-14');

        // Parenting (dokumentasi PDF dan tanpa dokumentasi)
        $this->gagal($this->kirim('/parenting', ['kelas_id' => $this->rombel, 'tanggal' => '2090-12-14', 'agenda' => ' ']), 400, 'Agenda utama wajib diisi');
        $this->gagal($this->kirim('/parenting', ['kelas_id' => $this->rombel, 'tanggal' => '2090-12-14', 'agenda' => str_repeat('a', 256)]), 400, 'Agenda paling banyak 255 karakter');
        $this->gagal($this->kirim('/parenting', ['kelas_id' => $this->rombel, 'tanggal' => '2090-12-14', 'agenda' => 'Rapat', 'kehadiran_ortu' => '-2']), 400, 'Kehadiran orang tua harus angka 0 atau lebih');
        $this->gagal($this->kirim('/parenting', ['kelas_id' => $this->rombel, 'tanggal' => '2090-12-14', 'agenda' => 'Rapat', 'foto' => UploadedFile::fake()->create('a.exe', 5, 'application/x-msdownload')]), 400, 'Dokumentasi harus JPG, PNG, WEBP, atau PDF maksimal 20 MB');
        $this->kirim('/parenting', ['kelas_id' => $this->rombel, 'tanggal' => '2090-12-14', 'agenda' => 'Sosialisasi', 'kehadiran_ortu' => '25', 'ringkasan' => 'Lancar', 'foto' => UploadedFile::fake()->create('notulen.pdf', 50, 'application/pdf')])
            ->assertCreated()->assertJson(['message' => 'Laporan parenting berhasil disimpan']);
        $this->kirim('/parenting', ['kelas_id' => $this->rombel, 'tanggal' => '2090-12-01', 'agenda' => 'Tanpa Foto', 'kehadiran_ortu' => ''])->assertCreated();
        $res = $this->api('GET', "/parenting?kelas_id={$this->rombel}")->assertOk()
            ->assertJsonPath('data.0.agenda', 'Sosialisasi')->assertJsonPath('data.0.kehadiran_ortu', 25)
            ->assertJsonPath('data.1.kehadiran_ortu', 0)->assertJsonPath('data.1.foto_url', null);
        $url = $res->json('data.0.foto_url');
        $this->assertIsString($url);
        $this->actingAs($this->wali)->get($url)->assertOk()->assertHeader('Content-Type', 'application/pdf');
        $idTanpa = $res->json('data.1.id');
        $this->gagal($this->actingAs($this->wali)->getJson("/wali/api/parenting/{$idTanpa}/dokumentasi"), 404, 'Berkas tidak ditemukan');
        $lain = $this->buatUser('wali-kelas', $this->buatGuru('Wali Lain'));
        $this->gagal($this->actingAs($lain)->getJson($url), 404, 'Data tidak ditemukan');
        $this->gagal($this->actingAs($this->wali)->getJson('/wali/api/parenting/x/dokumentasi'), 404, 'Data tidak ditemukan');

        // Kebersihan
        $this->gagal($this->kirim('/kebersihan', ['kelas_id' => $this->rombel, 'tanggal' => '2090-12-14', 'penilaian' => '{}']), 400, 'Isi minimal satu aspek penilaian');
        $this->gagal($this->kirim('/kebersihan', ['kelas_id' => $this->rombel, 'tanggal' => '2090-12-14', 'penilaian' => 'rusak']), 400, 'Isi minimal satu aspek penilaian');
        $this->gagal($this->kirim('/kebersihan', ['kelas_id' => $this->rombel, 'tanggal' => '2090-12-14', 'penilaian' => '{"Atap":"Bersih"}']), 400, 'Aspek Atap tidak dikenal');
        $this->gagal($this->kirim('/kebersihan', ['kelas_id' => $this->rombel, 'tanggal' => '2090-12-14', 'penilaian' => '{"Lantai":"Lumayan"}']), 400, 'Nilai Lantai harus salah satu dari Sangat Bersih, Bersih, Cukup, Kotor');
        $this->gagal($this->kirim('/kebersihan', ['kelas_id' => $this->rombel, 'tanggal' => '2090-12-14', 'penilaian' => '{"Lantai":"Bersih"}', 'foto' => UploadedFile::fake()->create('a.pdf', 5, 'application/pdf')]), 400, 'Dokumentasi harus berupa gambar JPG, PNG, atau WEBP maksimal 20 MB');
        $this->kirim('/kebersihan', ['kelas_id' => $this->rombel, 'tanggal' => '2090-12-14', 'penilaian' => '{"Lantai":"Bersih","Sampah":"Kotor"}', 'catatan' => 'Sudut belakang', 'foto' => UploadedFile::fake()->image('kelas.png')])
            ->assertCreated()->assertJson(['message' => 'Data kebersihan kelas berhasil disimpan']);
        $res = $this->api('GET', "/kebersihan?kelas_id={$this->rombel}")->assertOk()
            ->assertJsonPath('data.0.penilaian', ['Lantai' => 'Bersih', 'Sampah' => 'Kotor'])
            ->assertJsonPath('data.0.catatan', 'Sudut belakang');
        $foto = $res->json('data.0.foto_url');
        $this->assertIsString($foto);
        $this->actingAs($this->wali)->get($foto)->assertOk()->assertHeader('Content-Type', 'image/png');
        $this->actingAs($this->wali)->get($foto.'?unduh=1')->assertOk()->assertDownload();

        // Berkas lama di disk publik dan jenis berkas lain
        Storage::disk('public')->put('kebersihan/lama.webp', 'x');
        DB::table('kebersihan_kelas')->where('id', $res->json('data.0.id'))->update(['foto_url' => '/storage/kebersihan/lama.webp']);
        $this->actingAs($this->wali)->get($foto)->assertOk()->assertHeader('Content-Type', 'image/webp');
        Storage::disk('local')->put('kebersihan/lama.jpg', 'x');
        DB::table('kebersihan_kelas')->where('id', $res->json('data.0.id'))->update(['foto_url' => 'kebersihan/lama.jpg']);
        $this->actingAs($this->wali)->get($foto)->assertOk()->assertHeader('Content-Type', 'image/jpeg');
    }
}
