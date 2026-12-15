<?php

namespace Tests\Feature\Http\Kepsek;

use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

final class KepsekWakaModulTest extends TestCase
{
    use DatabaseTransactions;

    private function buatUser(string $roleNama): User
    {
        $role = Role::firstOrCreate(['nama' => $roleNama], ['label' => ucfirst($roleNama)]);

        $user = new User;
        $user->forceFill([
            'id' => (string) Str::uuid(),
            'username' => 'pimpinan.'.$roleNama.'.'.Str::random(6),
            'nama_lengkap' => 'Pimpinan '.$roleNama,
            'password_hash' => bcrypt('Sigumpar#2026'),
            'role_id' => $role->id,
            'is_aktif' => true,
            'harus_ganti_password' => false,
        ]);
        $user->save();

        return $user;
    }

    public function test_kepsek_seluruh_menu_review_evaluasi_dan_persetujuan_pengembalian(): void
    {
        $kepsek = $this->buatUser('kepala-sekolah');
        $bk = $this->buatUser('bk');

        $guruId = (string) Str::uuid();
        DB::table('guru')->insert(['id' => $guruId, 'nama_lengkap' => 'Guru Evaluasi', 'created_at' => now(), 'updated_at' => now()]);
        $perangkatId = (string) Str::uuid();
        DB::table('perangkat_pembelajaran')->insert([
            'id' => $perangkatId,
            'guru_id' => $guruId,
            'nama_dokumen' => 'RPP Kepsek',
            'jenis_dokumen' => 'RPP',
            'versi' => 1,
            'tanggal_upload' => now(),
        ]);

        // Tanpa tahun ajaran aktif
        DB::table('tahun_ajaran')->update(['is_active' => false]);
        $this->actingAs($kepsek)->post('/kepsek/evaluasi-kinerja', [])->assertRedirect()->assertSessionHas('error');

        $taId = (string) Str::uuid();
        DB::table('tahun_ajaran')->insert(['id' => $taId, 'label' => '2026/2027 Kepsek', 'is_active' => true]);

        $this->actingAs($kepsek)->get('/kepsek/absensi-guru')->assertOk();
        $this->actingAs($kepsek)->get('/kepsek/absensi-siswa')->assertOk();
        $this->actingAs($kepsek)->get('/kepsek/perangkat-ajar')->assertOk();
        $this->actingAs($kepsek)->post("/kepsek/perangkat-ajar/{$perangkatId}/review", [
            'status' => 'disetujui',
            'komentar' => 'Baik sekali',
        ])->assertRedirect()->assertSessionHas('sukses');

        $this->actingAs($kepsek)->post('/kepsek/evaluasi-kinerja', [
            'guru_id' => $guruId,
            'semester' => 'ganjil',
            'perencanaan' => 90,
            'pelaksanaan' => 88,
            'penilaian' => 85,
            'pengembangan' => 82,
            'kedisiplinan' => 95,
            'catatan' => 'Pertahankan',
        ])->assertRedirect()->assertSessionHas('sukses');
        $this->actingAs($kepsek)->get('/kepsek/evaluasi-kinerja')->assertOk();

        $evaluasiId = (string) DB::table('evaluasi_guru')->where('guru_id', $guruId)->value('id');
        $this->actingAs($kepsek)->put("/kepsek/evaluasi-kinerja/{$evaluasiId}", [
            'semester' => 'genap',
            'perencanaan' => 92,
            'pelaksanaan' => 90,
            'penilaian' => 88,
            'pengembangan' => 86,
            'kedisiplinan' => 94,
            'catatan' => 'Ditingkatkan',
        ])->assertRedirect()->assertSessionHas('sukses');
        $notFoundId = (string) Str::uuid();
        $this->actingAs($kepsek)->put("/kepsek/evaluasi-kinerja/{$notFoundId}", [
            'semester' => 'genap',
            'perencanaan' => 90,
            'pelaksanaan' => 90,
            'penilaian' => 90,
            'pengembangan' => 90,
            'kedisiplinan' => 90,
        ])->assertRedirect()->assertSessionHas('error');

        $this->actingAs($kepsek)->delete("/kepsek/evaluasi-kinerja/{$evaluasiId}")->assertRedirect()->assertSessionHas('sukses');
        $this->actingAs($kepsek)->delete("/kepsek/evaluasi-kinerja/{$notFoundId}")->assertRedirect()->assertSessionHas('error');

        // Template & Impor Evaluasi Kinerja (Excel/JSON)
        $this->actingAs($kepsek)->get('/kepsek/evaluasi-kinerja/template?format=xlsx')->assertOk();
        $this->actingAs($kepsek)->get('/kepsek/evaluasi-kinerja/template?format=json')->assertOk();
        $this->actingAs($kepsek)->post('/kepsek/evaluasi-kinerja/import', [
            'file' => UploadedFile::fake()->create('evaluasi.txt', 10),
        ])->assertRedirect()->assertSessionHas('error');
        $this->actingAs($kepsek)->post('/kepsek/evaluasi-kinerja/import', [
            'file' => UploadedFile::fake()->createWithContent('kosong.json', '[]'),
        ])->assertRedirect()->assertSessionHas('error');
        $jsonImport = json_encode([
            [
                'nama_guru' => 'guru kepsek',
                'semester' => 'genap',
                'perencanaan' => 90,
                'pelaksanaan' => 88,
                'penilaian' => 85,
                'pengembangan' => 80,
                'kedisiplinan' => 92,
                'catatan' => 'Baik',
            ],
            [
                'nama_guru' => 'Guru Tidak Ada',
                'semester' => 'ganjil',
                'perencanaan' => 70,
            ],
        ]);
        $this->actingAs($kepsek)->post('/kepsek/evaluasi-kinerja/import', [
            'file' => UploadedFile::fake()->createWithContent('evaluasi.json', is_string($jsonImport) ? $jsonImport : '[]'),
        ])->assertRedirect()->assertSessionHas('sukses');

        DB::table('tahun_ajaran')->where('id', $taId)->update(['is_active' => false]);
        $this->actingAs($kepsek)->post('/kepsek/evaluasi-kinerja/import', [
            'file' => UploadedFile::fake()->createWithContent('evaluasi.json', is_string($jsonImport) ? $jsonImport : '[]'),
        ])->assertRedirect()->assertSessionHas('sukses');
        DB::table('tahun_ajaran')->where('id', $taId)->update(['is_active' => true]);

        $this->actingAs($kepsek)->get('/kepsek/pkl')->assertOk();
        $this->actingAs($kepsek)->get('/kepsek/ukk')->assertOk();
        $this->actingAs($kepsek)->get('/kepsek/rekap-nilai-final')->assertOk();

        // Persetujuan pengembalian (K-14)
        $siswaId = (string) Str::uuid();
        DB::table('siswa')->insert(['id' => $siswaId, 'nisn' => '222001', 'nama_lengkap' => 'Siswa Kembali', 'created_at' => now(), 'updated_at' => now()]);
        $kelasId = (string) Str::uuid();
        DB::table('kelas')->insert(['id' => $kelasId, 'nama_kelas' => 'X TKR 2', 'tingkat' => 'X']);
        $rombelId = (string) Str::uuid();
        DB::table('kelas_tahun_ajaran')->insert(['id' => $rombelId, 'kelas_id' => $kelasId, 'tahun_ajaran_id' => $taId]);
        DB::table('siswa_kelas_tahun_ajaran')->insert(['id' => (string) Str::uuid(), 'siswa_id' => $siswaId, 'kelas_tahun_ajaran_id' => $rombelId, 'status' => 'aktif']);

        // Pengaju sendiri tidak boleh memutuskan
        $selfId = (string) Str::uuid();
        DB::table('pengembalian_siswa')->insert([
            'id' => $selfId,
            'siswa_id' => $siswaId,
            'tanggal_pengajuan' => '2026-12-14',
            'jenis' => 'Pembinaan',
            'alasan' => 'Alasan',
            'status' => 'diajukan',
            'diajukan_oleh' => $kepsek->id,
        ]);
        $this->actingAs($kepsek)->post("/kepsek/persetujuan-pengembalian/{$selfId}/keputusan", [
            'keputusan' => 'disetujui',
        ])->assertRedirect()->assertSessionHas('error');

        // Pengajuan oleh BK
        $bkPengId = (string) Str::uuid();
        DB::table('pengembalian_siswa')->insert([
            'id' => $bkPengId,
            'siswa_id' => $siswaId,
            'tanggal_pengajuan' => '2026-12-14',
            'jenis' => 'Pembinaan',
            'alasan' => 'Alasan BK',
            'status' => 'diajukan',
            'diajukan_oleh' => $bk->id,
        ]);
        $this->actingAs($kepsek)->get('/kepsek/persetujuan-pengembalian')->assertOk();

        // Penolakan tanpa catatan ditolak
        $this->actingAs($kepsek)->post("/kepsek/persetujuan-pengembalian/{$bkPengId}/keputusan", [
            'keputusan' => 'ditolak',
        ])->assertRedirect()->assertSessionHas('error');

        // Disetujui -> status siswa_kelas_tahun_ajaran menjadi dikembalikan
        $this->actingAs($kepsek)->post("/kepsek/persetujuan-pengembalian/{$bkPengId}/keputusan", [
            'keputusan' => 'disetujui',
            'catatan_keputusan' => 'Disetujui kepsek',
        ])->assertRedirect()->assertSessionHas('sukses');

        $this->assertDatabaseHas('siswa_kelas_tahun_ajaran', ['siswa_id' => $siswaId, 'status' => 'dikembalikan']);

        // Keputusan kedua pada pengajuan yg sudah diputuskan -> error
        $this->actingAs($kepsek)->post("/kepsek/persetujuan-pengembalian/{$bkPengId}/keputusan", [
            'keputusan' => 'ditolak',
            'catatan_keputusan' => 'Telat',
        ])->assertRedirect()->assertSessionHas('error');
    }

