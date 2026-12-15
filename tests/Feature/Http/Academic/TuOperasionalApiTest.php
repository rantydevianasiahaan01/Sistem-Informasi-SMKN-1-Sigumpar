<?php

namespace Tests\Feature\Http\Academic;

use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

/**
 * API operasional Tata Usaha `/academic/api/*`: jadwal mengajar, piket, upacara,
 * pengumuman, dan arsip surat (read-only, revisi lewat `menggantikan_id`).
 */
final class TuOperasionalApiTest extends TestCase
{
    use DatabaseTransactions;

    private User $tu;

    private string $ta;

    protected function setUp(): void
    {
        parent::setUp();
        $this->tu = $this->buatUser('tata-usaha');
        DB::table('tahun_ajaran')->update(['is_active' => false]);
        $this->ta = $this->buatTahun('2090/2091', true);
    }

    private function buatUser(string $peran): User
    {
        $user = (new User)->forceFill([
            'id' => (string) Str::uuid(),
            'username' => 'uji.ops.'.Str::lower(Str::random(8)),
            'nama_lengkap' => 'Uji Operasional',
            'password_hash' => Hash::make('Rahasia#123'),
            'role_id' => Role::firstOrCreate(['nama' => $peran], ['label' => Str::headline($peran)])->id,
            'is_aktif' => true,
            'harus_ganti_password' => false,
        ]);
        $user->save();

        return $user;
    }

    private function buatTahun(string $label, bool $aktif = false): string
    {
        $id = (string) Str::uuid();
        DB::table('tahun_ajaran')->insert(['id' => $id, 'label' => $label, 'is_active' => $aktif]);

        return $id;
    }

    private function buatGuru(string $nama): string
    {
        $id = (string) Str::uuid();
        DB::table('guru')->insert(['id' => $id, 'nama_lengkap' => $nama, 'created_at' => now(), 'updated_at' => now()]);

        return $id;
    }

    /** Pengampu (mapel + kelas + guru) di tahun ajaran aktif. */
    private function buatPengampu(string $mapel, string $kelas, string $guru, ?string $ta = null): string
    {
        $kelasId = DB::table('kelas')->where('nama_kelas', $kelas)->value('id');
        if (! is_string($kelasId)) {
            $kelasId = (string) Str::uuid();
            DB::table('kelas')->insert(['id' => $kelasId, 'nama_kelas' => $kelas, 'tingkat' => 'X']);
        }
        $rombel = DB::table('kelas_tahun_ajaran')->where('kelas_id', $kelasId)->where('tahun_ajaran_id', $ta ?? $this->ta)->value('id');
        if (! is_string($rombel)) {
            $rombel = (string) Str::uuid();
            DB::table('kelas_tahun_ajaran')->insert(['id' => $rombel, 'kelas_id' => $kelasId, 'tahun_ajaran_id' => $ta ?? $this->ta]);
        }
        $mapelId = (string) Str::uuid();
        DB::table('mata_pelajaran')->insert(['id' => $mapelId, 'nama_mapel' => $mapel]);
        $id = (string) Str::uuid();
        DB::table('pengampu')->insert(['id' => $id, 'mapel_id' => $mapelId, 'kelas_tahun_ajaran_id' => $rombel, 'guru_id' => $guru]);

        return $id;
    }

    public function test_halaman_dan_hak_akses(): void
    {
        foreach (['jadwal' => 'Jadwal', 'piket' => 'Piket', 'upacara' => 'Upacara', 'pengumuman' => 'Pengumuman', 'arsip-surat' => 'ArsipSurat'] as $url => $komponen) {
            $this->actingAs($this->tu)->get("/academic/{$url}")->assertOk()
                ->assertInertia(fn (AssertableInertia $p) => $p->component("Academic/{$komponen}/Index"));
        }
        $guru = $this->buatUser('guru-mapel');
        $this->actingAs($guru)->get('/academic/jadwal')->assertForbidden();
        $this->actingAs($guru)->getJson('/academic/api/pengumuman')->assertForbidden();

        // Tanpa `peran`: semua guru (petugas piket/upacara), termasuk yang belum punya akun.
        $tanpaAkun = $this->buatGuru('Guru Tanpa Akun Opsi');
        $this->assertContains($tanpaAkun, $this->actingAs($this->tu)->getJson('/academic/api/guru/opsi')->assertOk()->json('data.*.id'));
    }

