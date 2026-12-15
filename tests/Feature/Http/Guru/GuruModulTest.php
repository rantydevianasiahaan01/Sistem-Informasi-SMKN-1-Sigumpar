<?php

namespace Tests\Feature\Http\Guru;

use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

final class GuruModulTest extends TestCase
{
    use DatabaseTransactions;

    private function buatUser(string $roleNama, ?string $guruId = null): User
    {
        $role = Role::firstOrCreate(['nama' => $roleNama], ['label' => ucfirst($roleNama)]);

        $user = new User;
        $user->forceFill([
            'id' => (string) Str::uuid(),
            'username' => 'guru.test.'.Str::random(6),
            'nama_lengkap' => 'Guru Penguji',
            'password_hash' => bcrypt('Sigumpar#2026'),
            'role_id' => $role->id,
            'guru_id' => $guruId,
            'is_aktif' => true,
            'harus_ganti_password' => false,
        ]);
        $user->save();

        return $user;
    }

    public function test_role_selain_guru_mapel_ditolak(): void
    {
        $tu = $this->buatUser('tata-usaha');

        $this->actingAs($tu)->get('/input-nilai')->assertForbidden();
        $this->actingAs($tu)->get('/absensi-siswa')->assertForbidden();
        $this->actingAs($tu)->get('/absensi-guru')->assertForbidden();
        $this->actingAs($tu)->get('/perangkat-pembelajaran')->assertForbidden();
    }

