<?php

namespace Tests\Feature\Http\Vocational;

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
 * API JSON Pramuka `/pramuka/api/*` — absensi kegiatan, silabus, dan laporan (aturan sama dengan sistem lama).
 */
final class PramukaApiTest extends TestCase
{
    use DatabaseTransactions;

    private User $pembina;

    private string $taId;

    private string $rombel;

    /** @var list<string> [Andreas aktif, Bunga aktif, Citra keluar] */
    private array $siswa = [];

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        Storage::fake('public');
        $this->pembina = $this->buatUser('pramuka');

        DB::table('tahun_ajaran')->update(['is_active' => false]);
        $this->taId = (string) Str::uuid();
        DB::table('tahun_ajaran')->insert(['id' => $this->taId, 'label' => '2090/2091 P', 'is_active' => true, 'tanggal_mulai' => '2090-07-01', 'tanggal_selesai' => '2091-06-30']);
        $kelas = (string) Str::uuid();
        DB::table('kelas')->insert(['id' => $kelas, 'nama_kelas' => 'X Pramuka', 'tingkat' => 'X']);
        $this->rombel = (string) Str::uuid();
        DB::table('kelas_tahun_ajaran')->insert(['id' => $this->rombel, 'kelas_id' => $kelas, 'tahun_ajaran_id' => $this->taId]);

