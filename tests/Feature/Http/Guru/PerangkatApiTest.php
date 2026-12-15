<?php

namespace Tests\Feature\Http\Guru;

use App\Models\Role;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/**
 * API JSON Perangkat Pembelajaran `/guru/perangkat/*` — aturan sama dengan
 * `/api/learning/perangkat` sistem lama (unggah, revisi berversi, status review).
 */
final class PerangkatApiTest extends TestCase
{
    use DatabaseTransactions;

    private User $guru;

    private string $guruId;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        Storage::fake('public');
        $this->guruId = $this->buatGuru('Guru Perangkat');
        $this->guru = $this->buatUser('guru-mapel', $this->guruId);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        CarbonImmutable::setTestNow();
        parent::tearDown();
    }

    private function jam(string $waktu): void
    {
        $saat = CarbonImmutable::parse($waktu, 'Asia/Jakarta');
        Carbon::setTestNow($saat);
        CarbonImmutable::setTestNow($saat);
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
            'username' => 'perangkat.'.Str::lower(Str::random(6)),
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
    private function unggah(array $data, ?User $sebagai = null): TestResponse
    {
        return $this->actingAs($sebagai ?? $this->guru)->post('/guru/perangkat/data', $data, ['Accept' => 'application/json']);
    }

    private function pdf(string $nama = 'rpp-bab-1.pdf'): UploadedFile
    {
        return UploadedFile::fake()->create($nama, 120, 'application/pdf');
    }

    private function gagal(TestResponse $res, int $status, string $pesan): void
    {
        $res->assertStatus($status)->assertJson(['success' => false, 'message' => $pesan]);
    }

    private function review(string $perangkatId, string $status, ?string $komentar, string $waktu): void
    {
        DB::table('review_perangkat')->insert([
            'id' => (string) Str::uuid(), 'perangkat_id' => $perangkatId, 'reviewer_user_id' => $this->guru->id,
            'peran_reviewer' => 'kepala-sekolah', 'status' => $status, 'komentar' => $komentar, 'created_at' => $waktu,
        ]);
    }

    public function test_unggah_revisi_status_review_berkas_dan_hapus(): void
    {
        $this->actingAs($this->guru)->get('/perangkat-pembelajaran')->assertOk();
        $this->jam('2090-12-14 08:05:00');

        $v1 = $this->unggah(['nama_dokumen' => ' RPP Bab 1 ', 'jenis_dokumen' => 'RPP', 'file' => $this->pdf()])->assertCreated()
            ->assertJson(['success' => true, 'message' => 'Perangkat pembelajaran berhasil diupload'])
            ->assertJsonPath('data.nama_dokumen', 'RPP Bab 1')
            ->assertJsonPath('data.file_name', 'rpp-bab-1.pdf')
            ->assertJsonPath('data.file_mime', 'application/pdf')
            ->assertJsonPath('data.versi', 1)
            ->assertJsonPath('data.parent_id', null)
            ->assertJsonPath('data.tanggal_upload', '2090-12-14 08:05')
            ->assertJsonPath('data.status_review', 'menunggu')
            ->json('data.id');
        $this->assertIsString($v1);

        // Kepala sekolah meminta revisi; status = review terakhir.
        $this->review($v1, 'disetujui', null, '2090-12-14 02:00:00');
        $this->review($v1, 'revisi', 'Lengkapi asesmen', '2090-12-14 03:00:00');

        $this->jam('2090-12-15 09:00:00');
        $v2 = $this->unggah(['nama_dokumen' => 'RPP Bab 1 Revisi', 'jenis_dokumen' => 'RPP', 'file' => $this->pdf('rpp-v2.pdf'), 'parent_id' => $v1])
            ->assertCreated()
            ->assertJson(['message' => 'Revisi berhasil diunggah. Menunggu review ulang kepala sekolah.'])
            ->assertJsonPath('data.versi', 2)
            ->assertJsonPath('data.parent_id', $v1)
            ->json('data.id');
        $this->assertIsString($v2);
        // Revisi dari revisi tetap menempel ke dokumen akar.
        $this->unggah(['nama_dokumen' => 'RPP Bab 1 Revisi 2', 'jenis_dokumen' => 'RPP', 'file' => UploadedFile::fake()->image('foto.png'), 'parent_id' => $v2])
            ->assertCreated()->assertJsonPath('data.versi', 3)->assertJsonPath('data.parent_id', $v1)
            ->assertJsonPath('data.file_mime', 'image/png');

        $this->actingAs($this->guru)->getJson('/guru/perangkat/data')->assertOk()
            ->assertJsonCount(3, 'data')
            ->assertJsonPath('data.0.versi', 3)
            ->assertJsonPath('data.2.id', $v1)
            ->assertJsonPath('data.2.status_review', 'revisi')
            ->assertJsonPath('data.2.catatan_review', 'Lengkapi asesmen')
            ->assertJsonPath('data.2.peran_reviewer', 'kepala-sekolah')
            ->assertJsonPath('data.1.status_review', 'menunggu')
            ->assertJsonPath('data.1.catatan_review', null);

        // Buka dan unduh berkas
        $this->actingAs($this->guru)->get("/guru/perangkat/{$v1}/berkas")->assertOk()
            ->assertHeader('Content-Type', 'application/pdf')
            ->assertHeader('Content-Disposition', 'inline; filename=rpp-bab-1.pdf');
        $this->actingAs($this->guru)->get("/guru/perangkat/{$v1}/berkas?unduh=1")->assertOk()
            ->assertDownload('rpp-bab-1.pdf');

        // Hapus dokumen akar yang sudah direview dan punya revisi.
        $this->assertCount(3, Storage::disk('local')->files('perangkat-pembelajaran'));
        $this->actingAs($this->guru)->deleteJson("/guru/perangkat/{$v1}")->assertOk()
            ->assertJson(['success' => true, 'message' => 'Dokumen berhasil dihapus']);
        $this->assertDatabaseMissing('perangkat_pembelajaran', ['id' => $v1]);
        $this->assertDatabaseMissing('review_perangkat', ['perangkat_id' => $v1]);
        $this->assertDatabaseHas('perangkat_pembelajaran', ['id' => $v2, 'parent_id' => null]);
        $this->assertCount(2, Storage::disk('local')->files('perangkat-pembelajaran'));
        $this->gagal($this->actingAs($this->guru)->deleteJson("/guru/perangkat/{$v1}"), 404, 'Dokumen tidak ditemukan');
    }

    public function test_hak_akses(): void
    {
        $id = $this->unggah(['nama_dokumen' => 'Silabus', 'jenis_dokumen' => 'Silabus', 'file' => $this->pdf()])->json('data.id');
        $this->assertIsString($id);

        $this->actingAs($this->buatUser('tata-usaha'))->getJson('/guru/perangkat/data')->assertForbidden();

        $lain = $this->buatUser('guru-mapel', $this->buatGuru('Guru Lain'));
        $this->actingAs($lain)->getJson('/guru/perangkat/data')->assertOk()->assertJsonCount(0, 'data');
        $this->gagal($this->actingAs($lain)->getJson("/guru/perangkat/{$id}/berkas"), 404, 'Dokumen tidak ditemukan');
        $this->gagal($this->actingAs($lain)->deleteJson("/guru/perangkat/{$id}"), 404, 'Dokumen tidak ditemukan');
        $this->gagal($this->unggah(['nama_dokumen' => 'Curi', 'jenis_dokumen' => 'RPP', 'file' => $this->pdf(), 'parent_id' => $id], $lain), 404, 'Dokumen asal tidak ditemukan');
        $this->gagal($this->actingAs($this->guru)->getJson('/guru/perangkat/bukan-uuid/berkas'), 404, 'Dokumen tidak ditemukan');

        // Akun tanpa data guru (admin): daftar kosong, tidak bisa unggah, tapi boleh membuka berkas.
        $admin = $this->buatUser('guru-mapel');
        $this->actingAs($admin)->getJson('/guru/perangkat/data')->assertOk()->assertJsonCount(0, 'data');
        $this->gagal($this->unggah(['nama_dokumen' => 'X', 'jenis_dokumen' => 'RPP', 'file' => $this->pdf()], $admin), 400, 'Akun ini belum terhubung ke data guru.');
        $this->actingAs($admin)->get("/guru/perangkat/{$id}/berkas")->assertOk();
    }

    public function test_validasi_unggah(): void
    {
        $pesanFormat = 'File harus PDF, DOC, DOCX, JPG, atau PNG maksimal 20 MB';
        $this->gagal($this->unggah(['jenis_dokumen' => 'RPP', 'file' => $this->pdf()]), 400, 'Nama dokumen dan jenis dokumen wajib diisi');
        $this->gagal($this->unggah(['nama_dokumen' => '   ', 'jenis_dokumen' => 'RPP']), 400, 'Nama dokumen dan jenis dokumen wajib diisi');
        $this->gagal($this->unggah(['nama_dokumen' => 'A']), 400, 'Nama dokumen dan jenis dokumen wajib diisi');
        $this->gagal($this->unggah(['nama_dokumen' => str_repeat('a', 201), 'jenis_dokumen' => 'RPP']), 400, 'Nama dokumen paling banyak 200 karakter');
        $this->gagal($this->unggah(['nama_dokumen' => 'A', 'jenis_dokumen' => 'Prota']), 400, 'Jenis dokumen harus RPP, Silabus, atau Modul');
        $this->gagal($this->unggah(['nama_dokumen' => 'A', 'jenis_dokumen' => 'RPP']), 400, 'File wajib diunggah');
        $this->gagal($this->unggah(['nama_dokumen' => 'A', 'jenis_dokumen' => 'RPP', 'file' => UploadedFile::fake()->create('a.exe', 10, 'application/x-msdownload')]), 400, $pesanFormat);
        $this->gagal($this->unggah(['nama_dokumen' => 'A', 'jenis_dokumen' => 'RPP', 'file' => UploadedFile::fake()->create('besar.pdf', 21 * 1024, 'application/pdf')]), 400, $pesanFormat);
        $this->gagal($this->unggah(['nama_dokumen' => 'A', 'jenis_dokumen' => 'RPP', 'file' => $this->pdf(), 'parent_id' => 'bukan-uuid']), 404, 'Dokumen asal tidak ditemukan');
        $this->gagal($this->unggah(['nama_dokumen' => 'A', 'jenis_dokumen' => 'RPP', 'file' => $this->pdf(), 'parent_id' => (string) Str::uuid()]), 404, 'Dokumen asal tidak ditemukan');

        // Dokumen Word diterima
        $this->unggah([
            'nama_dokumen' => 'Modul Word', 'jenis_dokumen' => 'Modul', 'parent_id' => '',
            'file' => UploadedFile::fake()->create('modul.docx', 50, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'),
        ])->assertCreated()->assertJsonPath('data.versi', 1);

        $this->assertSame(1, DB::table('perangkat_pembelajaran')->where('guru_id', $this->guruId)->count());
    }

    public function test_saring_tahun_ajaran_dan_berkas_lama(): void
    {
        $this->jam('2090-07-01 06:30:00'); // 30 Juni 2090 23.30 UTC, masih 1 Juli WIB
        $baru = $this->unggah(['nama_dokumen' => 'Awal TA', 'jenis_dokumen' => 'RPP', 'file' => $this->pdf()])->json('data.id');
        $this->jam('2090-06-30 23:00:00');
        $this->unggah(['nama_dokumen' => 'TA Lalu', 'jenis_dokumen' => 'RPP', 'file' => $this->pdf()])->assertCreated();

        $ta = (string) Str::uuid();
        DB::table('tahun_ajaran')->insert(['id' => $ta, 'label' => '2090/2091 P', 'is_active' => false, 'tanggal_mulai' => '2090-07-01', 'tanggal_selesai' => '2091-06-30']);
        $this->actingAs($this->guru)->getJson("/guru/perangkat/data?tahun_ajaran_id={$ta}")->assertOk()
            ->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $baru);
        $taLalu = (string) Str::uuid();
        DB::table('tahun_ajaran')->insert(['id' => $taLalu, 'label' => '2089/2090 P', 'is_active' => false, 'tanggal_mulai' => '2089-07-01', 'tanggal_selesai' => '2090-06-30']);
        $this->actingAs($this->guru)->getJson("/guru/perangkat/data?tahun_ajaran_id={$taLalu}")->assertOk()
            ->assertJsonCount(1, 'data')->assertJsonPath('data.0.nama_dokumen', 'TA Lalu');
        $taKosong = (string) Str::uuid();
        DB::table('tahun_ajaran')->insert(['id' => $taKosong, 'label' => 'Tanpa Tanggal P', 'is_active' => false]);
        $this->actingAs($this->guru)->getJson("/guru/perangkat/data?tahun_ajaran_id={$taKosong}")->assertOk()->assertJsonCount(2, 'data');
        $this->gagal($this->actingAs($this->guru)->getJson('/guru/perangkat/data?tahun_ajaran_id=x'), 404, 'Tahun ajaran tidak ditemukan');
        $this->gagal($this->actingAs($this->guru)->getJson('/guru/perangkat/data?tahun_ajaran_id='.Str::uuid()), 404, 'Tahun ajaran tidak ditemukan');

        // Berkas lama versi teman (folder publik) tetap terbaca dan tidak ikut terhapus dari disk publik.
        Storage::disk('public')->put('perangkat-pembelajaran/lama.pdf', '%PDF lama');
        $lama = (string) Str::uuid();
        DB::table('perangkat_pembelajaran')->insert([
            'id' => $lama, 'guru_id' => $this->guruId, 'nama_dokumen' => 'Lama', 'jenis_dokumen' => 'Modul',
            'file_name' => null, 'file_path' => '/storage/perangkat-pembelajaran/lama.pdf', 'file_mime' => null,
            'versi' => 1, 'tanggal_upload' => '2090-01-01 00:00:00',
        ]);
        $this->actingAs($this->guru)->get("/guru/perangkat/{$lama}/berkas")->assertOk()
            ->assertHeader('Content-Type', 'application/octet-stream')
            ->assertHeader('Content-Disposition', 'inline; filename=perangkat');
        $this->actingAs($this->guru)->deleteJson("/guru/perangkat/{$lama}")->assertOk();
        Storage::disk('public')->assertExists('perangkat-pembelajaran/lama.pdf');

        // Berkas yang hilang dari disk
        DB::table('perangkat_pembelajaran')->where('id', $baru)->update(['file_path' => 'perangkat-pembelajaran/hilang.pdf']);
        $this->gagal($this->actingAs($this->guru)->getJson("/guru/perangkat/{$baru}/berkas"), 404, 'Berkas dokumen tidak ditemukan');
        DB::table('perangkat_pembelajaran')->where('id', $baru)->update(['file_path' => null]);
        $this->gagal($this->actingAs($this->guru)->getJson("/guru/perangkat/{$baru}/berkas"), 404, 'Berkas dokumen tidak ditemukan');
        $this->actingAs($this->guru)->deleteJson("/guru/perangkat/{$baru}")->assertOk();
    }
}