    public function test_input_nilai_bobot_konversi_harian_dan_riwayat(): void
    {
        $guruId = (string) Str::uuid();
        DB::table('guru')->insert(['id' => $guruId, 'nama_lengkap' => 'Guru Nilai', 'created_at' => now(), 'updated_at' => now()]);
        $guru = $this->buatUser('guru-mapel', $guruId);

        DB::table('tahun_ajaran')->update(['is_active' => false]);
        $taId = (string) Str::uuid();
        DB::table('tahun_ajaran')->insert(['id' => $taId, 'label' => '2026/2027 Nilai', 'is_active' => true]);

        $kelasId = (string) Str::uuid();
        DB::table('kelas')->insert(['id' => $kelasId, 'nama_kelas' => 'X TKJ 1', 'tingkat' => 'X']);
        $rombelId = (string) Str::uuid();
        DB::table('kelas_tahun_ajaran')->insert(['id' => $rombelId, 'kelas_id' => $kelasId, 'tahun_ajaran_id' => $taId]);
        $mapelId = (string) Str::uuid();
        DB::table('mata_pelajaran')->insert(['id' => $mapelId, 'kode' => 'MTK', 'nama_mapel' => 'Matematika', 'kkm' => 75]);
        $pengampuId = (string) Str::uuid();
        DB::table('pengampu')->insert([
            'id' => $pengampuId,
            'mapel_id' => $mapelId,
            'kelas_tahun_ajaran_id' => $rombelId,
            'guru_id' => $guruId,
        ]);

        $siswaId = (string) Str::uuid();
        DB::table('siswa')->insert(['id' => $siswaId, 'nisn' => '999001', 'nama_lengkap' => 'Siswa Uji', 'created_at' => now(), 'updated_at' => now()]);
        DB::table('siswa_kelas_tahun_ajaran')->insert([
            'id' => (string) Str::uuid(),
            'siswa_id' => $siswaId,
            'kelas_tahun_ajaran_id' => $rombelId,
            'status' => 'aktif',
        ]);

        $this->actingAs($guru)->get('/input-nilai')->assertOk();

        // Bobot tidak = 100 ditolak
        $this->actingAs($guru)->post('/input-nilai/bobot', [
            'pengampu_id' => $pengampuId,
            'semester' => 'ganjil',
            'bobot_harian' => 10,
            'bobot_tugas' => 10,
            'bobot_kuis' => 10,
            'bobot_uts' => 10,
            'bobot_uas' => 10,
            'bobot_praktik' => 10,
            'bobot_perilaku' => 10,
        ])->assertRedirect()->assertSessionHas('error');

        // Bobot = 100 (insert & update)
        $bobotPayload = [
            'pengampu_id' => $pengampuId,
            'semester' => 'ganjil',
            'bobot_harian' => 10,
            'bobot_tugas' => 15,
            'bobot_kuis' => 10,
            'bobot_uts' => 20,
            'bobot_uas' => 20,
            'bobot_praktik' => 15,
            'bobot_perilaku' => 10,
        ];
        $this->actingAs($guru)->post('/input-nilai/bobot', $bobotPayload)->assertRedirect()->assertSessionHas('sukses');
        $this->actingAs($guru)->post('/input-nilai/bobot', $bobotPayload)->assertRedirect()->assertSessionHas('sukses');

        // Konversi perilaku (insert & update)
        $konversiPayload = [
            'pengampu_id' => $pengampuId,
            'A' => 95,
            'B' => 85,
            'C' => 75,
            'D' => 65,
            'E' => 50,
        ];
        $this->actingAs($guru)->post('/input-nilai/konversi', $konversiPayload)->assertRedirect()->assertSessionHas('sukses');
        $this->actingAs($guru)->post('/input-nilai/konversi', $konversiPayload)->assertRedirect()->assertSessionHas('sukses');

        // Nilai siswa (insert + update dengan riwayat)
        $this->actingAs($guru)->post('/input-nilai/nilai', [
            'pengampu_id' => $pengampuId,
            'semester' => 'ganjil',
            'siswa_id' => $siswaId,
            'tugas' => 80,
            'kuis' => 85,
            'uts' => 78,
            'uas' => 82,
            'praktik' => 88,
            'predikat_perilaku' => 'A',
        ])->assertRedirect()->assertSessionHas('sukses');

        $this->actingAs($guru)->post('/input-nilai/nilai', [
            'pengampu_id' => $pengampuId,
            'semester' => 'ganjil',
            'siswa_id' => $siswaId,
            'tugas' => 90,
            'kuis' => 85,
            'uts' => 78,
            'uas' => 82,
            'praktik' => 88,
            'predikat_perilaku' => 'B',
        ])->assertRedirect()->assertSessionHas('sukses');

        $this->assertDatabaseHas('riwayat_nilai', ['komponen' => 'tugas', 'nilai_baru' => '90']);

        // Template & Impor Excel/JSON Nilai Siswa
        $this->actingAs($guru)->get("/input-nilai/template?pengampu_id={$pengampuId}&semester=ganjil&format=xlsx")->assertOk();
        $this->actingAs($guru)->get("/input-nilai/template?pengampu_id={$pengampuId}&semester=invalid&format=json")->assertOk();
        $this->actingAs($guru)->get('/input-nilai/template?format=xlsx')->assertOk();

        $this->actingAs($guru)->post('/input-nilai/import', [
            'pengampu_id' => $pengampuId,
            'semester' => 'ganjil',
            'file' => UploadedFile::fake()->create('nilai.txt', 10),
        ])->assertRedirect()->assertSessionHas('error');

        $this->actingAs($guru)->post('/input-nilai/import', [
            'pengampu_id' => $pengampuId,
            'semester' => 'ganjil',
            'file' => UploadedFile::fake()->createWithContent('kosong.json', '[]'),
        ])->assertRedirect()->assertSessionHas('error');

        $jsonNilai = json_encode([
            [
                'nisn' => '999001',
                'tugas' => 92,
                'kuis' => 88,
                'uts' => 85,
                'uas' => 90,
                'praktik' => 91,
                'predikat_perilaku' => 'A',
            ],
            [
                'nisn' => '0000000000',
                'tugas' => 70,
            ],
        ]);
        $this->actingAs($guru)->post('/input-nilai/import', [
            'pengampu_id' => $pengampuId,
            'semester' => 'ganjil',
            'file' => UploadedFile::fake()->createWithContent('nilai.json', is_string($jsonNilai) ? $jsonNilai : '[]'),
        ])->assertRedirect()->assertSessionHas('sukses');

        // Penilaian harian
        $this->actingAs($guru)->post('/input-nilai/harian', [
            'pengampu_id' => $pengampuId,
            'semester' => 'ganjil',
            'judul' => 'UH 1',
            'jenis' => 'ulangan_harian',
            'tanggal' => '2026-12-14',
            'nilai' => [
                ['siswa_id' => $siswaId, 'nilai' => 85],
            ],
        ])->assertRedirect()->assertSessionHas('sukses');

        // Template & Impor Penilaian Harian (Excel/JSON)
        $this->actingAs($guru)->get("/input-nilai/harian/template?pengampu_id={$pengampuId}&format=xlsx")->assertOk();
        $this->actingAs($guru)->get('/input-nilai/harian/template?format=json')->assertOk();
        $this->actingAs($guru)->post('/input-nilai/harian/import', [
            'pengampu_id' => $pengampuId,
            'semester' => 'ganjil',
            'file' => UploadedFile::fake()->create('harian.txt', 10),
        ])->assertRedirect()->assertSessionHas('error');
        $this->actingAs($guru)->post('/input-nilai/harian/import', [
            'pengampu_id' => $pengampuId,
            'semester' => 'ganjil',
            'file' => UploadedFile::fake()->createWithContent('kosong.json', '[]'),
        ])->assertRedirect()->assertSessionHas('error');
        $jsonHarian = json_encode([
            ['judul' => '', 'tanggal' => '2026-12-15'],
            ['judul' => 'Kuis 1', 'jenis' => 'kuis', 'tanggal' => '2026-12-15', 'nisn' => '999001', 'nilai' => 88],
            ['judul' => 'Kuis 1', 'jenis' => 'kuis', 'tanggal' => '2026-12-15', 'nisn' => '000000', 'nilai' => 70],
        ]);
        $this->actingAs($guru)->post('/input-nilai/harian/import', [
            'pengampu_id' => $pengampuId,
            'semester' => 'ganjil',
            'file' => UploadedFile::fake()->createWithContent('harian.json', is_string($jsonHarian) ? $jsonHarian : '[]'),
        ])->assertRedirect()->assertSessionHas('sukses');

        $this->actingAs($guru)->get("/input-nilai?pengampu_id={$pengampuId}&semester=invalid")->assertOk();
    }