    public function test_jadwal_mengajar_dan_bentrok(): void
    {
        $api = $this->actingAs($this->tu);
        $budi = $this->buatGuru('Budi Jadwal');
        $sari = $this->buatGuru('Sari Jadwal');
        $mtk = $this->buatPengampu('Matematika Uji', 'X Jadwal A', $budi);
        $fis = $this->buatPengampu('Fisika Uji', 'X Jadwal B', $budi);
        $bio = $this->buatPengampu('Biologi Uji', 'X Jadwal A', $sari);
        $kim = $this->buatPengampu('Kimia Uji', 'X Jadwal C', $sari);
        $lama = $this->buatPengampu('Sejarah Uji', 'X Jadwal A', $budi, $this->buatTahun('2080/2081'));

        $api->getJson('/academic/api/jadwal/pengampu?guru_id=bukan')->assertNotFound()->assertJsonPath('message', 'Guru tidak ditemukan');
        $opsi = $api->getJson("/academic/api/jadwal/pengampu?guru_id={$budi}")->assertOk()->json('data.*.id');
        $this->assertEqualsCanonicalizing([$fis, $mtk], $opsi, 'hanya pengampu tahun aktif');

        $dasar = ['pengampu_id' => $mtk, 'hari' => 'Senin', 'jam_ke' => '1', 'ruang' => 'R. 101', 'waktu_mulai' => '07:00', 'waktu_berakhir' => '07:45'];
        foreach ([
            [['pengampu_id' => ''], 'Pilih guru serta mata pelajaran & kelas terlebih dahulu'],
            [['hari' => 'Minggu'], 'Hari harus Senin sampai Sabtu'],
            [['jam_ke' => 'x'], 'Jam ke- harus angka 1 sampai 15'],
            [['waktu_mulai' => ''], 'Waktu mulai dan selesai wajib diisi'],
            [['waktu_mulai' => '7:00'], 'Waktu harus berformat JJ:MM'],
            [['waktu_berakhir' => '06:59'], 'Waktu selesai harus lebih besar dari waktu mulai'],
            [['ruang' => str_repeat('R', 51)], 'Ruang maksimal 50 karakter'],
            [['pengampu_id' => (string) Str::uuid()], 'Mata pelajaran & kelas tidak ditemukan'],
        ] as [$ubah, $pesan]) {
            $api->postJson('/academic/api/jadwal', [...$dasar, ...$ubah])->assertStatus(400)->assertJsonPath('message', $pesan);
        }

        $id = $api->postJson('/academic/api/jadwal', $dasar)->assertCreated()->json('data.id');
        // Jadwal di tahun ajaran lain tidak dihitung bentrok.
        $api->postJson('/academic/api/jadwal', [...$dasar, 'pengampu_id' => $lama])->assertCreated();

        $api->postJson('/academic/api/jadwal', [...$dasar, 'pengampu_id' => $fis, 'jam_ke' => null, 'ruang' => null, 'waktu_mulai' => '07:30', 'waktu_berakhir' => '08:15'])
            ->assertStatus(409)->assertJsonPath('message', 'Guru Budi Jadwal sudah terpakai pada Senin 07:00–07:45 untuk Matematika Uji.');
        $api->postJson('/academic/api/jadwal', [...$dasar, 'pengampu_id' => $bio, 'ruang' => 'Lab', 'jam_ke' => null])
            ->assertStatus(409)->assertJsonPath('message', 'Kelas X Jadwal A sudah terpakai pada Senin 07:00–07:45 untuk Matematika Uji.');
        $api->postJson('/academic/api/jadwal', [...$dasar, 'pengampu_id' => $kim, 'ruang' => 'r. 101', 'jam_ke' => null])
            ->assertStatus(409)->assertJsonPath('message', 'Ruang R. 101 sudah terpakai pada Senin 07:00–07:45 untuk Matematika Uji.');
        // Jam ke- sama walau jam dinding berbeda tetap bentrok untuk guru yang sama.
        $api->postJson('/academic/api/jadwal', [...$dasar, 'pengampu_id' => $fis, 'ruang' => null, 'jam_ke' => 1, 'waktu_mulai' => '09:00', 'waktu_berakhir' => '09:45'])
            ->assertStatus(409)->assertJsonPath('message', 'Guru Budi Jadwal sudah terpakai pada Senin 07:00–07:45 untuk Matematika Uji.');
        $api->postJson('/academic/api/jadwal', [...$dasar, 'pengampu_id' => $kim, 'ruang' => 'Lab', 'jam_ke' => 2, 'waktu_mulai' => '07:45', 'waktu_berakhir' => '08:30'])
            ->assertCreated();

        $api->getJson('/academic/api/jadwal')->assertOk()
            ->assertJsonFragment(['id' => $id, 'mata_pelajaran' => 'Matematika Uji', 'nama_kelas' => 'X Jadwal A', 'nama_guru' => 'Budi Jadwal', 'waktu_mulai' => '07:00'])
            ->assertJsonMissing(['mata_pelajaran' => 'Sejarah Uji']);

        $api->putJson('/academic/api/jadwal/'.Str::uuid(), $dasar)->assertNotFound()->assertJsonPath('message', 'Jadwal tidak ditemukan');
        $api->putJson("/academic/api/jadwal/{$id}", [...$dasar, 'hari' => 'Selasa', 'jam_ke' => ''])->assertOk();
        $this->assertSame('Selasa', DB::table('jadwal_mengajar')->where('id', $id)->value('hari'));
        $this->assertNull(DB::table('jadwal_mengajar')->where('id', $id)->value('jam_ke'));

        $api->deleteJson("/academic/api/jadwal/{$id}")->assertOk();
        $this->assertFalse(DB::table('jadwal_mengajar')->where('id', $id)->exists());
    }

