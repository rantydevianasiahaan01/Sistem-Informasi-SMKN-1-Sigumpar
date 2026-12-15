<?php

namespace Tests\Feature\Http\Vocational;

use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

final class VocationalModulTest extends TestCase
{
    use DatabaseTransactions;

    private function buatUser(string $roleNama): User
    {
        $role = Role::firstOrCreate(['nama' => $roleNama], ['label' => ucfirst($roleNama)]);

        $user = new User;
        $user->forceFill([
            'id' => (string) Str::uuid(),
            'username' => 'voc.'.$roleNama.'.'.Str::random(6),
            'nama_lengkap' => 'Penguji '.$roleNama,
            'password_hash' => bcrypt('Sigumpar#2026'),
            'role_id' => $role->id,
            'is_aktif' => true,
            'harus_ganti_password' => false,
        ]);
        $user->save();

        return $user;
    }

    public function test_role_gating_pramuka_dan_vokasi(): void
    {
        $tu = $this->buatUser('tata-usaha');

        $this->actingAs($tu)->get('/vocational/absensi')->assertForbidden();
        $this->actingAs($tu)->get('/pramuka/silabus')->assertForbidden();
        $this->actingAs($tu)->get('/pramuka/laporan')->assertForbidden();
        $this->actingAs($tu)->get('/vokasi/lokasi-pkl')->assertForbidden();
        $this->actingAs($tu)->get('/vokasi/soal-ukk')->assertForbidden();
    }

    public function test_pramuka_absensi_silabus_dan_laporan(): void
    {
        Storage::fake('public');
        $pramuka = $this->buatUser('pramuka');

        DB::table('tahun_ajaran')->update(['is_active' => false]);
        $taId = (string) Str::uuid();
        DB::table('tahun_ajaran')->insert(['id' => $taId, 'label' => '2026/2027 Pramuka', 'is_active' => true]);
        $kelasId = (string) Str::uuid();
        DB::table('kelas')->insert(['id' => $kelasId, 'nama_kelas' => 'X TKR 1', 'tingkat' => 'X']);
        $rombelId = (string) Str::uuid();
        DB::table('kelas_tahun_ajaran')->insert(['id' => $rombelId, 'kelas_id' => $kelasId, 'tahun_ajaran_id' => $taId]);
        $siswaId = (string) Str::uuid();
        DB::table('siswa')->insert(['id' => $siswaId, 'nisn' => '666001', 'nama_lengkap' => 'Siswa Pramuka', 'created_at' => now(), 'updated_at' => now()]);
        DB::table('siswa_kelas_tahun_ajaran')->insert(['id' => (string) Str::uuid(), 'siswa_id' => $siswaId, 'kelas_tahun_ajaran_id' => $rombelId, 'status' => 'aktif']);

        $this->actingAs($pramuka)->get('/vocational/absensi')->assertOk();
        $absensiPayload = [
            'kelas_tahun_ajaran_id' => $rombelId,
            'tanggal' => '2026-12-14',
            'deskripsi' => 'Latihan Tali Temali',
            'items' => [['siswa_id' => $siswaId, 'status' => 'hadir', 'keterangan' => 'Aktif']],
        ];
        $this->actingAs($pramuka)->post('/vocational/absensi', $absensiPayload)->assertRedirect()->assertSessionHas('sukses');
        $this->actingAs($pramuka)->post('/vocational/absensi', $absensiPayload)->assertRedirect()->assertSessionHas('sukses');

        $this->actingAs($pramuka)->get('/pramuka/silabus')->assertOk();
        $this->actingAs($pramuka)->post('/pramuka/silabus', [
            'judul_kegiatan' => 'Pioneering',
            'tanggal' => '2026-12-14',
            'file' => UploadedFile::fake()->create('silabus.pdf', 100, 'application/pdf'),
        ])->assertRedirect()->assertSessionHas('sukses');
        $silabusId = (string) DB::table('silabus_pramuka')->where('judul_kegiatan', 'Pioneering')->value('id');
        $this->actingAs($pramuka)->delete("/pramuka/silabus/{$silabusId}")->assertRedirect()->assertSessionHas('sukses');

        $this->actingAs($pramuka)->get('/pramuka/laporan')->assertOk();
        $this->actingAs($pramuka)->post('/pramuka/laporan', [
            'judul' => 'Perkemahan Sabtu Minggu',
            'deskripsi' => 'Berjalan baik',
            'tanggal' => '2026-12-14',
        ])->assertRedirect()->assertSessionHas('sukses');
        $laporanId = (string) DB::table('laporan_pramuka')->where('judul', 'Perkemahan Sabtu Minggu')->value('id');
        $this->actingAs($pramuka)->delete("/pramuka/laporan/{$laporanId}")->assertRedirect()->assertSessionHas('sukses');
    }

