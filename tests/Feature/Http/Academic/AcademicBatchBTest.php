<?php

namespace Tests\Feature\Http\Academic;

use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

final class AcademicBatchBTest extends TestCase
{
    use DatabaseTransactions;

    private function buatUser(string $roleNama): User
    {
        $role = Role::firstOrCreate(['nama' => $roleNama], ['label' => ucfirst($roleNama)]);

        $user = new User;
        $user->forceFill([
            'id' => (string) Str::uuid(),
            'username' => 'test.'.$roleNama.'.'.Str::random(6),
            'nama_lengkap' => 'Penguji '.$roleNama,
            'password_hash' => bcrypt('Sigumpar#2026'),
            'role_id' => $role->id,
            'is_aktif' => true,
            'harus_ganti_password' => false,
        ]);
        $user->save();

        return $user;
    }

    public function test_role_selain_tu_ditolak_mengakses_batch_b(): void
    {
        $guru = $this->buatUser('guru-mapel');

        $this->actingAs($guru)->get('/academic/pengumuman')->assertForbidden();
        $this->actingAs($guru)->get('/academic/arsip-surat')->assertForbidden();
        $this->actingAs($guru)->get('/academic/jadwal')->assertForbidden();
        $this->actingAs($guru)->get('/academic/piket')->assertForbidden();
        $this->actingAs($guru)->get('/academic/upacara')->assertForbidden();
    }

    public function test_crud_pengumuman_dan_halaman_detail(): void
    {
        $tu = $this->buatUser('tata-usaha');
        $guru = $this->buatUser('guru-mapel');

        $this->actingAs($tu)->get('/academic/pengumuman')->assertOk();

        $this->actingAs($tu)->post('/academic/pengumuman', [
            'judul' => 'Libur Semester',
            'isi' => 'Sekolah libur mulai Senin.',
            'tanggal_berakhir' => '2026-12-31',
        ])->assertRedirect()->assertSessionHas('sukses');

        $id = (string) DB::table('pengumuman')->where('judul', 'Libur Semester')->value('id');

        $this->actingAs($guru)->get("/pengumuman/{$id}")->assertOk();
        $this->actingAs($guru)->get('/pengumuman/'.Str::uuid())->assertNotFound();

        $this->actingAs($tu)->put("/academic/pengumuman/{$id}", [
            'judul' => 'Libur Semester Diubah',
            'isi' => 'Diubah.',
            'tanggal_berakhir' => '2027-01-05',
        ])->assertRedirect()->assertSessionHas('sukses');

        $this->assertDatabaseHas('pengumuman', ['id' => $id, 'judul' => 'Libur Semester Diubah']);

        $this->actingAs($tu)->delete("/academic/pengumuman/{$id}")
            ->assertRedirect()
            ->assertSessionHas('sukses');
    }

    public function test_arsip_surat_upload_dan_bersifat_read_only(): void
    {
        Storage::fake('public');
        $tu = $this->buatUser('tata-usaha');

        $this->actingAs($tu)->get('/academic/arsip-surat')->assertOk();

        $file = UploadedFile::fake()->create('surat-edaran.pdf', 120, 'application/pdf');
        $this->actingAs($tu)->post('/academic/arsip-surat', [
            'nomor_surat' => '001/SMK/XII/2026',
            'judul' => 'Surat Edaran Ujian',
            'kategori' => 'Edaran',
            'tanggal_surat' => '2026-12-14',
            'file' => $file,
        ])->assertRedirect()->assertSessionHas('sukses');

        $arsipId = (string) DB::table('arsip_surat')->where('nomor_surat', '001/SMK/XII/2026')->value('id');
        $this->assertNotEmpty($arsipId);

        $this->actingAs($tu)->put("/academic/arsip-surat/{$arsipId}", [])->assertNotFound();
        $this->actingAs($tu)->delete("/academic/arsip-surat/{$arsipId}")->assertNotFound();
    }

