<?php

namespace Tests\Feature\Http\Guru;

use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/**
 * API JSON Absensi Siswa guru mapel `/guru/absensi-siswa/*` — aturan sama dengan
 * `/api/student/absensi-mapel/*` sistem lama.
 */
final class AbsensiSiswaApiTest extends TestCase
{
    use DatabaseTransactions;

    /** 14 Desember 2090 jatuh pada hari Kamis. */
    private const KAMIS = '2090-12-14';

    private User $guru;

    private string $guruId;

    private string $taId;

    private string $pengampuId;

    private string $jadwalId;

    /** @var list<string> [aktif A, aktif B, dikembalikan] */
    private array $siswa = [];

    protected function setUp(): void
    {
        parent::setUp();

        $this->guruId = $this->buatGuru('Guru Absen API');
        $this->guru = $this->buatUser('guru-mapel', $this->guruId);

        DB::table('tahun_ajaran')->update(['is_active' => false]);
        $this->taId = (string) Str::uuid();
        DB::table('tahun_ajaran')->insert(['id' => $this->taId, 'label' => '2090/2091', 'is_active' => true]);

        $kelasId = (string) Str::uuid();
        DB::table('kelas')->insert(['id' => $kelasId, 'nama_kelas' => 'XII TKJ Uji', 'tingkat' => 'XII']);
        $rombelId = (string) Str::uuid();
        DB::table('kelas_tahun_ajaran')->insert(['id' => $rombelId, 'kelas_id' => $kelasId, 'tahun_ajaran_id' => $this->taId]);
        $mapelId = (string) Str::uuid();
        DB::table('mata_pelajaran')->insert(['id' => $mapelId, 'kode' => 'JRK-U', 'nama_mapel' => 'Jaringan Uji', 'kkm' => 75]);
        $this->pengampuId = (string) Str::uuid();
        DB::table('pengampu')->insert([
            'id' => $this->pengampuId, 'mapel_id' => $mapelId, 'kelas_tahun_ajaran_id' => $rombelId, 'guru_id' => $this->guruId,
        ]);

        $this->jadwalId = $this->buatJadwal('Kamis', '07:30');

        foreach (['Andreas Absen' => 'aktif', 'Bunga Absen' => 'aktif', 'Dikembalikan Absen' => 'dikembalikan'] as $nama => $status) {
            $id = (string) Str::uuid();
            DB::table('siswa')->insert([
                'id' => $id, 'nisn' => 'A'.Str::random(9), 'nama_lengkap' => $nama, 'created_at' => now(), 'updated_at' => now(),
            ]);
            DB::table('siswa_kelas_tahun_ajaran')->insert([
                'id' => (string) Str::uuid(), 'siswa_id' => $id, 'kelas_tahun_ajaran_id' => $rombelId, 'status' => $status,
            ]);
            $this->siswa[] = $id;
        }
    }