    public function test_vokasi_pkl_lokasi_progres_nilai_dan_perpindahan_permanen(): void
    {
        $vokasi = $this->buatUser('vokasi');
        $siswaId = (string) Str::uuid();
        DB::table('siswa')->insert(['id' => $siswaId, 'nisn' => '555001', 'nama_lengkap' => 'Siswa PKL', 'created_at' => now(), 'updated_at' => now()]);

        DB::table('tahun_ajaran')->update(['is_active' => false]);
        $this->actingAs($vokasi)->post('/vokasi/lokasi-pkl/penempatan', [])->assertRedirect()->assertSessionHas('error');
        $this->actingAs($vokasi)->post('/vokasi/nilai-pkl', [])->assertRedirect()->assertSessionHas('error');

        $taId = (string) Str::uuid();
        DB::table('tahun_ajaran')->insert(['id' => $taId, 'label' => '2026/2027 PKL', 'is_active' => true]);

        $this->actingAs($vokasi)->get('/vokasi/lokasi-pkl')->assertOk();
        $this->actingAs($vokasi)->post('/vokasi/lokasi-pkl/perusahaan', ['nama' => 'PT Toba Pulp', 'bidang_usaha' => 'Industri'])
            ->assertRedirect()->assertSessionHas('sukses');
        $this->actingAs($vokasi)->post('/vokasi/lokasi-pkl/perusahaan', ['nama' => 'PT Inalum', 'bidang_usaha' => 'Logam'])
            ->assertRedirect()->assertSessionHas('sukses');
        $this->actingAs($vokasi)->post('/vokasi/lokasi-pkl/perusahaan', ['nama' => 'PT Hapus'])
            ->assertRedirect()->assertSessionHas('sukses');

        $pt1Id = (string) DB::table('perusahaan_pkl')->where('nama', 'PT Toba Pulp')->value('id');
        $pt2Id = (string) DB::table('perusahaan_pkl')->where('nama', 'PT Inalum')->value('id');
        $ptHapusId = (string) DB::table('perusahaan_pkl')->where('nama', 'PT Hapus')->value('id');

        $this->actingAs($vokasi)->delete("/vokasi/lokasi-pkl/perusahaan/{$ptHapusId}")->assertRedirect()->assertSessionHas('sukses');

        $this->actingAs($vokasi)->post('/vokasi/lokasi-pkl/penempatan', [
            'siswa_id' => $siswaId,
            'perusahaan_id' => $pt1Id,
            'posisi' => 'Teknisi',
            'tanggal_mulai' => '2026-12-01',
        ])->assertRedirect()->assertSessionHas('sukses');

        // Perusahaan yang sudah dipakai tidak bisa dihapus
        $this->actingAs($vokasi)->delete("/vokasi/lokasi-pkl/perusahaan/{$pt1Id}")->assertRedirect()->assertSessionHas('error');

        $penempatanId = (string) DB::table('penempatan_pkl')->where('siswa_id', $siswaId)->value('id');

        // Progres PKL
        $this->actingAs($vokasi)->get('/vokasi/progres-pkl')->assertOk();
        $this->actingAs($vokasi)->post('/vokasi/progres-pkl', [
            'penempatan_id' => $penempatanId,
            'minggu_ke' => 1,
            'deskripsi' => 'Orientasi',
        ])->assertRedirect()->assertSessionHas('sukses');
        $this->actingAs($vokasi)->post('/vokasi/progres-pkl', [
            'penempatan_id' => $penempatanId,
            'minggu_ke' => 1,
            'deskripsi' => 'Duplikat',
        ])->assertRedirect()->assertSessionHas('error');

        // Nilai PKL (insert & update)
        $nilaiPayload = ['siswa_id' => $siswaId, 'nilai_praktik' => 90, 'nilai_sikap' => 85, 'nilai_laporan' => 80];
        $this->actingAs($vokasi)->post('/vokasi/nilai-pkl', $nilaiPayload)->assertRedirect()->assertSessionHas('sukses');
        $this->actingAs($vokasi)->post('/vokasi/nilai-pkl', $nilaiPayload)->assertRedirect()->assertSessionHas('sukses');
        $this->actingAs($vokasi)->get('/vokasi/nilai-pkl')->assertOk();

        // Perpindahan PKL (permanen)
        $this->actingAs($vokasi)->get('/vokasi/perpindahan-pkl')->assertOk();
        $this->actingAs($vokasi)->post('/vokasi/perpindahan-pkl', [
            'penempatan_asal_id' => $penempatanId,
            'perusahaan_tujuan_id' => $pt2Id,
            'tanggal_pindah' => '2026-12-14',
            'alasan' => 'Penyesuaian kompetensi',
            'disetujui_oleh' => 'vokasi',
        ])->assertRedirect()->assertSessionHas('sukses');

        // Penempatan asal kini status = 'pindah', tidak bisa dipindah lagi
        $this->actingAs($vokasi)->post('/vokasi/perpindahan-pkl', [
            'penempatan_asal_id' => $penempatanId,
            'perusahaan_tujuan_id' => $pt1Id,
            'tanggal_pindah' => '2026-12-15',
            'alasan' => 'Coba lagi',
            'disetujui_oleh' => 'vokasi',
        ])->assertRedirect()->assertSessionHas('error');
    }

