<?php

namespace Tests\Feature\Http\Academic;

use App\Application\Academic\Services\ImportMasterService;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

final class ImportMasterTest extends TestCase
{
    use DatabaseTransactions;

    private function buatUser(string $roleNama): User
    {
        $role = Role::firstOrCreate(['nama' => $roleNama], ['label' => ucfirst($roleNama)]);

        $user = new User;
        $user->forceFill([
            'id' => (string) Str::uuid(),
            'username' => 'imp.'.$roleNama.'.'.Str::random(6),
            'nama_lengkap' => 'Penguji '.$roleNama,
            'password_hash' => bcrypt('Sigumpar#2026'),
            'role_id' => $role->id,
            'is_aktif' => true,
            'harus_ganti_password' => false,
        ]);
        $user->save();

        return $user;
    }

    public function test_role_selain_tu_ditolak_mengakses_template_dan_impor(): void
    {
        $guru = $this->buatUser('guru-mapel');

        $this->actingAs($guru)->get('/academic/siswa/template')->assertForbidden();
        $this->actingAs($guru)->post('/academic/siswa/import', [])->assertForbidden();
    }

    public function test_download_template_xlsx_dan_json_untuk_semua_entitas(): void
    {
        $tu = $this->buatUser('tata-usaha');

        foreach (['siswa', 'guru', 'mapel', 'kelas', 'pengampu', 'jadwal', 'piket'] as $entitas) {
            $resXlsx = $this->actingAs($tu)->get("/academic/{$entitas}/template?format=xlsx");
            $resXlsx->assertOk();
            $this->assertStringContainsString("template-{$entitas}.xlsx", (string) $resXlsx->headers->get('Content-Disposition'));

            $resJson = $this->actingAs($tu)->get("/academic/{$entitas}/template?format=json");
            $resJson->assertOk();
            $this->assertStringContainsString("template-{$entitas}.json", (string) $resJson->headers->get('Content-Disposition'));
            $this->assertIsArray(json_decode((string) $resJson->getContent(), true));
        }
    }