    public function test_waka_seluruh_menu_kurikulum_supervisi_dan_monitoring(): void
    {
        $waka = $this->buatUser('waka-sekolah');

        DB::table('tahun_ajaran')->update(['is_active' => false]);
        $this->actingAs($waka)->post('/waka/kurikulum/program', [])->assertRedirect()->assertSessionHas('error');

        $taId = (string) Str::uuid();
        DB::table('tahun_ajaran')->insert(['id' => $taId, 'label' => '2026/2027 Waka', 'is_active' => true]);
        $kelasId = (string) Str::uuid();
        DB::table('kelas')->insert(['id' => $kelasId, 'nama_kelas' => 'XI TKJ 2', 'tingkat' => 'XI']);
        $rombelId = (string) Str::uuid();
        DB::table('kelas_tahun_ajaran')->insert(['id' => $rombelId, 'kelas_id' => $kelasId, 'tahun_ajaran_id' => $taId]);
        $mapelId = (string) Str::uuid();
        DB::table('mata_pelajaran')->insert(['id' => $mapelId, 'kode' => 'TLJ', 'nama_mapel' => 'Teknologi Layanan', 'kkm' => 75]);
        $guruId = (string) Str::uuid();
        DB::table('guru')->insert(['id' => $guruId, 'nama_lengkap' => 'Guru Waka', 'created_at' => now(), 'updated_at' => now()]);
        $pengampuId = (string) Str::uuid();
        DB::table('pengampu')->insert(['id' => $pengampuId, 'mapel_id' => $mapelId, 'kelas_tahun_ajaran_id' => $rombelId, 'guru_id' => $guruId]);

        $perangkatId = (string) Str::uuid();
        DB::table('perangkat_pembelajaran')->insert([
            'id' => $perangkatId,
            'guru_id' => $guruId,
            'nama_dokumen' => 'Silabus Waka',
            'jenis_dokumen' => 'Silabus',
            'versi' => 1,
            'tanggal_upload' => now(),
        ]);

        $this->actingAs($waka)->get('/waka/kurikulum')->assertOk();
        $this->actingAs($waka)->post('/waka/kurikulum/program', [
            'nama_program' => 'Workshop Kurikulum',
            'bidang' => 'Kurikulum',
            'status' => 'berjalan',
        ])->assertRedirect()->assertSessionHas('sukses');

        $programId = (string) DB::table('program_kerja')->where('nama_program', 'Workshop Kurikulum')->value('id');
        $this->actingAs($waka)->put("/waka/kurikulum/program/{$programId}", [
            'nama_program' => 'Workshop Kurikulum Revisi',
            'bidang' => 'Akademik',
            'status' => 'selesai',
        ])->assertRedirect()->assertSessionHas('sukses');
        $notFoundWaka = (string) Str::uuid();
        $this->actingAs($waka)->put("/waka/kurikulum/program/{$notFoundWaka}", [
            'nama_program' => 'Tidak Ada',
            'status' => 'berjalan',
        ])->assertRedirect()->assertSessionHas('error');
        $this->actingAs($waka)->delete("/waka/kurikulum/program/{$programId}")->assertRedirect()->assertSessionHas('sukses');
        $this->actingAs($waka)->delete("/waka/kurikulum/program/{$notFoundWaka}")->assertRedirect()->assertSessionHas('error');

        $this->actingAs($waka)->post('/waka/kurikulum/supervisi', [
            'pengampu_id' => $pengampuId,
            'tanggal' => '2026-12-14',
            'aspek_penilaian' => 'Pengelolaan Kelas',
            'nilai' => 88,
            'catatan' => 'Sangat baik',
        ])->assertRedirect()->assertSessionHas('sukses');

        $supervisiId = (string) DB::table('supervisi_guru')->where('pengampu_id', $pengampuId)->value('id');
        $this->actingAs($waka)->put("/waka/kurikulum/supervisi/{$supervisiId}", [
            'pengampu_id' => $pengampuId,
            'tanggal' => '2026-12-15',
            'aspek_penilaian' => 'RPP',
            'nilai' => 92,
            'catatan' => 'Mantap',
        ])->assertRedirect()->assertSessionHas('sukses');
        $this->actingAs($waka)->put("/waka/kurikulum/supervisi/{$notFoundWaka}", [
            'pengampu_id' => $pengampuId,
            'tanggal' => '2026-12-15',
        ])->assertRedirect()->assertSessionHas('error');
        $this->actingAs($waka)->delete("/waka/kurikulum/supervisi/{$supervisiId}")->assertRedirect()->assertSessionHas('sukses');
        $this->actingAs($waka)->delete("/waka/kurikulum/supervisi/{$notFoundWaka}")->assertRedirect()->assertSessionHas('error');

        $this->actingAs($waka)->get('/waka/jadwal')->assertOk();
        $this->actingAs($waka)->get('/waka/absensi-guru')->assertOk();
        $this->actingAs($waka)->get('/waka/perangkat')->assertOk();
        $this->actingAs($waka)->post("/waka/perangkat/{$perangkatId}/review", [
            'status' => 'revisi',
            'komentar' => 'Lengkapi rubrik',
        ])->assertRedirect()->assertSessionHas('sukses');
        $this->actingAs($waka)->get('/waka/parenting')->assertOk();
    }
}