    public function test_vokasi_ukk_soal_progres_nilai_dan_sertifikat(): void
    {
        Storage::fake('public');
        $vokasi = $this->buatUser('vokasi');

        DB::table('tahun_ajaran')->update(['is_active' => false]);
        $taId = (string) Str::uuid();
        DB::table('tahun_ajaran')->insert(['id' => $taId, 'label' => '2026/2027 UKK', 'is_active' => true]);
        $kelasId = (string) Str::uuid();
        DB::table('kelas')->insert(['id' => $kelasId, 'nama_kelas' => 'XII RPL 1', 'tingkat' => 'XII']);
        $rombelId = (string) Str::uuid();
        DB::table('kelas_tahun_ajaran')->insert(['id' => $rombelId, 'kelas_id' => $kelasId, 'tahun_ajaran_id' => $taId]);
        $siswaId = (string) Str::uuid();
        DB::table('siswa')->insert(['id' => $siswaId, 'nisn' => '444001', 'nama_lengkap' => 'Siswa UKK', 'created_at' => now(), 'updated_at' => now()]);

        $this->actingAs($vokasi)->get('/vokasi/soal-ukk')->assertOk();
        $this->actingAs($vokasi)->post('/vokasi/soal-ukk', [
            'kelas_tahun_ajaran_id' => $rombelId,
            'judul_tugas' => 'Aplikasi Kasir',
            'instruksi' => 'Buat CRUD lengkap.',
            'file' => UploadedFile::fake()->create('soal.pdf', 100, 'application/pdf'),
        ])->assertRedirect()->assertSessionHas('sukses');
        $soalId = (string) DB::table('soal_ukk')->where('judul_tugas', 'Aplikasi Kasir')->value('id');

        $this->actingAs($vokasi)->get('/vokasi/progres-ukk')->assertOk();
        $this->actingAs($vokasi)->post('/vokasi/progres-ukk', [
            'siswa_id' => $siswaId,
            'soal_id' => $soalId,
            'tahap' => 'Desain DB',
            'tanggal' => '2026-12-14',
        ])->assertRedirect()->assertSessionHas('sukses');

        $nilaiPayload = ['siswa_id' => $siswaId, 'soal_id' => $soalId, 'nilai_praktik' => 92, 'nilai_sikap' => 88];
        $this->actingAs($vokasi)->post('/vokasi/nilai-ukk', $nilaiPayload)->assertRedirect()->assertSessionHas('sukses');
        $this->actingAs($vokasi)->post('/vokasi/nilai-ukk', $nilaiPayload)->assertRedirect()->assertSessionHas('sukses');
        $this->actingAs($vokasi)->get('/vokasi/nilai-ukk')->assertOk();

        $this->actingAs($vokasi)->get('/vokasi/sertifikat-ukk')->assertOk();
        $this->actingAs($vokasi)->post('/vokasi/sertifikat-ukk', [
            'siswa_id' => $siswaId,
            'nomor_sertifikat' => 'UKK/2026/001',
            'tanggal_terbit' => '2026-12-14',
            'predikat' => 'Sangat Kompeten',
            'file' => UploadedFile::fake()->create('sertifikat.pdf', 100, 'application/pdf'),
        ])->assertRedirect()->assertSessionHas('sukses');

        $this->actingAs($vokasi)->delete("/vokasi/soal-ukk/{$soalId}")->assertRedirect()->assertSessionHas('sukses');
    }
}