    public function test_absensi_siswa_dan_absensi_guru(): void
    {
        Storage::fake('public');
        $guruTanpaId = $this->buatUser('guru-mapel', null);
        $this->actingAs($guruTanpaId)->get('/absensi-guru')->assertOk();
        $this->actingAs($guruTanpaId)->post('/absensi-guru', ['aksi' => 'masuk'])->assertRedirect()->assertSessionHas('error');

        $guruId = (string) Str::uuid();
        DB::table('guru')->insert(['id' => $guruId, 'nama_lengkap' => 'Guru Absen', 'created_at' => now(), 'updated_at' => now()]);
        $guru = $this->buatUser('guru-mapel', $guruId);

        // Pulang sebelum masuk -> error
        $this->actingAs($guru)->post('/absensi-guru', ['aksi' => 'pulang'])->assertRedirect()->assertSessionHas('error');

        // Masuk dengan foto + update izin + pulang dengan foto
        $foto = UploadedFile::fake()->image('selfie.jpg');
        $this->actingAs($guru)->post('/absensi-guru', [
            'aksi' => 'masuk',
            'status' => 'hadir',
            'keterangan' => 'Tepat waktu',
            'foto' => $foto,
        ])->assertRedirect()->assertSessionHas('sukses');

        $this->actingAs($guru)->post('/absensi-guru', [
            'aksi' => 'izin',
            'status' => 'izin',
            'keterangan' => 'Rapat',
        ])->assertRedirect()->assertSessionHas('sukses');

        $this->actingAs($guru)->post('/absensi-guru', [
            'aksi' => 'pulang',
        ])->assertRedirect()->assertSessionHas('sukses');

        $this->actingAs($guru)->get('/absensi-guru')->assertOk();

        // Absensi siswa
        DB::table('tahun_ajaran')->update(['is_active' => false]);
        $taId = (string) Str::uuid();
        DB::table('tahun_ajaran')->insert(['id' => $taId, 'label' => '2026/2027 Abs', 'is_active' => true]);
        $kelasId = (string) Str::uuid();
        DB::table('kelas')->insert(['id' => $kelasId, 'nama_kelas' => 'X RPL 1', 'tingkat' => 'X']);
        $rombelId = (string) Str::uuid();
        DB::table('kelas_tahun_ajaran')->insert(['id' => $rombelId, 'kelas_id' => $kelasId, 'tahun_ajaran_id' => $taId]);
        $mapelId = (string) Str::uuid();
        DB::table('mata_pelajaran')->insert(['id' => $mapelId, 'kode' => 'INF', 'nama_mapel' => 'Informatika', 'kkm' => 75]);
        $pengampuId = (string) Str::uuid();
        DB::table('pengampu')->insert(['id' => $pengampuId, 'mapel_id' => $mapelId, 'kelas_tahun_ajaran_id' => $rombelId, 'guru_id' => $guruId]);
        $jadwalId = (string) Str::uuid();
        DB::table('jadwal_mengajar')->insert([
            'id' => $jadwalId,
            'pengampu_id' => $pengampuId,
            'hari' => 'Senin',
            'waktu_mulai' => '07:30',
            'waktu_berakhir' => '09:00',
        ]);
        $siswaId = (string) Str::uuid();
        DB::table('siswa')->insert(['id' => $siswaId, 'nisn' => '888001', 'nama_lengkap' => 'Siswa Absen', 'created_at' => now(), 'updated_at' => now()]);
        DB::table('siswa_kelas_tahun_ajaran')->insert(['id' => (string) Str::uuid(), 'siswa_id' => $siswaId, 'kelas_tahun_ajaran_id' => $rombelId, 'status' => 'aktif']);

        $this->actingAs($guru)->get('/absensi-siswa')->assertOk();
        $payload = [
            'jadwal_id' => $jadwalId,
            'tanggal' => '2026-12-14',
            'items' => [
                ['siswa_id' => $siswaId, 'status' => 'hadir', 'keterangan' => 'Hadir'],
            ],
        ];
        $this->actingAs($guru)->post('/absensi-siswa', $payload)->assertRedirect()->assertSessionHas('sukses');
        $this->actingAs($guru)->post('/absensi-siswa', $payload)->assertRedirect()->assertSessionHas('sukses');
        $this->actingAs($guru)->get("/absensi-siswa?jadwal_id={$jadwalId}&tanggal=2026-12-14")->assertOk();
    }

