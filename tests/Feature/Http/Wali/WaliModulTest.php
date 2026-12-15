<?php

namespace Tests\Feature\Http\Wali;

use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

final class WaliModulTest extends TestCase
{
    use DatabaseTransactions;

    private function buatUser(string $roleNama, ?string $guruId = null): User
    {
        $role = Role::firstOrCreate(['nama' => $roleNama], ['label' => ucfirst($roleNama)]);

        $user = new User;
        $user->forceFill([
            'id' => (string) Str::uuid(),
            'username' => 'wali.test.'.Str::random(6),
            'nama_lengkap' => 'Wali Penguji',
            'password_hash' => bcrypt('Sigumpar#2026'),
            'role_id' => $role->id,
            'guru_id' => $guruId,
            'is_aktif' => true,
            'harus_ganti_password' => false,
        ]);
        $user->save();

        return $user;
    }

    public function test_role_selain_wali_kelas_ditolak(): void
    {
        $tu = $this->buatUser('tata-usaha');

        $this->actingAs($tu)->get('/wali/absensi-siswa')->assertForbidden();
        $this->actingAs($tu)->get('/wali/rekap-nilai')->assertForbidden();
        $this->actingAs($tu)->get('/wali/parenting')->assertForbidden();
        $this->actingAs($tu)->get('/wali/kebersihan-kelas')->assertForbidden();
        $this->actingAs($tu)->get('/wali/refleksi')->assertForbidden();
    }

    public function test_wali_tanpa_tahun_ajaran_aktif_atau_rombel(): void
    {
        DB::table('tahun_ajaran')->update(['is_active' => false]);
        $wali = $this->buatUser('wali-kelas', null);

        $this->actingAs($wali)->get('/wali/absensi-siswa')->assertOk();
        $this->actingAs($wali)->get('/wali/rekap-nilai')->assertOk();
        $this->actingAs($wali)->get('/wali/parenting')->assertOk();
        $this->actingAs($wali)->get('/wali/kebersihan-kelas')->assertOk();
        $this->actingAs($wali)->get('/wali/refleksi')->assertOk();

        $this->actingAs($wali)->post('/wali/parenting', [])->assertRedirect()->assertSessionHas('error');
        $this->actingAs($wali)->post('/wali/kebersihan-kelas', [])->assertRedirect()->assertSessionHas('error');
        $this->actingAs($wali)->post('/wali/refleksi', [])->assertRedirect()->assertSessionHas('error');

        $taId = (string) Str::uuid();
        DB::table('tahun_ajaran')->insert(['id' => $taId, 'label' => '2026/2027 Kosong', 'is_active' => true]);
        $guruId = (string) Str::uuid();
        DB::table('guru')->insert(['id' => $guruId, 'nama_lengkap' => 'Guru Tanpa Rombel', 'created_at' => now(), 'updated_at' => now()]);
        $waliTanpaRombel = $this->buatUser('wali-kelas', $guruId);
        $this->actingAs($waliTanpaRombel)->get('/wali/parenting')->assertOk();
        $this->actingAs($waliTanpaRombel)->get('/wali/absensi-siswa/template?format=xlsx')->assertOk();
        $this->actingAs($waliTanpaRombel)->post('/wali/absensi-siswa/import', [
            'file' => UploadedFile::fake()->create('presensi.json', 10),
        ])->assertRedirect()->assertSessionHas('error');
    }

