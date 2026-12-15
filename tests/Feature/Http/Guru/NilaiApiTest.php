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
 * API JSON Input Nilai `/guru/nilai/*` — kontrak dan aturan sama dengan
 * `/api/student/nilai/*` sistem lama (K-01 s.d. K-05, AC-05-06).
 */
final class NilaiApiTest extends TestCase
{
    use DatabaseTransactions;

    private User $guru;

    private string $guruId;

    private string $taId;

    private string $rombelId;

    private string $pengampuId;

    /** @var list<string> */
    private array $siswa = [];

    protected function setUp(): void
    {
        parent::setUp();

        $this->guruId = $this->buatGuru('Guru Nilai API');
        $this->guru = $this->buatUser('guru-mapel', $this->guruId);

        DB::table('tahun_ajaran')->update(['is_active' => false]);
        $this->taId = (string) Str::uuid();
        DB::table('tahun_ajaran')->insert(['id' => $this->taId, 'label' => '2090/2091', 'is_active' => true]);

        $kelasId = (string) Str::uuid();
        DB::table('kelas')->insert(['id' => $kelasId, 'nama_kelas' => 'XI RPL Uji', 'tingkat' => 'XI']);
        $this->rombelId = (string) Str::uuid();
        DB::table('kelas_tahun_ajaran')->insert(['id' => $this->rombelId, 'kelas_id' => $kelasId, 'tahun_ajaran_id' => $this->taId]);
        $mapelId = (string) Str::uuid();
        DB::table('mata_pelajaran')->insert(['id' => $mapelId, 'kode' => 'PBO-U', 'nama_mapel' => 'PBO Uji', 'kkm' => 75]);
        $this->pengampuId = (string) Str::uuid();
        DB::table('pengampu')->insert([
            'id' => $this->pengampuId,
            'mapel_id' => $mapelId,
            'kelas_tahun_ajaran_id' => $this->rombelId,
            'guru_id' => $this->guruId,
        ]);

        foreach (['Andreas Uji' => 'aktif', 'Debora Uji' => 'aktif', 'Dikembalikan Uji' => 'dikembalikan'] as $nama => $status) {
            $id = (string) Str::uuid();
            DB::table('siswa')->insert([
                'id' => $id, 'nisn' => 'U'.Str::random(9), 'nama_lengkap' => $nama, 'created_at' => now(), 'updated_at' => now(),
            ]);
            DB::table('siswa_kelas_tahun_ajaran')->insert([
                'id' => (string) Str::uuid(), 'siswa_id' => $id, 'kelas_tahun_ajaran_id' => $this->rombelId, 'status' => $status,
            ]);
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
            'id' => (string) Str::uuid(),
            'username' => 'nilai.api.'.Str::lower(Str::random(6)),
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
        return $this->actingAs($sebagai ?? $this->guru)->json($method, '/guru/nilai'.$url, $data);
    }

    private function p(string $tambahan = ''): string
    {
        return "/pengampu/{$this->pengampuId}{$tambahan}";
    }

    public function test_hanya_guru_mapel_dan_pengampu_milik_sendiri(): void
    {
        $this->api('GET', '/pengampu', [], $this->buatUser('tata-usaha'))->assertForbidden();

        // Guru lain: pengampu tidak terlihat dan dijawab 404.
        $lain = $this->buatUser('guru-mapel', $this->buatGuru('Guru Lain'));
        $this->api('GET', '/pengampu', [], $lain)->assertOk()->assertJsonCount(0, 'data');
        $this->api('GET', $this->p().'?semester=ganjil', [], $lain)->assertNotFound()
            ->assertJson(['success' => false, 'message' => 'Pengampu tidak ditemukan']);
        $this->api('GET', '/pengampu/bukan-uuid?semester=ganjil')->assertNotFound();

        // Akun tanpa data guru (admin) melihat semua pengampu.
        $admin = $this->buatUser('guru-mapel');
        $this->api('GET', '/pengampu', [], $admin)->assertOk()
            ->assertJsonFragment(['mapel_id' => $this->pengampuId]);
    }

    public function test_daftar_pengampu_dan_tahun_ajaran(): void
    {
        $this->api('GET', '/pengampu')->assertOk()
            ->assertJsonPath('data.0.mapel_id', $this->pengampuId)
            ->assertJsonPath('data.0.nama_mapel', 'PBO Uji')
            ->assertJsonPath('data.0.nama_kelas', 'XI RPL Uji')
            ->assertJsonPath('data.0.tahun_ajaran', '2090/2091')
            ->assertJsonPath('data.0.jumlah_siswa', 2)
            ->assertJsonPath('data.0.kkm', 75);

        $this->api('GET', '/pengampu?tahun_ajaran_id='.$this->taId)->assertOk()->assertJsonCount(1, 'data');
        $this->api('GET', '/tahun-ajaran')->assertOk()->assertJsonFragment(['id' => $this->taId, 'label' => '2090/2091', 'is_active' => true]);
        $this->api('GET', '/pengampu?tahun_ajaran_id=abc')->assertStatus(400);
        $this->api('GET', '/pengampu?tahun_ajaran_id='.Str::uuid())->assertNotFound();

        DB::table('tahun_ajaran')->update(['is_active' => false]);
        $this->api('GET', '/pengampu')->assertStatus(400)->assertJsonPath('message', 'Belum ada tahun ajaran aktif');
    }

    public function test_tabel_nilai_kosong_memakai_bobot_default(): void
    {
        $this->api('GET', $this->p().'?semester=semua')->assertStatus(400);

        $res = $this->api('GET', $this->p().'?semester=ganjil')->assertOk()
            ->assertJsonPath('data.semester', 'ganjil')
            ->assertJsonPath('data.bobot_default', true)
            ->assertJsonPath('data.bobot.bobot_uas', self::angka(25.0))
            ->assertJsonPath('data.konversi_perilaku_lengkap', false)
            ->assertJsonCount(2, 'data.siswa');

        // Siswa dikembalikan (K-16) tidak ikut; komponen kosong = null (K-02).
        $this->assertSame('Andreas Uji', $res->json('data.siswa.0.nama_lengkap'));
        $this->assertNull($res->json('data.siswa.0.tugas'));
        $this->assertNull($res->json('data.siswa.0.nilai_akhir'));
    }

    public function test_simpan_nilai_riwayat_dan_nilai_akhir(): void
    {
        [$a, $b] = $this->siswa;

        $this->api('PUT', $this->p(), [
            'semester' => 'ganjil',
            'nilai' => [
                ['siswa_id' => $a, 'tugas' => 80, 'uts' => '90', 'predikat_perilaku' => 'a'],
                ['siswa_id' => $b, 'kuis' => null],
            ],
        ])->assertOk()
            ->assertJsonPath('message', 'Nilai 2 siswa disimpan (3 perubahan tercatat)')
            ->assertJsonPath('data.0.siswa_id', $a)
            ->assertJsonPath('data.0.predikat_perilaku', 'A');

        // Nilai sama tidak dicatat ulang; perubahan dicatat dengan nilai lama.
        $this->api('PUT', $this->p(), [
            'semester' => 'ganjil',
            'nilai' => [['siswa_id' => $a, 'tugas' => 80, 'uts' => 85.456, 'predikat_perilaku' => 'A']],
        ])->assertOk()->assertJsonPath('message', 'Nilai 1 siswa disimpan (1 perubahan tercatat)');

        $nilaiId = DB::table('nilai_siswa')->where('siswa_id', $a)->where('pengampu_id', $this->pengampuId)->value('id');
        $riwayat = DB::table('riwayat_nilai')->where('nilai_id', $nilaiId)->where('komponen', 'uts')->orderBy('diubah_pada')->get();
        $this->assertCount(2, $riwayat);
        $this->assertNull($riwayat[0]->nilai_lama);
        $this->assertSame('90', $riwayat[1]->nilai_lama);
        $this->assertSame('85.46', $riwayat[1]->nilai_baru);

        // Mengosongkan nilai juga tercatat; nilai_akhir dari komponen yang terisi saja.
        $this->api('PUT', $this->p(), [
            'semester' => 'ganjil',
            'nilai' => [['siswa_id' => $a, 'predikat_perilaku' => '', 'tugas' => null]],
        ])->assertOk()->assertJsonPath('data.0.uts', self::angka(85.46))->assertJsonPath('data.0.nilai_akhir', self::angka(85.46));

        $this->api('GET', $this->p('/riwayat').'?semester=ganjil')->assertOk()
            ->assertJsonPath('data.siswa.0.jumlah_perubahan', 6)
            ->assertJsonPath('data.siswa.1.jumlah_perubahan', 0)
            ->assertJsonPath('data.siswa.1.terakhir_diubah', null);
    }

    public function test_validasi_simpan_nilai(): void
    {
        [$a, , $dikembalikan] = $this->siswa;
        $kirim = fn (mixed $nilai): TestResponse => $this->api('PUT', $this->p(), ['semester' => 'ganjil', 'nilai' => $nilai]);

        $kirim([])->assertStatus(400)->assertJsonPath('message', 'nilai wajib berupa daftar dan tidak boleh kosong');
        $kirim('x')->assertStatus(400);
        $kirim(array_fill(0, 201, ['siswa_id' => $a, 'tugas' => 1]))->assertStatus(400)
            ->assertJsonPath('message', 'Paling banyak 200 siswa per penyimpanan');
        $kirim(['x'])->assertStatus(400)->assertJsonPath('message', 'Baris 1 tidak valid');
        $kirim([['siswa_id' => 7, 'tugas' => 1]])->assertStatus(400)->assertJsonPath('message', 'Baris 1: siswa_id tidak valid');
        $kirim([['siswa_id' => $a, 'tugas' => 1], ['siswa_id' => $a, 'tugas' => 2]])->assertStatus(400)
            ->assertJsonPath('message', "Siswa {$a} dikirim lebih dari sekali");
        $kirim([['siswa_id' => $a]])->assertStatus(400)->assertJsonPath('message', 'Baris 1: tidak ada nilai yang dikirim');
        $kirim([['siswa_id' => $a, 'uas' => 101]])->assertStatus(400)->assertJsonPath('message', 'Baris 1: uas harus angka 0 sampai 100');
        $kirim([['siswa_id' => $a, 'uas' => 'abc']])->assertStatus(400);
        $kirim([['siswa_id' => $a, 'predikat_perilaku' => 'F']])->assertStatus(400)
            ->assertJsonPath('message', 'Baris 1: predikat_perilaku harus salah satu dari A, B, C, D, E');
        $kirim([['siswa_id' => $dikembalikan, 'tugas' => 70]])->assertStatus(400)
            ->assertJsonPath('message', "Siswa {$dikembalikan} tidak terdaftar aktif di kelas ini");
        $this->assertSame(0, DB::table('nilai_siswa')->where('pengampu_id', $this->pengampuId)->count());
    }

    public function test_bobot_wajib_100_dan_konversi_perilaku(): void
    {
        $bobot = ['semester' => 'ganjil', 'bobot_harian' => 10, 'bobot_tugas' => 10, 'bobot_kuis' => 10,
            'bobot_uts' => 20, 'bobot_uas' => 25, 'bobot_praktik' => 15, 'bobot_perilaku' => 5];

        $this->api('PUT', $this->p('/bobot'), $bobot)->assertStatus(400)->assertJsonPath('message', 'Total bobot harus 100, sekarang 95');
        $this->api('PUT', $this->p('/bobot'), [...$bobot, 'bobot_perilaku' => ''])->assertStatus(400)
            ->assertJsonPath('message', 'bobot_perilaku wajib diisi');

        $this->api('PUT', $this->p('/bobot'), [...$bobot, 'bobot_perilaku' => 10])->assertOk();
        $this->api('PUT', $this->p('/bobot'), [...$bobot, 'bobot_uas' => 20, 'bobot_perilaku' => 15])->assertOk();
        $this->assertSame(1, DB::table('bobot_nilai')->where('pengampu_id', $this->pengampuId)->count());
        $this->api('GET', $this->p().'?semester=ganjil')->assertJsonPath('data.bobot_default', false)
            ->assertJsonPath('data.bobot.bobot_perilaku', self::angka(15.0));

        $konversi = ['A' => 95, 'B' => 85, 'C' => 75, 'D' => 65, 'E' => 50];
        $this->api('PUT', $this->p('/konversi-perilaku'), [...$konversi, 'C' => 90])->assertStatus(400)
            ->assertJsonPath('message', 'Nilai predikat C tidak boleh lebih tinggi dari B');
        $this->api('PUT', $this->p('/konversi-perilaku'), $konversi)->assertOk()->assertJsonCount(5, 'data');
        $this->api('PUT', $this->p('/konversi-perilaku'), [...$konversi, 'A' => 100])->assertOk();
        $this->assertSame(5, DB::table('konversi_perilaku')->where('pengampu_id', $this->pengampuId)->count());

        // Konversi lengkap: predikat dihitung sebagai nilai perilaku.
        $this->api('PUT', $this->p(), ['semester' => 'ganjil', 'nilai' => [['siswa_id' => $this->siswa[0], 'predikat_perilaku' => 'A']]])
            ->assertOk()->assertJsonPath('data.0.nilai_perilaku', self::angka(100.0))->assertJsonPath('data.0.nilai_akhir', self::angka(100.0));
        $this->api('GET', $this->p().'?semester=ganjil')->assertJsonPath('data.konversi_perilaku_lengkap', true)
            ->assertJsonPath('data.konversi_perilaku.0.predikat', 'A');
    }

    public function test_penilaian_harian_buat_isi_ubah_hapus(): void
    {
        [$a, $b] = $this->siswa;
        $baru = ['semester' => 'ganjil', 'judul' => ' Kuis Bab 1 ', 'jenis' => 'kuis', 'tanggal' => '2026-11-03', 'keterangan' => ' '];

        $p1 = $this->api('POST', $this->p('/harian'), $baru)->assertCreated()
            ->assertJsonPath('message', 'Penilaian P1 dibuat')
            ->assertJsonPath('data.judul', 'Kuis Bab 1')
            ->assertJsonPath('data.keterangan', null)
            ->json('data.id');
        $p2 = $this->api('POST', $this->p('/harian'), [...$baru, 'jenis' => 'tugas_harian', 'keterangan' => 'Bab 2'])
            ->assertCreated()->assertJsonPath('data.kode', 'P2')->json('data.id');

        // Isi nilai, rata-rata harian masuk tabel nilai.
        $this->api('PUT', "/harian/{$p1}", ['nilai' => [['siswa_id' => $a, 'nilai' => 80], ['siswa_id' => $b, 'nilai' => null]]])
            ->assertOk()->assertJsonPath('message', 'Penilaian P1 disimpan (nilai 2 siswa)');
        $this->api('PUT', "/harian/{$p1}", ['nilai' => [['siswa_id' => $a, 'nilai' => 90]]])->assertOk();
        $this->api('PUT', "/harian/{$p2}", ['nilai' => [['siswa_id' => $a, 'nilai' => 70]]])->assertOk();

        $tabel = $this->api('GET', $this->p().'?semester=ganjil')->assertOk();
        $tabel->assertJsonCount(2, 'data.penilaian_harian')
            ->assertJsonPath('data.siswa.0.rata_harian', self::angka(80.0))
            ->assertJsonPath('data.siswa.0.nilai_harian.0.nilai', self::angka(90.0))
            ->assertJsonPath('data.siswa.1.nilai_harian.0.nilai', null);

        $this->api('GET', $this->p('/harian').'?semester=ganjil')->assertOk()
            ->assertJsonPath('data.0.jumlah_dinilai', 1)
            ->assertJsonPath('data.0.rata_kelas', self::angka(90.0))
            ->assertJsonPath('data.1.kode', 'P2');
        $this->api('GET', "/harian/{$p1}")->assertOk()->assertJsonPath('data.siswa.0.nilai', self::angka(90.0))->assertJsonCount(2, 'data.siswa');

        // AC-05-06: ubah judul, jenis, tanggal, keterangan; kode tetap.
        $this->api('PUT', "/harian/{$p2}", ['judul' => 'Tugas Bab 2', 'jenis' => 'lisan', 'tanggal' => '2026-11-22', 'keterangan' => 'Revisi'])
            ->assertOk()
            ->assertJsonPath('message', 'Penilaian P2 disimpan')
            ->assertJsonPath('data.kode', 'P2')
            ->assertJsonPath('data.jenis', 'lisan')
            ->assertJsonPath('data.tanggal', '2026-11-22');

        $this->api('DELETE', "/harian/{$p1}")->assertOk()->assertJsonPath('message', 'Penilaian P1 (Kuis Bab 1) dihapus');
        $this->assertSame(0, DB::table('nilai_harian')->where('penilaian_harian_id', $p1)->count());
        // Nomor berikutnya tetap lanjut dari yang terbesar.
        $this->api('POST', $this->p('/harian'), $baru)->assertCreated()->assertJsonPath('data.kode', 'P3');
    }

    public function test_validasi_penilaian_harian(): void
    {
        $baru = ['semester' => 'ganjil', 'judul' => 'Kuis', 'jenis' => 'kuis', 'tanggal' => '2026-11-03'];

        $this->api('POST', $this->p('/harian'), [...$baru, 'judul' => '  '])->assertStatus(400)->assertJsonPath('message', 'judul wajib diisi');
        $this->api('POST', $this->p('/harian'), [...$baru, 'judul' => str_repeat('a', 151)])->assertStatus(400)
            ->assertJsonPath('message', 'judul paling panjang 150 karakter');
        $this->api('POST', $this->p('/harian'), [...$baru, 'jenis' => 'tugas'])->assertStatus(400)
            ->assertJsonPath('message', 'jenis harus salah satu dari kuis, tugas_harian, ulangan_harian, lisan, lainnya');
        $this->api('POST', $this->p('/harian'), [...$baru, 'tanggal' => '2026-02-30'])->assertStatus(400)
            ->assertJsonPath('message', 'tanggal harus berformat YYYY-MM-DD');
        $this->api('POST', $this->p('/harian'), [...$baru, 'tanggal' => '03-11-2026'])->assertStatus(400);

        $id = $this->api('POST', $this->p('/harian'), $baru)->assertCreated()->json('data.id');
        $this->api('PUT', "/harian/{$id}", [])->assertStatus(400)->assertJsonPath('message', 'Tidak ada yang diubah');
        $this->api('PUT', "/harian/{$id}", ['nilai' => 'x'])->assertStatus(400)->assertJsonPath('message', 'nilai harus berupa daftar');
        $this->api('PUT', "/harian/{$id}", ['nilai' => [['siswa_id' => $this->siswa[0]]]])->assertStatus(400)
            ->assertJsonPath('message', 'Baris 1: nilai wajib dikirim (boleh null)');
        $this->api('PUT', "/harian/{$id}", ['nilai' => [['siswa_id' => $this->siswa[2], 'nilai' => 80]]])->assertStatus(400);

        // Milik guru lain atau tidak ada: 404.
        $lain = $this->buatUser('guru-mapel', $this->buatGuru('Guru Lain'));
        $this->api('GET', "/harian/{$id}", [], $lain)->assertNotFound()->assertJsonPath('message', 'Penilaian harian tidak ditemukan');
        $this->api('DELETE', '/harian/'.Str::uuid())->assertNotFound();
        $this->api('PUT', '/harian/bukan-uuid', ['judul' => 'x'])->assertNotFound();
    }

    /** Bandingkan angka tanpa peduli int/float (json_encode 80.0 bisa jadi 80 tergantung php.ini). */
    private static function angka(float $harap): \Closure
    {
        return static fn (mixed $nilai): bool => is_numeric($nilai) && abs((float) $nilai - $harap) < 0.00001;
    }
}