    public function test_crud_pengampu_dan_jadwal_mengajar(): void
    {
        $tu = $this->buatUser('tata-usaha');
        $taId = (string) Str::uuid();
        DB::table('tahun_ajaran')->update(['is_active' => false]);
        DB::table('tahun_ajaran')->insert([
            'id' => $taId,
            'label' => '2026/2027 Jadwal',
            'is_active' => true,
        ]);

        $kelasId = (string) Str::uuid();
        DB::table('kelas')->insert(['id' => $kelasId, 'nama_kelas' => 'XI RPL 1', 'tingkat' => 'XI']);
        $rombelId = (string) Str::uuid();
        DB::table('kelas_tahun_ajaran')->insert(['id' => $rombelId, 'kelas_id' => $kelasId, 'tahun_ajaran_id' => $taId]);
        $mapelId = (string) Str::uuid();
        DB::table('mata_pelajaran')->insert(['id' => $mapelId, 'kode' => 'PBO', 'nama_mapel' => 'Pemrograman Berorientasi Objek', 'kkm' => 75]);
        $guruId = (string) Str::uuid();
        DB::table('guru')->insert(['id' => $guruId, 'nama_lengkap' => 'Guru Jadwal', 'created_at' => now(), 'updated_at' => now()]);

        $this->actingAs($tu)->get('/academic/jadwal')->assertOk();

        $this->actingAs($tu)->post('/academic/jadwal/pengampu', [
            'mapel_id' => $mapelId,
            'kelas_tahun_ajaran_id' => $rombelId,
            'guru_id' => $guruId,
        ])->assertRedirect()->assertSessionHas('sukses');

        $this->actingAs($tu)->post('/academic/jadwal/pengampu', [
            'mapel_id' => $mapelId,
            'kelas_tahun_ajaran_id' => $rombelId,
            'guru_id' => $guruId,
        ])->assertRedirect()->assertSessionHas('error');

        $pengampuId = (string) DB::table('pengampu')
            ->where('mapel_id', $mapelId)
            ->where('kelas_tahun_ajaran_id', $rombelId)
            ->value('id');

        $this->actingAs($tu)->post('/academic/jadwal', [
            'pengampu_id' => $pengampuId,
            'hari' => 'Senin',
            'jam_ke' => 1,
            'ruang' => 'Lab 1',
            'waktu_mulai' => '07:30',
            'waktu_berakhir' => '09:00',
        ])->assertRedirect()->assertSessionHas('sukses');

        $jadwalId = (string) DB::table('jadwal_mengajar')->where('pengampu_id', $pengampuId)->value('id');

        $this->actingAs($tu)->delete("/academic/jadwal/pengampu/{$pengampuId}")
            ->assertRedirect()
            ->assertSessionHas('error');

        $this->actingAs($tu)->put("/academic/jadwal/{$jadwalId}", [
            'pengampu_id' => $pengampuId,
            'hari' => 'Selasa',
            'jam_ke' => 2,
            'ruang' => 'Lab 2',
            'waktu_mulai' => '09:00',
            'waktu_berakhir' => '10:30',
        ])->assertRedirect()->assertSessionHas('sukses');

        $this->actingAs($tu)->delete("/academic/jadwal/{$jadwalId}")
            ->assertRedirect()
            ->assertSessionHas('sukses');

        $this->actingAs($tu)->delete("/academic/jadwal/pengampu/{$pengampuId}")
            ->assertRedirect()
            ->assertSessionHas('sukses');
    }

    public function test_crud_jadwal_piket_dan_upacara(): void
    {
        $tu = $this->buatUser('tata-usaha');
        $guruId = (string) Str::uuid();
        DB::table('guru')->insert(['id' => $guruId, 'nama_lengkap' => 'Guru Piket', 'created_at' => now(), 'updated_at' => now()]);

        DB::table('tahun_ajaran')->update(['is_active' => false]);
        $this->actingAs($tu)->post('/academic/piket', [
            'tanggal' => '2026-12-14',
            'guru_id' => $guruId,
        ])->assertRedirect()->assertSessionHas('error');

        $taId = (string) Str::uuid();
        DB::table('tahun_ajaran')->insert([
            'id' => $taId,
            'label' => '2026/2027 Piket',
            'is_active' => true,
        ]);

        $this->actingAs($tu)->get('/academic/piket')->assertOk();
        $this->actingAs($tu)->post('/academic/piket', [
            'tanggal' => '2026-12-14',
            'guru_id' => $guruId,
            'keterangan' => 'Gerbang Utama',
        ])->assertRedirect()->assertSessionHas('sukses');

        $piketId = (string) DB::table('jadwal_piket')->where('guru_id', $guruId)->value('id');
        $this->actingAs($tu)->put("/academic/piket/{$piketId}", [
            'tanggal' => '2026-12-15',
            'guru_id' => $guruId,
            'keterangan' => 'Ruang Guru',
        ])->assertRedirect()->assertSessionHas('sukses');
        $this->actingAs($tu)->delete("/academic/piket/{$piketId}")->assertRedirect()->assertSessionHas('sukses');

        $this->actingAs($tu)->get('/academic/upacara')->assertOk();
        $this->actingAs($tu)->post('/academic/upacara', [
            'tanggal' => '2026-12-14',
            'petugas_guru_id' => $guruId,
            'tugas' => 'Pembina Upacara',
            'keterangan' => 'Lapangan Utama',
        ])->assertRedirect()->assertSessionHas('sukses');

        $upacaraId = (string) DB::table('jadwal_upacara')->where('tugas', 'Pembina Upacara')->value('id');
        $this->actingAs($tu)->put("/academic/upacara/{$upacaraId}", [
            'tanggal' => '2026-12-21',
            'petugas_guru_id' => $guruId,
            'tugas' => 'Pemimpin Upacara',
            'keterangan' => 'Diubah',
        ])->assertRedirect()->assertSessionHas('sukses');
        $this->actingAs($tu)->delete("/academic/upacara/{$upacaraId}")->assertRedirect()->assertSessionHas('sukses');
    }
}