    public function test_jadwal_piket_dan_upacara(): void
    {
        $api = $this->actingAs($this->tu);
        $guru = $this->buatGuru('Petugas Uji');

        foreach ([
            [[], 'Tanggal piket wajib diisi'],
            [['tanggal' => '2026-02-30'], 'Tanggal piket harus berformat YYYY-MM-DD'],
            [['tanggal' => '2026-08-03'], 'Pilih petugas piket'],
            [['tanggal' => '2026-08-03', 'guru_id' => 'x'], 'Petugas tidak ditemukan'],
        ] as [$isian, $pesan]) {
            $api->postJson('/academic/api/piket', $isian)->assertStatus(400)->assertJsonPath('message', $pesan);
        }
        $piket = $api->postJson('/academic/api/piket', ['tanggal' => '2026-08-03', 'guru_id' => $guru, 'keterangan' => 'Pagi'])->assertCreated()->json('data.id');
        $this->assertSame($this->ta, DB::table('jadwal_piket')->where('id', $piket)->value('tahun_ajaran_id'));
        $api->getJson('/academic/api/piket')->assertOk()->assertJsonFragment(['id' => $piket, 'nama_guru' => 'Petugas Uji', 'keterangan' => 'Pagi']);
        $lain = $this->buatTahun('2088/2089');
        $this->assertSame([], $api->getJson("/academic/api/piket?tahun_ajaran_id={$lain}")->assertOk()->json('data'));

        $api->putJson('/academic/api/piket/'.Str::uuid(), [])->assertNotFound()->assertJsonPath('message', 'Jadwal piket tidak ditemukan');
        $api->putJson("/academic/api/piket/{$piket}", ['tanggal' => '2026-08-04', 'guru_id' => $guru, 'keterangan' => ''])->assertOk();
        $this->assertNull(DB::table('jadwal_piket')->where('id', $piket)->value('keterangan'));
        $api->deleteJson("/academic/api/piket/{$piket}")->assertOk();
        $this->assertFalse(DB::table('jadwal_piket')->where('id', $piket)->exists());

        DB::table('tahun_ajaran')->update(['is_active' => false]);
        $api->postJson('/academic/api/piket', ['tanggal' => '2026-08-03', 'guru_id' => $guru])->assertStatus(400)
            ->assertJsonPath('message', 'Belum ada tahun ajaran aktif. Aktifkan tahun ajaran dahulu.');

        $api->postJson('/academic/api/upacara', ['tanggal' => '2026-08-17'])->assertStatus(400)->assertJsonPath('message', 'Pilih petugas upacara');
        $api->postJson('/academic/api/upacara', ['tanggal' => '2026-08-17', 'guru_id' => $guru])->assertStatus(400)->assertJsonPath('message', 'Tugas wajib diisi');
        $upacara = $api->postJson('/academic/api/upacara', ['tanggal' => '2026-08-17', 'guru_id' => $guru, 'tugas' => 'Pembina'])->assertCreated()->json('data.id');
        $this->assertSame($this->tu->id, DB::table('jadwal_upacara')->where('id', $upacara)->value('dibuat_oleh'));
        $api->getJson('/academic/api/upacara')->assertOk()->assertJsonFragment(['id' => $upacara, 'guru_id' => $guru, 'nama_guru' => 'Petugas Uji', 'tugas' => 'Pembina']);
        $api->putJson('/academic/api/upacara/'.Str::uuid(), [])->assertNotFound()->assertJsonPath('message', 'Jadwal upacara tidak ditemukan');
        $api->putJson("/academic/api/upacara/{$upacara}", ['tanggal' => '2026-08-17', 'guru_id' => $guru, 'tugas' => 'MC', 'keterangan' => 'HUT RI'])->assertOk();
        $this->assertSame('MC', DB::table('jadwal_upacara')->where('id', $upacara)->value('tugas'));
        $api->deleteJson("/academic/api/upacara/{$upacara}")->assertOk();
        $this->assertFalse(DB::table('jadwal_upacara')->where('id', $upacara)->exists());
    }