        foreach (['Andreas Pramuka' => 'aktif', 'Bunga Pramuka' => 'aktif', 'Citra Pramuka' => 'keluar'] as $nama => $status) {
            $id = (string) Str::uuid();
            DB::table('siswa')->insert(['id' => $id, 'nisn' => 'P'.Str::random(9), 'nama_lengkap' => $nama, 'created_at' => now(), 'updated_at' => now()]);
            DB::table('siswa_kelas_tahun_ajaran')->insert(['id' => (string) Str::uuid(), 'siswa_id' => $id, 'kelas_tahun_ajaran_id' => $this->rombel, 'status' => $status]);
            $this->siswa[] = $id;
        }
    }

    private function buatUser(string $peran): User
    {
        $role = Role::firstOrCreate(['nama' => $peran], ['label' => ucfirst($peran)]);
        $user = (new User)->forceFill([
            'id' => (string) Str::uuid(), 'username' => 'pramuka.api.'.Str::lower(Str::random(6)), 'nama_lengkap' => 'Pembina',
            'password_hash' => bcrypt('Sigumpar#2026'), 'role_id' => $role->id, 'is_aktif' => true, 'harus_ganti_password' => false,
        ]);
        $user->save();

        return $user;
    }

    /** @param  array<string, mixed>  $data */
    private function api(string $method, string $url, array $data = []): TestResponse
    {
        return $this->actingAs($this->pembina)->json($method, '/pramuka/api'.$url, $data);
    }

    /** @param  array<string, mixed>  $data */
    private function kirim(string $url, array $data): TestResponse
    {
        return $this->actingAs($this->pembina)->post('/pramuka/api'.$url, $data, ['Accept' => 'application/json']);
    }

    private function gagal(TestResponse $res, int $status, string $pesan): void
    {
        $res->assertStatus($status)->assertJson(['success' => false, 'message' => $pesan]);
    }

    public function test_halaman_kelas_siswa_dan_hak_akses(): void
    {
        foreach (['/vocational/absensi', '/pramuka/silabus', '/pramuka/laporan'] as $hal) {
            $this->actingAs($this->pembina)->get($hal)->assertOk();
        }
        $this->actingAs($this->buatUser('tata-usaha'))->getJson('/pramuka/api/kelas')->assertForbidden();

        $this->api('GET', '/kelas')->assertOk()->assertJsonFragment(['id' => $this->rombel, 'nama_kelas' => 'X Pramuka']);
        $this->api('GET', '/siswa?kelas_id='.$this->rombel)->assertOk()->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.nama_lengkap', 'Andreas Pramuka');
        $this->gagal($this->api('GET', '/siswa'), 400, 'kelas_id wajib diisi');
        $this->gagal($this->api('GET', '/siswa?kelas_id=x'), 404, 'Kelas tidak ditemukan');
        $this->gagal($this->api('GET', '/siswa?kelas_id='.Str::uuid()), 404, 'Kelas tidak ditemukan');
    }

    public function test_absensi_riwayat_dan_rekap(): void
    {
        [$a, $b, $c] = $this->siswa;
        $muatan = fn (string $tgl, array $data, ?string $deskripsi = 'Baris-berbaris'): array => ['kelas_id' => $this->rombel, 'tanggal' => $tgl, 'deskripsi' => $deskripsi, 'data_absensi' => $data];

        $this->api('POST', '/absensi', $muatan('2090-12-14', [['siswa_id' => $a, 'status' => 'Hadir'], ['siswa_id' => $b, 'status' => 'sakit', 'keterangan' => 'Demam']]))
            ->assertCreated()->assertJson(['message' => 'Absensi pramuka berhasil disimpan'])->assertJsonPath('data.jumlah', 2);
        // Simpan ulang tanggal sama: kegiatan dipakai ulang, deskripsi lama tetap bila kosong.
        $this->api('POST', '/absensi', $muatan('2090-12-14', [['siswa_id' => $b, 'status' => 'izin']], null))->assertCreated();
        $this->assertSame(1, DB::table('kegiatan_pramuka')->where('kelas_tahun_ajaran_id', $this->rombel)->count());
        $this->api('POST', '/absensi', $muatan('2090-12-21', [['siswa_id' => $a, 'status' => 'alpa']], 'P3K'))->assertCreated();

        $this->api('GET', '/absensi?kelas_id='.$this->rombel.'&tanggal=2090-12-14')->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.nama_lengkap', 'Andreas Pramuka')
            ->assertJsonPath('data.0.deskripsi', 'Baris-berbaris')
            ->assertJsonPath('data.0.nama_kelas', 'X Pramuka')
            ->assertJsonPath('data.1.status', 'izin')
            ->assertJsonPath('data.1.keterangan', null);
        $this->api('GET', '/absensi')->assertOk()->assertJsonCount(3, 'data')->assertJsonPath('data.0.tanggal', '2090-12-21');
        $ta = (string) Str::uuid();
        DB::table('tahun_ajaran')->insert(['id' => $ta, 'label' => '2091/2092 P', 'is_active' => false]);
        $this->api('GET', "/absensi?tahun_ajaran_id={$ta}")->assertOk()->assertJsonCount(0, 'data');
        $this->gagal($this->api('GET', '/absensi?tanggal=21-12-2090'), 400, 'tanggal harus berformat YYYY-MM-DD');

        $this->api('GET', '/absensi/rekap?kelas_id='.$this->rombel)->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.hadir', 1)->assertJsonPath('data.0.alpa', 1)->assertJsonPath('data.0.persen_hadir', 50)
            ->assertJsonPath('data.1.izin', 1)->assertJsonPath('data.1.persen_hadir', 0);
        $this->api('GET', '/absensi/rekap?kelas_id='.$this->rombel.'&tanggal_mulai=2090-12-15&tanggal_akhir=2090-12-31')->assertOk()
            ->assertJsonPath('data.0.total', 1)->assertJsonPath('data.1.total', 0);

        // Validasi
        $wajib = 'kelas_id, tanggal, dan data_absensi wajib diisi';
        $this->gagal($this->api('POST', '/absensi', ['tanggal' => '2090-12-14', 'data_absensi' => [['siswa_id' => $a, 'status' => 'hadir']]]), 400, $wajib);
        $this->gagal($this->api('POST', '/absensi', $muatan('2090-12-14', [])), 400, $wajib);
        $this->gagal($this->api('POST', '/absensi', ['kelas_id' => $this->rombel, 'data_absensi' => [['siswa_id' => $a]]]), 400, $wajib);
        $this->gagal($this->api('POST', '/absensi', $muatan('2090-12-14', array_fill(0, 201, ['siswa_id' => $a, 'status' => 'hadir']))), 400, 'Paling banyak 200 siswa per penyimpanan');
        $this->gagal($this->api('POST', '/absensi', $muatan('2090-12-14', [['siswa_id' => $a, 'status' => 'hadir']], str_repeat('x', 256))), 400, 'Deskripsi kegiatan paling banyak 255 karakter');
        $this->gagal($this->api('POST', '/absensi', $muatan('2090-12-14', ['bukan'])), 400, 'Baris 1: siswa tidak terdaftar aktif di kelas ini');
        $this->gagal($this->api('POST', '/absensi', $muatan('2090-12-14', [['siswa_id' => $c, 'status' => 'hadir']])), 400, 'Baris 1: siswa tidak terdaftar aktif di kelas ini');
        $this->gagal($this->api('POST', '/absensi', $muatan('2090-12-14', [['siswa_id' => $a, 'status' => 'terlambat']])), 400, 'Semua siswa harus diberi status absensi (hadir, izin, sakit, alpa)');
    }

    public function test_silabus(): void
    {
        $this->gagal($this->kirim('/silabus', ['judul_kegiatan' => 'A', 'tanggal' => '2090-12-14']), 400, 'kelas_id wajib diisi');
        $this->gagal($this->kirim('/silabus', ['kelas_id' => $this->rombel, 'judul_kegiatan' => ' ', 'tanggal' => '2090-12-14']), 400, 'Judul kegiatan wajib diisi');
        $this->gagal($this->kirim('/silabus', ['kelas_id' => $this->rombel, 'judul_kegiatan' => str_repeat('a', 256), 'tanggal' => '2090-12-14']), 400, 'Judul paling banyak 255 karakter');
        $this->gagal($this->kirim('/silabus', ['kelas_id' => $this->rombel, 'judul_kegiatan' => 'A', 'tanggal' => '2090-12-14', 'file' => UploadedFile::fake()->create('a.exe', 5, 'application/x-msdownload')]), 400, 'File harus PDF, DOC, DOCX, JPG, atau PNG maksimal 20 MB');

        $id = $this->kirim('/silabus', ['kelas_id' => $this->rombel, 'judul_kegiatan' => 'Silabus Semester 1', 'tanggal' => '2090-08-01', 'file' => UploadedFile::fake()->create('silabus.pdf', 40, 'application/pdf')])
            ->assertCreated()->assertJson(['message' => 'Silabus berhasil disimpan'])->json('data.id');
        $this->assertIsString($id);
        $this->kirim('/silabus', ['kelas_id' => $this->rombel, 'judul_kegiatan' => 'Tanpa Berkas', 'tanggal' => '2090-08-02'])->assertCreated();

        $this->api('GET', '/silabus')->assertOk()->assertJsonCount(2, 'data')
            ->assertJsonPath('data.1.id', $id)
            ->assertJsonPath('data.1.nama_kelas', 'X Pramuka')
            ->assertJsonPath('data.1.file_nama', 'silabus.pdf')
            ->assertJsonPath('data.1.ada_file', true)
            ->assertJsonPath('data.0.ada_file', false);
        $this->actingAs($this->pembina)->get("/pramuka/api/silabus/{$id}/berkas")->assertOk()->assertHeader('Content-Type', 'application/pdf');
        $this->actingAs($this->pembina)->get("/pramuka/api/silabus/{$id}/berkas?unduh=1")->assertDownload('silabus.pdf');
        $tanpa = $this->api('GET', '/silabus')->json('data.0.id');
        $this->gagal($this->api('GET', "/silabus/{$tanpa}/berkas"), 404, 'Berkas tidak ditemukan');

        $this->api('DELETE', "/silabus/{$id}")->assertOk()->assertJson(['message' => 'Silabus berhasil dihapus']);
        $this->assertCount(0, Storage::disk('local')->allFiles());
        $this->gagal($this->api('DELETE', "/silabus/{$id}"), 404, 'Silabus tidak ditemukan');
        $this->gagal($this->api('GET', '/silabus/x/berkas'), 404, 'Silabus tidak ditemukan');
    }

    public function test_laporan(): void
    {
        $this->gagal($this->kirim('/laporan', ['tanggal' => '2090-12-14']), 400, 'Judul laporan wajib diisi');
        $this->gagal($this->kirim('/laporan', ['judul' => 'Kemah', 'tanggal' => '14/12/2090']), 400, 'tanggal harus berformat YYYY-MM-DD');

        $id = $this->kirim('/laporan', ['judul' => 'Kemah Bakti', 'deskripsi' => 'Dua hari', 'tanggal' => '2090-12-14', 'file' => UploadedFile::fake()->image('kemah.jpg')])
            ->assertCreated()->assertJson(['message' => 'Laporan berhasil disimpan'])->json('data.id');
        $this->assertIsString($id);
        $this->kirim('/laporan', ['judul' => 'Laporan Lama', 'tanggal' => '2089-12-01'])->assertCreated();

        $this->api('GET', '/laporan')->assertOk()->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.judul', 'Kemah Bakti')
            ->assertJsonPath('data.0.deskripsi', 'Dua hari')
            ->assertJsonPath('data.0.file_mime', 'image/jpeg');
        $ta = (string) Str::uuid();
        DB::table('tahun_ajaran')->insert(['id' => $ta, 'label' => 'Tanpa Rentang P', 'is_active' => false]);
        $this->api('GET', "/laporan?tahun_ajaran_id={$ta}")->assertOk()->assertJsonCount(2, 'data');

        $this->actingAs($this->pembina)->get("/pramuka/api/laporan/{$id}/berkas")->assertOk()->assertHeader('Content-Type', 'image/jpeg');

        // Berkas lama di folder publik tidak dihapus dari disk publik.
        Storage::disk('public')->put('pramuka/lama.pdf', '%PDF');
        DB::table('laporan_pramuka')->where('id', $id)->update(['file_path' => '/storage/pramuka/lama.pdf', 'file_nama' => null, 'file_mime' => null]);
        $this->actingAs($this->pembina)->get("/pramuka/api/laporan/{$id}/berkas")->assertOk()
            ->assertHeader('Content-Type', 'application/octet-stream')
            ->assertHeader('Content-Disposition', 'inline; filename=lama.pdf');
        $this->api('DELETE', "/laporan/{$id}")->assertOk()->assertJson(['message' => 'Laporan berhasil dihapus']);
        Storage::disk('public')->assertExists('pramuka/lama.pdf');
        $this->gagal($this->api('GET', "/laporan/{$id}/berkas"), 404, 'Laporan tidak ditemukan');
        $this->gagal($this->api('DELETE', '/laporan/x'), 404, 'Laporan tidak ditemukan');
    }
}