    public function test_perangkat_pembelajaran_upload_versi_dan_hapus(): void
    {
        Storage::fake('public');
        $guruTanpaId = $this->buatUser('guru-mapel', null);
        $this->actingAs($guruTanpaId)->get('/perangkat-pembelajaran')->assertOk();
        $this->actingAs($guruTanpaId)->post('/perangkat-pembelajaran', [])->assertRedirect()->assertSessionHas('error');

        $guruId = (string) Str::uuid();
        DB::table('guru')->insert(['id' => $guruId, 'nama_lengkap' => 'Guru Perangkat', 'created_at' => now(), 'updated_at' => now()]);
        $guru = $this->buatUser('guru-mapel', $guruId);
        $mapelId = (string) Str::uuid();
        DB::table('mata_pelajaran')->insert(['id' => $mapelId, 'kode' => 'BING', 'nama_mapel' => 'Bahasa Inggris', 'kkm' => 75]);

        $file = UploadedFile::fake()->create('modul-ajar.pdf', 100, 'application/pdf');
        $this->actingAs($guru)->post('/perangkat-pembelajaran', [
            'nama_dokumen' => 'Modul Ajar Bab 1',
            'jenis_dokumen' => 'Modul Ajar',
            'mapel_id' => $mapelId,
            'file' => $file,
        ])->assertRedirect()->assertSessionHas('sukses');

        $v1Id = (string) DB::table('perangkat_pembelajaran')->where('nama_dokumen', 'Modul Ajar Bab 1')->value('id');

        $this->actingAs($guru)->post('/perangkat-pembelajaran', [
            'nama_dokumen' => 'Modul Ajar Bab 1',
            'jenis_dokumen' => 'Modul Ajar',
            'mapel_id' => $mapelId,
            'parent_id' => $v1Id,
            'file' => UploadedFile::fake()->create('modul-ajar-v2.pdf', 100, 'application/pdf'),
        ])->assertRedirect()->assertSessionHas('sukses');

        $this->assertDatabaseHas('perangkat_pembelajaran', ['parent_id' => $v1Id, 'versi' => 2]);

        $this->actingAs($guru)->get('/perangkat-pembelajaran')->assertOk();
        $this->actingAs($guru)->delete("/perangkat-pembelajaran/{$v1Id}")->assertRedirect()->assertSessionHas('sukses');
    }
}