    public function test_pengumuman_dan_halaman_detail(): void
    {
        $api = $this->actingAs($this->tu);
        $api->postJson('/academic/api/pengumuman', ['judul' => ''])->assertStatus(400)->assertJsonPath('message', 'Judul pengumuman wajib diisi');
        $api->postJson('/academic/api/pengumuman', ['judul' => 'Libur'])->assertStatus(400)->assertJsonPath('message', 'Isi pengumuman wajib diisi');
        $api->postJson('/academic/api/pengumuman', ['judul' => 'Libur', 'isi' => 'x', 'tanggal_berakhir' => '31-12-2026'])->assertStatus(400)
            ->assertJsonPath('message', 'Tanggal berakhir harus berformat YYYY-MM-DD');

        $id = $api->postJson('/academic/api/pengumuman', ['judul' => 'Libur Semester Uji', 'isi' => 'Sekolah libur.', 'tanggal_berakhir' => '2026-12-31'])
            ->assertCreated()->json('data.id');
        $tanpa = $api->postJson('/academic/api/pengumuman', ['judul' => 'Rapat Uji', 'isi' => 'Rapat guru.'])->assertCreated()->json('data.id');
        $api->getJson('/academic/api/pengumuman')->assertOk()
            ->assertJsonFragment(['id' => $id, 'tanggal_berakhir' => '2026-12-31', 'pembuat_nama' => 'Uji Operasional'])
            ->assertJsonFragment(['id' => $tanpa, 'tanggal_berakhir' => null]);

        $this->actingAs($this->buatUser('guru-mapel'))->get("/pengumuman/{$id}")->assertOk()
            ->assertInertia(fn (AssertableInertia $p) => $p->component('Academic/Pengumuman/Show')->where('pengumuman.judul', 'Libur Semester Uji'));
        $this->get('/pengumuman/'.Str::uuid())->assertNotFound();

        $api = $this->actingAs($this->tu);
        $api->putJson('/academic/api/pengumuman/'.Str::uuid(), [])->assertNotFound()->assertJsonPath('message', 'Pengumuman tidak ditemukan');
        $api->putJson("/academic/api/pengumuman/{$id}", ['judul' => 'Libur Diubah', 'isi' => 'Diubah.'])->assertOk();
        $this->assertSame('Libur Diubah', DB::table('pengumuman')->where('id', $id)->value('judul'));
        $this->assertNull(DB::table('pengumuman')->where('id', $id)->value('tanggal_berakhir'));
        $api->deleteJson("/academic/api/pengumuman/{$id}")->assertOk();
        $this->assertFalse(DB::table('pengumuman')->where('id', $id)->exists());
    }

