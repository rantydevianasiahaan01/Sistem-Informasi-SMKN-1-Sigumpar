<?php

namespace Tests\Feature\Http\Kepsek;

use App\Http\Controllers\Kepsek\KepsekApiController;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

/**
 * API Kepala Sekolah `/kepsek/api/*`: pemeriksaan perangkat ajar (daftar, berkas, review, riwayat versi)
 * dan evaluasi kinerja guru.
 */
final class KepsekApiTest extends TestCase
{
    use DatabaseTransactions;

    private User $kepsek;

    private string $taId;

    private string $guru;

    private string $guru2;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        $this->travelTo('2090-12-01 09:00:00');
        $this->kepsek = $this->buatUser('kepala-sekolah');

        DB::table('tahun_ajaran')->update(['is_active' => false]);
        $this->taId = (string) Str::uuid();
        DB::table('tahun_ajaran')->insert(['id' => $this->taId, 'label' => '2090/2091 K', 'is_active' => true, 'tanggal_mulai' => '2090-07-01', 'tanggal_selesai' => '2091-06-30']);

        $this->guru = $this->buatGuru('Andi Kepsek', 'andi@demo.local');
        $this->guru2 = $this->buatGuru('Budi Kepsek', null);
        $rombel1 = $this->buatRombel('XI KEPSEK 1');
        $rombel2 = $this->buatRombel('X KEPSEK 2');
        $this->buatPengampu('Matematika K', $rombel1, $this->guru);
        $this->buatPengampu('Fisika K', $rombel2, $this->guru);
    }

    private function buatUser(string $peran): User
    {
        $role = Role::firstOrCreate(['nama' => $peran], ['label' => $peran]);
        $user = (new User)->forceFill([
            'id' => (string) Str::uuid(), 'username' => 'kepsek.api.'.Str::lower(Str::random(6)), 'nama_lengkap' => 'Kepala '.$peran,
            'password_hash' => bcrypt('Sigumpar#2026'), 'role_id' => $role->id, 'is_aktif' => true, 'harus_ganti_password' => false,
        ]);
        $user->save();

        return $user;
    }

    private function buatGuru(string $nama, ?string $email): string
    {
        $id = (string) Str::uuid();
        DB::table('guru')->insert(['id' => $id, 'nama_lengkap' => $nama, 'email' => $email, 'created_at' => now(), 'updated_at' => now()]);

        return $id;
    }

    private function buatRombel(string $nama): string
    {
        $kelas = (string) Str::uuid();
        DB::table('kelas')->insert(['id' => $kelas, 'nama_kelas' => $nama, 'tingkat' => 'XI']);
        $id = (string) Str::uuid();
        DB::table('kelas_tahun_ajaran')->insert(['id' => $id, 'kelas_id' => $kelas, 'tahun_ajaran_id' => $this->taId]);

        return $id;
    }

    private function buatPengampu(string $mapel, string $rombel, string $guru): void
    {
        $mapelId = (string) Str::uuid();
        DB::table('mata_pelajaran')->insert(['id' => $mapelId, 'kode' => Str::upper(Str::random(8)), 'nama_mapel' => $mapel, 'kkm' => 75]);
        DB::table('pengampu')->insert(['id' => (string) Str::uuid(), 'mapel_id' => $mapelId, 'kelas_tahun_ajaran_id' => $rombel, 'guru_id' => $guru]);
    }

    public function test_hanya_kepala_sekolah(): void
    {
        $this->actingAs($this->buatUser('waka-sekolah'))->getJson('/kepsek/api/evaluasi')->assertForbidden();
        $this->actingAs($this->buatUser('waka-sekolah'))->postJson('/kepsek/api/perangkat/'.Str::uuid().'/review', [])->assertForbidden();
    }

    public function test_perangkat_review_kepala_sekolah_dan_riwayat_versi(): void
    {
        Storage::disk('local')->put('perangkat/rpp.pdf', '%PDF-1.4');
        $v1 = (string) Str::uuid();
        $v2 = (string) Str::uuid();
        DB::table('perangkat_pembelajaran')->insert([
            ['id' => $v1, 'parent_id' => null, 'guru_id' => $this->guru, 'nama_dokumen' => 'RPP Matematika', 'jenis_dokumen' => 'RPP',
                'file_name' => 'rpp-1.pdf', 'file_path' => 'perangkat/rpp.pdf', 'file_mime' => 'application/pdf', 'versi' => 1, 'tanggal_upload' => '2090-11-01 01:00:00'],
            ['id' => $v2, 'parent_id' => $v1, 'guru_id' => $this->guru, 'nama_dokumen' => 'RPP Matematika', 'jenis_dokumen' => 'RPP',
                'file_name' => 'rpp-2.pdf', 'file_path' => 'perangkat/rpp.pdf', 'file_mime' => null, 'versi' => 2, 'tanggal_upload' => '2090-11-20 01:00:00'],
        ]);
        $waka = $this->buatUser('waka-sekolah');
        DB::table('review_perangkat')->insert([
            'id' => (string) Str::uuid(), 'perangkat_id' => $v1, 'reviewer_user_id' => $waka->id, 'peran_reviewer' => 'waka-sekolah',
            'status' => 'revisi', 'komentar' => 'Lengkapi tujuan', 'created_at' => '2090-11-02 01:00:00',
        ]);

        $daftar = $this->actingAs($this->kepsek)->getJson('/kepsek/api/perangkat')->assertOk()->json('data');
        $this->assertIsArray($daftar);
        $this->assertSame([$v2, $v1], array_column($daftar, 'id'));
        $this->actingAs($this->kepsek)->get("/kepsek/api/perangkat/{$v1}/berkas")->assertOk();

        $this->actingAs($this->kepsek)->postJson("/kepsek/api/perangkat/{$v2}/review", ['status' => 'disetujui', 'komentar' => 'Bagus'])->assertOk()
            ->assertJsonPath('data.status_review', 'disetujui')->assertJsonPath('data.peran_reviewer', 'kepala-sekolah');

        // Riwayat dari versi mana pun memuat seluruh rantai versi.
        foreach ([$v1, $v2] as $id) {
            $this->actingAs($this->kepsek)->getJson("/kepsek/api/perangkat/{$id}/riwayat")->assertOk()
                ->assertJsonCount(2, 'data.versi')
                ->assertJsonPath('data.versi.0.versi', 1)
                ->assertJsonPath('data.versi.0.status_review', 'revisi')
                ->assertJsonPath('data.versi.0.tanggal_upload', '2090-11-01T01:00:00+00:00')
                ->assertJsonPath('data.versi.1.status_review', 'disetujui')
                ->assertJsonPath('data.versi.1.file_mime', null)
                ->assertJsonCount(2, 'data.review')
                ->assertJsonPath('data.review.0.peran_reviewer', 'kepala-sekolah')
                ->assertJsonPath('data.review.0.reviewer_nama', 'Kepala kepala-sekolah')
                ->assertJsonPath('data.review.0.versi', 2)
                ->assertJsonPath('data.review.1.komentar', 'Lengkapi tujuan');
        }
        $this->actingAs($this->kepsek)->getJson('/kepsek/api/perangkat/'.Str::uuid().'/riwayat')->assertNotFound();

        // Review oleh Waka tetap tercatat sebagai waka-sekolah.
        $this->actingAs($waka)->postJson("/waka/api/perangkat/{$v1}/review", ['status' => 'disetujui'])->assertOk()
            ->assertJsonPath('data.peran_reviewer', 'waka-sekolah');
    }

    public function test_guru_dan_hasil_evaluasi_kinerja(): void
    {
        $this->actingAs($this->kepsek)->getJson('/kepsek/api/evaluasi/guru')->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.nama_lengkap', 'Andi Kepsek')
            ->assertJsonPath('data.0.email', 'andi@demo.local')
            ->assertJsonPath('data.0.mapel', [['nama_mapel' => 'Fisika K', 'nama_kelas' => 'X KEPSEK 2'], ['nama_mapel' => 'Matematika K', 'nama_kelas' => 'XI KEPSEK 1']]);

        $kirim = fn (array $isi) => $this->actingAs($this->kepsek)->postJson('/kepsek/api/evaluasi', $isi);
        $kirim([])->assertStatus(400)->assertJsonPath('message', 'Pilih guru terlebih dahulu');
        $kirim(['guru_id' => Str::uuid()->toString()])->assertNotFound();
        $kirim(['guru_id' => $this->guru, 'penilaian' => ['perencanaan' => 101]])->assertStatus(400)
            ->assertJsonPath('message', 'Nilai perencanaan harus antara 0 sampai 100');
        $kirim(['guru_id' => $this->guru, 'penilaian' => ['pelaksanaan' => 'abc']])->assertStatus(400);

        $kirim(['guru_id' => $this->guru, 'penilaian' => ['perencanaan' => 90, 'pelaksanaan' => 95, 'penilaian' => 90, 'pengembangan' => 85, 'kedisiplinan' => 100], 'catatan' => 'Pertahankan'])
            ->assertCreated()->assertJsonPath('data.skor', 92.3)->assertJsonPath('data.predikat', 'Sangat Baik');
        $this->travelTo('2091-02-01 09:00:00');
        $kirim(['guru_id' => $this->guru2, 'penilaian' => 'bukan-array', 'catatan' => ''])->assertCreated()
            ->assertJsonPath('data.skor', 0)->assertJsonPath('data.predikat', 'Perlu Peningkatan');
        $kirim(['guru_id' => $this->guru2, 'penilaian' => ['perencanaan' => '', 'pelaksanaan' => null]])->assertCreated();

        $hasil = $this->actingAs($this->kepsek)->getJson('/kepsek/api/evaluasi?tahun_ajaran_id='.$this->taId)->assertOk()
            ->assertJsonCount(3, 'data')
            ->json('data');
        $this->assertIsArray($hasil);
        $andi = collect($hasil)->firstWhere('nama_guru', 'Andi Kepsek');
        $this->assertIsArray($andi);
        $this->assertSame('Fisika K (X KEPSEK 2), Matematika K (XI KEPSEK 1)', $andi['mapel']);
        $this->assertSame('ganjil', $andi['semester']);
        $this->assertEquals(['perencanaan' => 90, 'pelaksanaan' => 95, 'penilaian' => 90, 'pengembangan' => 85, 'kedisiplinan' => 100], $andi['penilaian']);
        $this->assertSame('Pertahankan', $andi['catatan']);
        $this->assertSame('Kepala kepala-sekolah', $andi['evaluator_nama']);
        $this->assertSame('2090-12-01T09:00:00+00:00', $andi['created_at']);
        $budi = collect($hasil)->firstWhere('nama_guru', 'Budi Kepsek');
        $this->assertIsArray($budi);
        $this->assertNull($budi['mapel']);
        $this->assertSame('genap', $budi['semester']);
        $this->assertNull($budi['catatan']);
    }

    public function test_predikat_dan_skor(): void
    {
        $this->assertSame('Baik', KepsekApiController::predikat(75.0));
        $this->assertSame('Cukup', KepsekApiController::predikat(60.0));
        $this->assertSame(0.0, KepsekApiController::skor([]));
    }
}