    public function test_presensi_rekap_parenting_kebersihan_dan_refleksi(): void
    {
        Storage::fake('public');
        $guruId = (string) Str::uuid();
        DB::table('guru')->insert(['id' => $guruId, 'nama_lengkap' => 'Wali Kelas 1', 'created_at' => now(), 'updated_at' => now()]);
        $wali = $this->buatUser('wali-kelas', $guruId);

        DB::table('tahun_ajaran')->update(['is_active' => false]);
        $taId = (string) Str::uuid();
        DB::table('tahun_ajaran')->insert(['id' => $taId, 'label' => '2026/2027 Wali', 'is_active' => true]);

        $kelasId = (string) Str::uuid();
        DB::table('kelas')->insert(['id' => $kelasId, 'nama_kelas' => 'XI TKJ 1', 'tingkat' => 'XI']);
        $rombelId = (string) Str::uuid();
        DB::table('kelas_tahun_ajaran')->insert([
            'id' => $rombelId,
            'kelas_id' => $kelasId,
            'tahun_ajaran_id' => $taId,
            'wali_kelas_guru_id' => $guruId,
        ]);

        $siswaId = (string) Str::uuid();
        DB::table('siswa')->insert(['id' => $siswaId, 'nisn' => '777001', 'nama_lengkap' => 'Siswa Wali', 'created_at' => now(), 'updated_at' => now()]);
        DB::table('siswa_kelas_tahun_ajaran')->insert(['id' => (string) Str::uuid(), 'siswa_id' => $siswaId, 'kelas_tahun_ajaran_id' => $rombelId, 'status' => 'aktif']);

        $mapelId = (string) Str::uuid();
        DB::table('mata_pelajaran')->insert(['id' => $mapelId, 'kode' => 'ASJ', 'nama_mapel' => 'Administrasi Sistem', 'kkm' => 75]);
        $pengampuId = (string) Str::uuid();
        DB::table('pengampu')->insert(['id' => $pengampuId, 'mapel_id' => $mapelId, 'kelas_tahun_ajaran_id' => $rombelId, 'guru_id' => $guruId]);
        foreach (['A' => 95, 'B' => 85, 'C' => 75, 'D' => 65, 'E' => 50] as $p => $v) {
            DB::table('konversi_perilaku')->insert(['id' => (string) Str::uuid(), 'pengampu_id' => $pengampuId, 'predikat' => $p, 'nilai_angka' => $v]);
        }
        DB::table('nilai_siswa')->insert([
            'id' => (string) Str::uuid(),
            'siswa_id' => $siswaId,
            'pengampu_id' => $pengampuId,
            'semester' => 'ganjil',
            'tugas' => 88,
            'predikat_perilaku' => 'A',
            'updated_at' => now(),
        ]);

        // Presensi harian (insert & update)
        $this->actingAs($wali)->get('/wali/absensi-siswa')->assertOk();
        $presensiPayload = [
            'tanggal' => '2026-12-14',
            'items' => [['siswa_id' => $siswaId, 'status' => 'hadir', 'keterangan' => 'Masuk']],
        ];
        $this->actingAs($wali)->post('/wali/absensi-siswa', $presensiPayload)->assertRedirect()->assertSessionHas('sukses');
        $this->actingAs($wali)->post('/wali/absensi-siswa', $presensiPayload)->assertRedirect()->assertSessionHas('sukses');

        // Template & Impor Presensi Harian (Excel/JSON)
        $this->actingAs($wali)->get('/wali/absensi-siswa/template?tanggal=2026-12-14&format=xlsx')->assertOk();
        $this->actingAs($wali)->get('/wali/absensi-siswa/template?format=json')->assertOk();
        $this->actingAs($wali)->post('/wali/absensi-siswa/import', [
            'file' => UploadedFile::fake()->create('presensi.txt', 10),
        ])->assertRedirect()->assertSessionHas('error');
        $this->actingAs($wali)->post('/wali/absensi-siswa/import', [
            'file' => UploadedFile::fake()->createWithContent('kosong.json', '[]'),
        ])->assertRedirect()->assertSessionHas('error');
        $jsonPresensi = json_encode([
            ['tanggal' => '2026-12-15', 'nisn' => '777001', 'status' => 'izin', 'keterangan' => 'Acara'],
            ['tanggal' => '', 'nisn' => '000000', 'status' => 'hadir'],
        ]);
        $this->actingAs($wali)->post('/wali/absensi-siswa/import', [
            'file' => UploadedFile::fake()->createWithContent('presensi.json', is_string($jsonPresensi) ? $jsonPresensi : '[]'),
        ])->assertRedirect()->assertSessionHas('sukses');

        // Rekap nilai
        $this->actingAs($wali)->get('/wali/rekap-nilai?semester=invalid')->assertOk();

        // Parenting
        $this->actingAs($wali)->post('/wali/parenting', [
            'tanggal' => '2026-12-14',
            'kehadiran_ortu' => 25,
            'agenda' => 'Pertemuan Semester',
            'ringkasan' => 'Berjalan lancar',
            'foto' => UploadedFile::fake()->image('parenting.jpg'),
        ])->assertRedirect()->assertSessionHas('sukses');
        $parentingId = (string) DB::table('catatan_parenting')->where('agenda', 'Pertemuan Semester')->value('id');
        $this->actingAs($wali)->get('/wali/parenting')->assertOk();
        $this->actingAs($wali)->delete("/wali/parenting/{$parentingId}")->assertRedirect()->assertSessionHas('sukses');

        // Kebersihan
        $this->actingAs($wali)->post('/wali/kebersihan-kelas', [
            'tanggal' => '2026-12-14',
            'meja_kursi' => 'bersih',
            'lantai' => 'bersih',
            'papan_tulis' => 'cukup',
            'jendela_pintu' => 'bersih',
            'sampah' => 'bersih',
            'catatan' => 'Bagus',
            'foto' => UploadedFile::fake()->image('bersih.jpg'),
        ])->assertRedirect()->assertSessionHas('sukses');
        $kebersihanId = (string) DB::table('kebersihan_kelas')->where('kelas_tahun_ajaran_id', $rombelId)->value('id');
        $this->actingAs($wali)->get('/wali/kebersihan-kelas')->assertOk();
        $this->actingAs($wali)->delete("/wali/kebersihan-kelas/{$kebersihanId}")->assertRedirect()->assertSessionHas('sukses');

        // Refleksi
        $this->actingAs($wali)->post('/wali/refleksi', [
            'tanggal' => '2026-12-14',
            'capaian' => '95% siswa tuntas',
            'tantangan' => 'Kedisiplinan pagi',
            'rencana' => 'Koordinasi BK',
        ])->assertRedirect()->assertSessionHas('sukses');
        $refleksiId = (string) DB::table('refleksi_wali_kelas')->where('kelas_tahun_ajaran_id', $rombelId)->value('id');
        $this->actingAs($wali)->get('/wali/refleksi')->assertOk();
        $this->actingAs($wali)->delete("/wali/refleksi/{$refleksiId}")->assertRedirect()->assertSessionHas('sukses');
    }
}