    public function test_arsip_surat_read_only_dengan_revisi(): void
    {
        Storage::fake('local');
        $api = $this->actingAs($this->tu);
        $pdf = fn () => UploadedFile::fake()->createWithContent('edaran.pdf', "%PDF-1.4\n%uji\n");
        $dasar = ['nomor_surat' => '001/UJI/2026', 'judul' => 'Edaran Ujian', 'kategori' => 'Edaran', 'tanggal_surat' => '2026-12-14'];

        foreach ([
            [['nomor_surat' => ''], 'Nomor surat wajib diisi'],
            [['judul' => ''], 'Judul surat wajib diisi'],
            [['kategori' => str_repeat('k', 101)], 'Kategori maksimal 100 karakter'],
            [['tanggal_surat' => ''], 'Tanggal surat wajib diisi'],
            [['menggantikan_id' => (string) Str::uuid()], 'Arsip yang digantikan tidak ditemukan'],
        ] as [$ubah, $pesan]) {
            $api->post('/academic/api/arsip-surat', [...$dasar, ...$ubah, 'file' => $pdf()], ['Accept' => 'application/json'])
                ->assertStatus(400)->assertJsonPath('message', $pesan);
        }
        $api->post('/academic/api/arsip-surat', $dasar, ['Accept' => 'application/json'])->assertStatus(400)->assertJsonPath('message', 'Harap unggah file surat terlebih dahulu');
        $api->post('/academic/api/arsip-surat', [...$dasar, 'file' => UploadedFile::fake()->createWithContent('a.pdf', 'bukan pdf')], ['Accept' => 'application/json'])
            ->assertStatus(400)->assertJsonPath('message', 'File surat harus PDF, JPG, atau PNG dan maksimal 10 MB');

        $id = $api->post('/academic/api/arsip-surat', [...$dasar, 'file' => $pdf()], ['Accept' => 'application/json'])->assertCreated()->json('data.id');
        $path = (string) DB::table('arsip_surat')->where('id', $id)->value('file_url');
        Storage::disk('local')->assertExists($path);
        $this->assertStringStartsWith('arsip-surat/', $path);
        $api->post('/academic/api/arsip-surat', [...$dasar, 'file' => $pdf()], ['Accept' => 'application/json'])->assertStatus(409)->assertJsonPath('message', 'Nomor surat sudah dipakai');

        $revisi = $api->post('/academic/api/arsip-surat', [...$dasar, 'nomor_surat' => '001a/UJI/2026', 'menggantikan_id' => $id, 'file' => $pdf()], ['Accept' => 'application/json'])
            ->assertCreated()->json('data.id');
        $bk = (string) Str::uuid();
        DB::table('arsip_surat')->insert([
            'id' => $bk, 'nomor_surat' => 'BK/UJI/1', 'judul' => 'Panggilan', 'kategori' => 'BK - Panggilan Orang Tua', 'tanggal_surat' => '2026-12-01',
            'file_url' => "bk-surat/pemanggilan/x/{$bk}.json", 'created_at' => now(),
        ]);

        $daftar = collect($api->getJson('/academic/api/arsip-surat')->assertOk()->json('data'))->keyBy('id');
        $this->assertTrue($daftar[$id]['sudah_diganti']);
        $this->assertFalse($daftar[$revisi]['sudah_diganti']);
        $this->assertSame('001/UJI/2026', $daftar[$revisi]['menggantikan_nomor']);
        $this->assertTrue($daftar[$bk]['dari_bk']);
        $this->assertFalse($daftar[$id]['dari_bk']);
        $this->assertArrayNotHasKey('file_url', $daftar[$id]);

        $api->get("/academic/api/arsip-surat/{$id}/berkas")->assertOk()->assertHeader('Content-Type', 'application/pdf');
        $this->assertStringContainsString('attachment', (string) $api->get("/academic/api/arsip-surat/{$id}/berkas?unduh=1")->headers->get('Content-Disposition'));
        $api->getJson("/academic/api/arsip-surat/{$bk}/berkas")->assertStatus(400)->assertJsonPath('message', 'Surat ini dibuat dari menu BK; buka dan cetak dari menu BK');
        $api->getJson('/academic/api/arsip-surat/'.Str::uuid().'/berkas')->assertNotFound()->assertJsonPath('message', 'Arsip surat tidak ditemukan');

        // Read-only: tidak ada rute ubah/hapus.
        $api->putJson("/academic/api/arsip-surat/{$id}", [])->assertNotFound();
        $api->deleteJson("/academic/api/arsip-surat/{$id}")->assertNotFound();
    }

    public function test_arsip_gagal_disimpan_tidak_meninggalkan_berkas(): void
    {
        Storage::fake('local');
        DB::statement('ALTER TABLE arsip_surat RENAME COLUMN file_mime TO file_mime_uji');
        $this->actingAs($this->tu)->post('/academic/api/arsip-surat', [
            'nomor_surat' => '009/UJI/2026', 'judul' => 'Gagal', 'tanggal_surat' => '2026-12-14',
            'file' => UploadedFile::fake()->createWithContent('a.pdf', "%PDF-1.4\n"),
        ], ['Accept' => 'application/json'])->assertStatus(500);
        $this->assertSame([], Storage::disk('local')->allFiles('arsip-surat'));
    }
}