    public function test_impor_json_dan_xlsx_untuk_kelas_mapel_guru_siswa(): void
    {
        $tu = $this->buatUser('tata-usaha');

        DB::table('tahun_ajaran')->update(['is_active' => false]);
        $taId = (string) Str::uuid();
        DB::table('tahun_ajaran')->insert(['id' => $taId, 'label' => '2026/2027 Impor', 'is_active' => true]);

        // 1. Validasi format tidak didukung & berkas kosong
        $txt = UploadedFile::fake()->createWithContent('bad.txt', 'hello');
        $this->actingAs($tu)->post('/academic/siswa/import', ['file' => $txt])->assertRedirect()->assertSessionHas('error');

        $emptyJson = UploadedFile::fake()->createWithContent('empty.json', '[]');
        $this->actingAs($tu)->post('/academic/siswa/import', ['file' => $emptyJson])->assertRedirect()->assertSessionHas('error');

        $badJson = UploadedFile::fake()->createWithContent('bad.json', '"not-array"');
        $this->actingAs($tu)->post('/academic/siswa/import', ['file' => $badJson])->assertRedirect()->assertSessionHas('error');

        // 2. Impor Kelas (JSON) + update kelas yang sama
        $kelasJson = UploadedFile::fake()->createWithContent('kelas.json', json_encode([
            ['nama_kelas' => 'X IMP 1', 'tingkat' => 'X', 'jurusan' => 'TKJ'],
            ['nama_kelas' => '', 'tingkat' => 'X'],
        ]) ?: '[]');
        $this->actingAs($tu)->post('/academic/kelas/import', ['file' => $kelasJson])->assertRedirect()->assertSessionHas('sukses');
        $this->actingAs($tu)->post('/academic/kelas/import', ['file' => $kelasJson])->assertRedirect()->assertSessionHas('sukses');
        $this->assertDatabaseHas('kelas', ['nama_kelas' => 'X IMP 1']);

        // 3. Impor Mapel (JSON) + update
        $mapelJson = UploadedFile::fake()->createWithContent('mapel.json', json_encode([
            ['kode' => 'IMP-1', 'nama_mapel' => 'Pemrograman Web', 'kkm' => 78],
            ['kode' => '', 'nama_mapel' => ''],
        ]) ?: '[]');
        $this->actingAs($tu)->post('/academic/mapel/import', ['file' => $mapelJson])->assertRedirect()->assertSessionHas('sukses');
        $this->actingAs($tu)->post('/academic/mapel/import', ['file' => $mapelJson])->assertRedirect()->assertSessionHas('sukses');
        $this->assertDatabaseHas('mata_pelajaran', ['kode' => 'IMP-1', 'kkm' => 78]);

        // 4. Impor Guru (JSON) + update
        $guruJson = UploadedFile::fake()->createWithContent('guru.json', json_encode([
            ['nip' => 'IMP-G-1', 'nama_lengkap' => 'Guru Impor', 'email' => 'g@smk.id'],
            ['nip' => '', 'nama_lengkap' => ''],
        ]) ?: '[]');
        $this->actingAs($tu)->post('/academic/guru/import', ['file' => $guruJson])->assertRedirect()->assertSessionHas('sukses');
        $this->actingAs($tu)->post('/academic/guru/import', ['file' => $guruJson])->assertRedirect()->assertSessionHas('sukses');
        $this->assertDatabaseHas('guru', ['nip' => 'IMP-G-1']);

        // 5. Impor Siswa (JSON) + assign ke X IMP 1 + update
        $siswaJson = UploadedFile::fake()->createWithContent('siswa.json', json_encode([
            ['nisn' => 'IMP-S-1', 'nama_lengkap' => 'Siswa Impor', 'jenis_kelamin' => 'L', 'nama_kelas' => 'X IMP 1'],
            ['nisn' => '', 'nama_lengkap' => ''],
            'bukan-array',
        ]) ?: '[]');
        $this->actingAs($tu)->post('/academic/siswa/import', ['file' => $siswaJson])->assertRedirect()->assertSessionHas('sukses');
        $this->actingAs($tu)->post('/academic/siswa/import', ['file' => $siswaJson])->assertRedirect()->assertSessionHas('sukses');
        $this->assertDatabaseHas('siswa', ['nisn' => 'IMP-S-1']);

        // 6. Impor XLSX via PhpSpreadsheet (gunakan template generator)
        $service = new ImportMasterService;
        $xlsxBinary = $service->buatTemplateXlsx('mapel');
        $xlsxFile = UploadedFile::fake()->createWithContent('mapel.xlsx', $xlsxBinary);
        $this->actingAs($tu)->post('/academic/mapel/import', ['file' => $xlsxFile])->assertRedirect()->assertSessionHas('sukses');
        $this->assertDatabaseHas('mata_pelajaran', ['kode' => 'INF-10']);

        // 7. Impor Pengampu (XLSX & JSON update) dan Jadwal Mengajar (XLSX)
        $pengampuJson = UploadedFile::fake()->createWithContent('pengampu.json', json_encode([
            ['nama_kelas' => 'X IMP 1', 'nama_mapel' => 'Pemrograman Web', 'nama_guru' => 'Guru Impor'],
            ['nama_kelas' => 'TIDAK_ADA', 'nama_mapel' => 'Pemrograman Web', 'nama_guru' => 'Guru Impor'],
        ]) ?: '[]');
        $this->actingAs($tu)->post('/academic/pengampu/import', ['file' => $pengampuJson])->assertRedirect()->assertSessionHas('sukses');
        $this->actingAs($tu)->post('/academic/pengampu/import', ['file' => $pengampuJson])->assertRedirect()->assertSessionHas('sukses');

        $jadwalXlsx = $service->buatTemplateXlsx('jadwal');
        // Buat jadwal dengan data yang ada (X IMP 1 + Pemrograman Web)
        $jadwalJson = UploadedFile::fake()->createWithContent('jadwal.json', json_encode([
            ['nama_kelas' => 'X IMP 1', 'nama_mapel' => 'Pemrograman Web', 'hari' => 'Senin', 'jam_ke' => '1', 'waktu_mulai' => '07:30', 'waktu_berakhir' => '09:00', 'ruang' => 'Lab 1'],
            ['nama_kelas' => 'TIDAK_ADA', 'nama_mapel' => 'Pemrograman Web', 'hari' => 'Minggu', 'waktu_mulai' => '', 'waktu_berakhir' => ''],
        ]) ?: '[]');
        $this->actingAs($tu)->post('/academic/jadwal/import', ['file' => $jadwalJson])->assertRedirect()->assertSessionHas('sukses');
        $this->actingAs($tu)->post('/academic/jadwal/import', ['file' => UploadedFile::fake()->createWithContent('j.xlsx', $jadwalXlsx)])->assertRedirect()->assertSessionHas('sukses');
        $this->assertDatabaseHas('jadwal_mengajar', ['hari' => 'Senin', 'ruang' => 'Lab 1']);

        // 8. Impor Jadwal Piket (JSON & XLSX)
        $piketJson = UploadedFile::fake()->createWithContent('piket.json', json_encode([
            ['tanggal' => '2026-12-15', 'nama_guru' => 'Guru Impor', 'keterangan' => 'Gerbang Utama'],
            ['tanggal' => '', 'nama_guru' => 'Guru Impor'],
        ]) ?: '[]');
        $this->actingAs($tu)->post('/academic/piket/import', ['file' => $piketJson])->assertRedirect()->assertSessionHas('sukses');
        $this->actingAs($tu)->post('/academic/piket/import', ['file' => UploadedFile::fake()->createWithContent('p.xlsx', $service->buatTemplateXlsx('piket'))])->assertRedirect()->assertSessionHas('sukses');
        $this->assertDatabaseHas('jadwal_piket', ['tanggal' => '2026-12-15', 'keterangan' => 'Gerbang Utama']);

        DB::table('tahun_ajaran')->update(['is_active' => false]);
        $this->assertSame(0, $service->impor('pengampu', [['nama_kelas' => 'X IMP 1']]));
        $this->assertSame(0, $service->impor('jadwal', [['nama_kelas' => 'X IMP 1']]));
        $this->assertSame(0, $service->impor('piket', [['tanggal' => '2026-12-15']]));

        $this->assertSame(0, $service->impor('unknown', []));
    }
}