    private function buatJadwal(string $hari, string $mulai): string
    {
        $id = (string) Str::uuid();
        DB::table('jadwal_mengajar')->insert([
            'id' => $id, 'pengampu_id' => $this->pengampuId, 'hari' => $hari, 'jam_ke' => 1, 'ruang' => 'Lab 1',
            'waktu_mulai' => $mulai, 'waktu_berakhir' => '09:00',
        ]);

        return $id;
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
            'id' => (string) Str::uuid(),
            'username' => 'absen.api.'.Str::lower(Str::random(6)),
            'nama_lengkap' => 'Penguji',
            'password_hash' => bcrypt('Sigumpar#2026'),
            'role_id' => $role->id,
            'guru_id' => $guruId,
            'is_aktif' => true,
            'harus_ganti_password' => false,
        ]);
        $user->save();

        return $user;
    }

    /** @param  array<string, mixed>  $data */
    private function api(string $method, string $url, array $data = [], ?User $sebagai = null): TestResponse
    {
        return $this->actingAs($sebagai ?? $this->guru)->json($method, '/guru/absensi-siswa'.$url, $data);
    }

    /**
     * @param  list<array<string, mixed>>  $daftar
     * @return array<string, mixed>
     */
    private function muatan(array $daftar, string $tanggal = self::KAMIS): array
    {
        return ['jadwal_id' => $this->jadwalId, 'tanggal' => $tanggal, 'data_absensi' => $daftar];
    }

    private function gagal(TestResponse $res, int $status, string $pesan): void
    {
        $res->assertStatus($status)->assertJson(['success' => false, 'message' => $pesan]);
    }

    public function test_halaman_dan_hak_akses(): void
    {
        $this->actingAs($this->guru)->get('/absensi-siswa')->assertOk();
        $this->api('GET', '/jadwal', [], $this->buatUser('tata-usaha'))->assertForbidden();

        $lain = $this->buatUser('guru-mapel', $this->buatGuru('Guru Lain'));
        $this->api('GET', '/jadwal', [], $lain)->assertOk()->assertJsonCount(0, 'data');
        $this->api('GET', '/pengampu', [], $lain)->assertOk()->assertJsonCount(0, 'data');
        $this->gagal($this->api('GET', "/siswa?jadwal_id={$this->jadwalId}", [], $lain), 404, 'Jadwal tidak ditemukan');
        $this->gagal($this->api('GET', "/rekap?pengampu_id={$this->pengampuId}", [], $lain), 404, 'Kelas/mapel tidak ditemukan');
        $this->gagal($this->api('GET', '/siswa?jadwal_id=bukan-uuid'), 404, 'Jadwal tidak ditemukan');
        $this->gagal($this->api('GET', '/siswa'), 400, 'jadwal_id wajib diisi');
        $this->gagal($this->api('GET', '/rekap'), 400, 'pengampu_id wajib diisi');
        $this->gagal($this->api('GET', '/rekap?pengampu_id=bukan-uuid'), 404, 'Kelas/mapel tidak ditemukan');

        // Akun tanpa data guru (admin) melihat semua jadwal.
        $this->api('GET', '/jadwal', [], $this->buatUser('guru-mapel'))->assertOk()
            ->assertJsonFragment(['id' => $this->jadwalId]);
    }

    public function test_daftar_jadwal_pengampu_dan_siswa(): void
    {
        $senin = $this->buatJadwal('Senin', '10:00');
        $minggu = $this->buatJadwal('Minggu', '08:00');
        $aneh = $this->buatJadwal('Hari Libur', '08:00');
        $jumat = $this->buatJadwal("Jum'at", '07:00');

        // Urut Senin..Minggu, hari tak dikenal paling akhir.
        $this->api('GET', '/jadwal')->assertOk()
            ->assertJsonPath('data.*.id', [$senin, $this->jadwalId, $jumat, $minggu, $aneh])
            ->assertJsonPath('data.0.nama_kelas', 'XII TKJ Uji')
            ->assertJsonPath('data.0.nama_mapel', 'Jaringan Uji')
            ->assertJsonPath('data.0.waktu_mulai', '10:00')
            ->assertJsonPath('data.0.waktu_berakhir', '09:00')
            ->assertJsonPath('data.0.jam_ke', 1)
            ->assertJsonPath('data.0.ruang', 'Lab 1')
            ->assertJsonPath('data.0.pengampu_id', $this->pengampuId);

        $this->api('GET', '/pengampu')->assertOk()
            ->assertJsonPath('data.0.id', $this->pengampuId)
            ->assertJsonPath('data.0.nama_mapel', 'Jaringan Uji');

        // Tahun ajaran lain: belum ada jadwal.
        $taLain = (string) Str::uuid();
        DB::table('tahun_ajaran')->insert(['id' => $taLain, 'label' => '2091/2092', 'is_active' => false]);
        $this->api('GET', "/jadwal?tahun_ajaran_id={$taLain}")->assertOk()->assertJsonCount(0, 'data');
        $this->api('GET', "/pengampu?tahun_ajaran_id={$this->taId}")->assertOk()->assertJsonCount(1, 'data');
        $this->gagal($this->api('GET', '/jadwal?tahun_ajaran_id=bukan-uuid'), 404, 'Tahun ajaran tidak ditemukan');
        $this->gagal($this->api('GET', '/jadwal?tahun_ajaran_id='.Str::uuid()), 404, 'Tahun ajaran tidak ditemukan');

        // Hanya siswa aktif (K-16).
        $this->api('GET', "/siswa?jadwal_id={$this->jadwalId}")->assertOk()
            ->assertJsonPath('data.jadwal.hari', 'Kamis')
            ->assertJsonPath('data.siswa.*.id', [$this->siswa[0], $this->siswa[1]]);

        DB::table('tahun_ajaran')->update(['is_active' => false]);
        $this->gagal($this->api('GET', '/jadwal'), 400, 'Belum ada tahun ajaran aktif');
    }

    public function test_simpan_riwayat_dan_rekap(): void
    {
        [$a, $b] = $this->siswa;

        $this->api('POST', '/data', $this->muatan([
            ['siswa_id' => $a, 'status' => 'HADIR', 'keterangan' => '  '],
            ['siswa_id' => $b, 'status' => 'sakit', 'keterangan' => 'Demam'],
        ]))->assertCreated()
            ->assertJson(['success' => true, 'message' => 'Absensi mapel berhasil disimpan'])
            ->assertJsonPath('data.jumlah', 2);

        // Simpan ulang tanggal yang sama memperbarui baris lama.
        $this->api('POST', '/data', $this->muatan([['siswa_id' => $b, 'status' => 'izin', 'keterangan' => 'Surat']]))->assertCreated();
        $this->assertSame(2, DB::table('absensi_siswa')->where('jadwal_id', $this->jadwalId)->count());
        $this->api('POST', '/data', $this->muatan([['siswa_id' => $a, 'status' => 'alpa']], '2090-12-21'))->assertCreated();

        $this->api('GET', "/data?jadwal_id={$this->jadwalId}&tanggal=".self::KAMIS)->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.nama_lengkap', 'Andreas Absen')
            ->assertJsonPath('data.0.status', 'hadir')
            ->assertJsonPath('data.0.keterangan', null)
            ->assertJsonPath('data.0.tanggal', self::KAMIS)
            ->assertJsonPath('data.0.nama_kelas', 'XII TKJ Uji')
            ->assertJsonPath('data.1.status', 'izin')
            ->assertJsonPath('data.1.keterangan', 'Surat');

        // Riwayat terbaru lebih dulu; rentang tanggal.
        $this->api('GET', "/data?jadwal_id={$this->jadwalId}&tanggal=")->assertOk()
            ->assertJsonCount(3, 'data')->assertJsonPath('data.0.tanggal', '2090-12-21');
        $this->api('GET', "/data?jadwal_id={$this->jadwalId}&tanggal_mulai=2090-12-15&tanggal_akhir=2090-12-31")->assertOk()
            ->assertJsonCount(1, 'data');
        $this->gagal($this->api('GET', "/data?jadwal_id={$this->jadwalId}&tanggal_mulai=15-12-2090"), 400, 'tanggal_mulai harus berformat YYYY-MM-DD');

        $this->api('GET', "/rekap?pengampu_id={$this->pengampuId}")->assertOk()
            ->assertJsonPath('data.pengampu.id', $this->pengampuId)
            ->assertJsonCount(2, 'data.siswa')
            ->assertJsonPath('data.siswa.0.hadir', 1)
            ->assertJsonPath('data.siswa.0.alpa', 1)
            ->assertJsonPath('data.siswa.0.total', 2)
            ->assertJsonPath('data.siswa.0.persen_hadir', 50)
            ->assertJsonPath('data.siswa.1.izin', 1)
            ->assertJsonPath('data.siswa.1.persen_hadir', 0);

        $this->api('GET', "/rekap?pengampu_id={$this->pengampuId}&tanggal_mulai=2090-12-20&tanggal_akhir=")->assertOk()
            ->assertJsonPath('data.siswa.0.total', 1)
            ->assertJsonPath('data.siswa.1.total', 0)
            ->assertJsonPath('data.siswa.1.persen_hadir', 0);
        $this->gagal($this->api('GET', "/rekap?pengampu_id={$this->pengampuId}&tanggal_akhir=2090-02-30"), 400, 'tanggal_akhir harus berformat YYYY-MM-DD');
    }

    public function test_validasi_simpan(): void
    {
        [$a, , $dikembalikan] = $this->siswa;
        $baik = ['siswa_id' => $a, 'status' => 'hadir'];

        $this->gagal($this->api('POST', '/data', ['tanggal' => self::KAMIS, 'data_absensi' => [$baik]]), 400, 'jadwal_id, tanggal, dan data_absensi wajib diisi');
        $this->gagal($this->api('POST', '/data', ['jadwal_id' => $this->jadwalId, 'data_absensi' => [$baik]]), 400, 'jadwal_id, tanggal, dan data_absensi wajib diisi');
        $this->gagal($this->api('POST', '/data', ['jadwal_id' => $this->jadwalId, 'tanggal' => self::KAMIS, 'data_absensi' => 'x']), 400, 'jadwal_id, tanggal, dan data_absensi wajib diisi');
        $this->gagal($this->api('POST', '/data', $this->muatan([$baik], '2090/12/14')), 400, 'tanggal harus berformat YYYY-MM-DD');
        $this->gagal($this->api('POST', '/data', $this->muatan([$baik], '2090-12-15')), 400, 'Tanggal 2090-12-15 adalah hari Jumat, bukan jadwal Kamis');
        $this->gagal($this->api('POST', '/data', $this->muatan([])), 400, 'data_absensi tidak boleh kosong');
        $this->gagal($this->api('POST', '/data', $this->muatan(array_fill(0, 201, $baik))), 400, 'Paling banyak 200 siswa per penyimpanan');
        $this->gagal($this->api('POST', '/data', $this->muatan(['bukan objek'])), 400, 'Baris 1: format tidak valid');
        $this->gagal($this->api('POST', '/data', $this->muatan([['status' => 'hadir']])), 400, 'Baris 1: siswa_id wajib diisi');
        $this->gagal($this->api('POST', '/data', $this->muatan([['siswa_id' => $dikembalikan, 'status' => 'hadir']])), 400, "Siswa ID {$dikembalikan} tidak terdaftar di kelas jadwal ini");
        $this->gagal($this->api('POST', '/data', $this->muatan([$baik, $baik])), 400, "Siswa {$a} dikirim lebih dari sekali");
        $this->gagal($this->api('POST', '/data', $this->muatan([['siswa_id' => $a, 'status' => 'bolos']])), 400, 'Baris 1: status harus salah satu dari hadir, izin, sakit, alpa, terlambat');
        $this->gagal($this->api('POST', '/data', $this->muatan([['siswa_id' => $a, 'status' => 'izin', 'keterangan' => str_repeat('x', 256)]])), 400, 'Baris 1: keterangan paling banyak 255 karakter');

        $this->assertSame(0, DB::table('absensi_siswa')->where('jadwal_id', $this->jadwalId)->count());
    }
}
