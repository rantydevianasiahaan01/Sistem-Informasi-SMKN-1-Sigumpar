<?php

namespace Tests\Feature\Http\Vocational;

use App\Http\Controllers\Vocational\PklApiController;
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
 * API JSON Vokasi `/vokasi/api/*` — PKL (lokasi, perpindahan, progres, nilai) dan UKK
 * (soal, progres, bobot, nilai, sertifikat), aturan sama dengan sistem lama di atas skema PDM v2.
 */
final class VokasiApiTest extends TestCase
{
    use DatabaseTransactions;

    private User $vokasi;

    private string $taId;

    private string $taLama;

    private string $rombel;

    private string $rombel2;

    /** @var list<string> [Andreas aktif, Bunga aktif, Citra keluar] */
    private array $siswa = [];

    private string $siswaLain;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        $this->travelTo('2090-12-01 09:00:00');
        $this->vokasi = $this->buatUser('vokasi');

        DB::table('tahun_ajaran')->update(['is_active' => false]);
        $this->taId = (string) Str::uuid();
        $this->taLama = (string) Str::uuid();
        DB::table('tahun_ajaran')->insert([
            ['id' => $this->taId, 'label' => '2090/2091 V', 'is_active' => true, 'tanggal_mulai' => '2090-07-01', 'tanggal_selesai' => '2091-06-30'],
            ['id' => $this->taLama, 'label' => '2089/2090 V', 'is_active' => false, 'tanggal_mulai' => '2089-07-01', 'tanggal_selesai' => '2090-06-30'],
        ]);
        $this->rombel = $this->buatRombel('XII TKJ V', $this->taId);
        $this->rombel2 = $this->buatRombel('XII RPL V', $this->taId);

        foreach (['Andreas Vokasi' => 'aktif', 'Bunga Vokasi' => 'aktif', 'Citra Vokasi' => 'keluar'] as $nama => $status) {
            $this->siswa[] = $this->buatSiswa($nama, $this->rombel, $status);
        }
        $this->siswaLain = $this->buatSiswa('Dodi Vokasi', $this->rombel2, 'aktif');
    }

    private function buatUser(string $peran): User
    {
        $role = Role::firstOrCreate(['nama' => $peran], ['label' => ucfirst($peran)]);
        $user = (new User)->forceFill([
            'id' => (string) Str::uuid(), 'username' => 'vokasi.api.'.Str::lower(Str::random(6)), 'nama_lengkap' => 'Koordinator PKL',
            'password_hash' => bcrypt('Sigumpar#2026'), 'role_id' => $role->id, 'is_aktif' => true, 'harus_ganti_password' => false,
        ]);
        $user->save();

        return $user;
    }

    private function buatRombel(string $nama, string $ta): string
    {
        $kelas = (string) Str::uuid();
        DB::table('kelas')->insert(['id' => $kelas, 'nama_kelas' => $nama, 'tingkat' => 'XII']);
        $id = (string) Str::uuid();
        DB::table('kelas_tahun_ajaran')->insert(['id' => $id, 'kelas_id' => $kelas, 'tahun_ajaran_id' => $ta]);

        return $id;
    }

    private function buatSiswa(string $nama, string $rombel, string $status): string
    {
        $id = (string) Str::uuid();
        DB::table('siswa')->insert(['id' => $id, 'nisn' => 'V'.Str::random(9), 'nama_lengkap' => $nama, 'created_at' => now(), 'updated_at' => now()]);
        DB::table('siswa_kelas_tahun_ajaran')->insert(['id' => (string) Str::uuid(), 'siswa_id' => $id, 'kelas_tahun_ajaran_id' => $rombel, 'status' => $status]);

        return $id;
    }

    /** @param  array<string, mixed>  $data */
    private function api(string $method, string $url, array $data = []): TestResponse
    {
        return $this->actingAs($this->vokasi)->json($method, '/vokasi/api'.$url, $data);
    }

    /** @param  array<string, mixed>  $data */
    private function kirim(string $url, array $data): TestResponse
    {
        return $this->actingAs($this->vokasi)->post('/vokasi/api'.$url, $data, ['Accept' => 'application/json']);
    }

    private function gagal(TestResponse $res, int $status, string $pesan): void
    {
        $res->assertStatus($status)->assertJson(['success' => false, 'message' => $pesan]);
    }

    /** @param  array<string, mixed>  $ubah */
    private function lokasi(array $ubah = []): TestResponse
    {
        return $this->kirim('/pkl/lokasi', [
            'kelas_id' => $this->rombel, 'siswa_id' => $this->siswa[0], 'nama_perusahaan' => 'PT Toba Jaya', 'alamat' => 'Balige',
            'posisi' => 'Teknisi', 'pembimbing_industri' => 'Pak Budi', 'kontak_pembimbing' => '0812', 'deskripsi_pekerjaan' => 'Jaringan',
            'tanggal' => '2090-08-01', 'tanggal_selesai' => '2090-10-31', ...$ubah,
        ]);
    }

    public function test_hanya_vokasi_dan_halaman(): void
    {
        $this->actingAs($this->buatUser('tata-usaha'))->getJson('/vokasi/api/kelas')->assertForbidden();
        foreach (['lokasi-pkl', 'progres-pkl', 'nilai-pkl', 'perpindahan-pkl', 'soal-ukk', 'progres-ukk', 'nilai-ukk', 'sertifikat-ukk'] as $hal) {
            $this->actingAs($this->vokasi)->get('/vokasi/'.$hal)->assertOk();
        }
    }

    public function test_kelas_dan_siswa(): void
    {
        $this->api('GET', '/kelas')->assertOk()->assertJsonCount(2, 'data')->assertJsonPath('data.0.nama_kelas', 'XII RPL V');
        $this->api('GET', '/kelas?tahun_ajaran_id='.$this->taLama)->assertOk()->assertJsonCount(0, 'data');
        $this->api('GET', '/siswa?kelas_id='.$this->rombel)->assertOk()->assertJsonCount(2, 'data')->assertJsonPath('data.0.nama_lengkap', 'Andreas Vokasi');
        $this->gagal($this->api('GET', '/siswa'), 400, 'Kelas wajib dipilih');
        $this->gagal($this->api('GET', '/siswa?kelas_id=bukan-uuid'), 404, 'Kelas tidak ditemukan');
    }

    public function test_lokasi_pkl(): void
    {
        $this->gagal($this->lokasi(['siswa_id' => '']), 400, 'Siswa wajib dipilih');
        $this->gagal($this->lokasi(['siswa_id' => $this->siswa[2]]), 400, 'Siswa tidak terdaftar aktif di kelas ini');
        $this->gagal($this->lokasi(['nama_perusahaan' => ' ']), 400, 'Nama perusahaan wajib diisi');
        $this->gagal($this->lokasi(['posisi' => str_repeat('x', 151)]), 400, 'Posisi paling banyak 150 karakter');
        $this->gagal($this->lokasi(['tanggal_selesai' => '2090-07-01']), 400, 'Tanggal selesai tidak boleh lebih awal dari tanggal mulai');
        $this->gagal($this->lokasi(['tanggal' => '2090-13-01']), 400, 'Tanggal mulai harus berformat YYYY-MM-DD');
        $this->gagal($this->lokasi(['foto' => UploadedFile::fake()->create('x.pdf', 10, 'application/pdf')]), 400, 'Foto harus JPG, PNG, atau WEBP maksimal 5 MB');

        $id = $this->lokasi(['foto' => UploadedFile::fake()->image('lokasi.jpg')])->assertCreated()->json('data.id');
        $this->assertIsString($id);
        // Perusahaan dengan nama + alamat sama dipakai ulang; tanggal kosong = hari ini.
        $id2 = $this->lokasi(['siswa_id' => $this->siswa[1], 'nama_perusahaan' => 'pt toba jaya', 'alamat' => 'BALIGE', 'tanggal' => '', 'tanggal_selesai' => ''])->assertCreated()->json('data.id');
        $this->assertSame(1, DB::table('perusahaan_pkl')->whereRaw('LOWER(nama) = ?', ['pt toba jaya'])->count());
        $this->assertSame(now()->toDateString(), DB::table('penempatan_pkl')->where('id', $id2)->value('tanggal_mulai'));

        $res = $this->api('GET', '/pkl/lokasi')->assertOk()->assertJsonCount(2, 'data');
        $andreas = collect($res->json('data'))->firstWhere('id', $id);
        $this->assertIsArray($andreas);
        $this->assertSame(['XII TKJ V', 'PT Toba Jaya', 'Balige', true, 'selesai', false, 0], [
            $andreas['nama_kelas'], $andreas['nama_perusahaan'], $andreas['alamat'], $andreas['ada_foto'], $andreas['status'], $andreas['terkunci'], $andreas['jumlah_pindah'],
        ]);
        $this->api('GET', '/pkl/lokasi?siswa_id='.$this->siswa[1])->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.status', 'aktif');
        $this->api('GET', '/pkl/lokasi?siswa_id=x')->assertOk()->assertJsonCount(0, 'data');
        $this->api('GET', '/pkl/lokasi?tahun_ajaran_id='.$this->taLama)->assertOk()->assertJsonCount(0, 'data');

        $this->actingAs($this->vokasi)->get("/vokasi/api/pkl/lokasi/{$id}/foto")->assertOk();
        $this->gagal($this->api('GET', '/pkl/lokasi/'.Str::uuid().'/foto'), 404, 'Data lokasi PKL tidak ditemukan');

        // Ubah: ganti foto, perusahaan baru.
        $fotoLama = DB::table('penempatan_pkl')->where('id', $id)->value('foto_url');
        $this->assertIsString($fotoLama);
        $this->kirim("/pkl/lokasi/{$id}", [
            'kelas_id' => $this->rombel, 'siswa_id' => $this->siswa[0], 'nama_perusahaan' => 'PT Danau', 'tanggal' => '2090-08-01',
            'foto' => UploadedFile::fake()->image('baru.png'),
        ])->assertOk()->assertJsonPath('message', 'Lokasi PKL berhasil diperbarui');
        Storage::disk('local')->assertMissing($fotoLama);
        $this->kirim("/pkl/lokasi/{$id}", ['kelas_id' => $this->rombel, 'siswa_id' => $this->siswa[0], 'nama_perusahaan' => 'PT Danau', 'tanggal' => '2090-08-02'])->assertOk();
        $this->assertNull(DB::table('penempatan_pkl')->where('id', $id)->value('estimasi_selesai'));
        $this->gagal($this->kirim('/pkl/lokasi/'.Str::uuid(), []), 404, 'Data lokasi PKL tidak ditemukan');

        $this->api('DELETE', "/pkl/lokasi/{$id2}")->assertOk()->assertJsonPath('message', 'Lokasi PKL berhasil dihapus');
        $this->gagal($this->api('DELETE', "/pkl/lokasi/{$id2}"), 404, 'Data lokasi PKL tidak ditemukan');
    }

    public function test_perpindahan_pkl_permanen(): void
    {
        $asal = $this->lokasi(['tanggal_selesai' => '2091-05-31'])->json('data.id');
        $this->assertIsString($asal);
        $isi = [
            'lokasi_asal_id' => $asal, 'nama_perusahaan' => 'PT Inalum', 'posisi' => 'Operator', 'alamat' => 'Kuala Tanjung',
            'pembimbing_industri' => 'Bu Rina', 'kontak_pembimbing' => '0813', 'tanggal_pindah' => '2090-09-01',
            'disetujui_oleh' => 'waka_humas', 'alasan' => 'Penyesuaian kompetensi',
        ];
        $this->gagal($this->kirim('/pkl/perpindahan', [...$isi, 'lokasi_asal_id' => '']), 400, 'Lokasi asal wajib dipilih');
        $this->gagal($this->kirim('/pkl/perpindahan', [...$isi, 'lokasi_asal_id' => (string) Str::uuid()]), 404, 'Lokasi asal tidak ditemukan');
        $this->gagal($this->kirim('/pkl/perpindahan', [...$isi, 'nama_perusahaan' => 'pt toba jaya']), 400, 'Lokasi tujuan tidak boleh sama dengan lokasi asal');
        $this->gagal($this->kirim('/pkl/perpindahan', [...$isi, 'tanggal_pindah' => '2090-07-15']), 400, 'Tanggal pindah tidak boleh sebelum tanggal mulai lokasi asal (2090-08-01)');
        $this->gagal($this->kirim('/pkl/perpindahan', [...$isi, 'disetujui_oleh' => 'vokasi']), 400, 'Pihak penyetuju harus Koordinator PKL, Waka Humas, atau Kepala Sekolah');
        $this->gagal($this->kirim('/pkl/perpindahan', [...$isi, 'alasan' => '']), 400, 'Alasan perpindahan wajib diisi');

        $this->kirim('/pkl/perpindahan', [...$isi, 'dokumen' => UploadedFile::fake()->create('surat.pdf', 50, 'application/pdf')])
            ->assertCreated()->assertJsonPath('message', 'Perpindahan lokasi PKL dicatat');
        $p = DB::table('perpindahan_pkl')->where('penempatan_asal_id', $asal)->first();
        $this->assertNotNull($p);
        $this->assertSame(1, (int) $p->urutan);
        $this->assertSame(['dipindahkan', '2090-09-01'], [DB::table('penempatan_pkl')->where('id', $asal)->value('status'), DB::table('penempatan_pkl')->where('id', $asal)->value('tanggal_berakhir')]);
        $tujuan = DB::table('penempatan_pkl')->where('id', $p->penempatan_tujuan_id)->first();
        $this->assertNotNull($tujuan);
        $this->assertSame(['aktif', '2090-09-01', '2091-05-31'], [$tujuan->status, $tujuan->tanggal_mulai, $tujuan->estimasi_selesai]);

        // Permanen: asal yang sama tidak bisa dipindah lagi; dokumen yang sempat tersimpan dibersihkan.
        $this->gagal($this->kirim('/pkl/perpindahan', [...$isi, 'nama_perusahaan' => 'PT Lain', 'dokumen' => UploadedFile::fake()->create('b.pdf', 5, 'application/pdf')]), 409, 'Lokasi asal sudah pernah dipindahkan. Pilih lokasi PKL siswa yang sedang aktif');
        $this->assertCount(1, Storage::disk('local')->allFiles('pkl/perpindahan'));

        // Pindah kedua dari lokasi tujuan → urutan 2.
        $this->kirim('/pkl/perpindahan', [...$isi, 'lokasi_asal_id' => $tujuan->id, 'nama_perusahaan' => 'PT Ketiga', 'tanggal_pindah' => '2090-10-01', 'disetujui_oleh' => 'kepala_sekolah'])->assertCreated();

        $res = $this->api('GET', '/pkl/perpindahan')->assertOk()->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.urutan', 2)->assertJsonPath('data.1.nama_perusahaan_tujuan', 'PT Inalum')
            ->assertJsonPath('data.1.ada_dokumen', true)->assertJsonPath('data.1.nama_kelas', 'XII TKJ V');
        $this->api('GET', '/pkl/perpindahan?siswa_id='.$this->siswa[0])->assertOk()->assertJsonCount(2, 'data');
        $this->api('GET', '/pkl/perpindahan?siswa_id=bukan')->assertOk()->assertJsonCount(0, 'data');
        $this->actingAs($this->vokasi)->get('/vokasi/api/pkl/perpindahan/'.$res->json('data.1.id').'/dokumen')->assertOk();
        $this->gagal($this->api('GET', '/pkl/perpindahan/'.$res->json('data.0.id').'/dokumen'), 404, 'Berkas tidak ditemukan');
        $this->gagal($this->api('GET', '/pkl/perpindahan/'.Str::uuid().'/dokumen'), 404, 'Data perpindahan tidak ditemukan');

        // Lokasi yang tercatat di perpindahan terkunci.
        $lokasi = collect($this->api('GET', '/pkl/lokasi?siswa_id='.$this->siswa[0])->json('data'))->keyBy('id');
        $this->assertSame(['dipindahkan', true, 2], [$lokasi[$asal]['status'], $lokasi[$asal]['terkunci'], $lokasi[$asal]['jumlah_pindah']]);
        $this->gagal($this->api('DELETE', "/pkl/lokasi/{$asal}"), 409, 'Lokasi PKL ini sudah tercatat di riwayat perpindahan dan tidak bisa dihapus');
        $this->gagal($this->kirim("/pkl/lokasi/{$asal}", []), 409, 'Lokasi PKL yang sudah dipindahkan tidak bisa diubah');
        $ketiga = DB::table('perpindahan_pkl')->where('urutan', 2)->where('penempatan_asal_id', $tujuan->id)->value('penempatan_tujuan_id');
        $this->gagal($this->kirim("/pkl/lokasi/{$ketiga}", ['kelas_id' => $this->rombel, 'siswa_id' => $this->siswa[1], 'nama_perusahaan' => 'PT Ketiga']), 409, 'Siswa pada lokasi yang tercatat di perpindahan tidak bisa diganti');
    }

    public function test_progres_pkl(): void
    {
        $isi = ['kelas_id' => $this->rombel, 'siswa_id' => $this->siswa[0], 'minggu_ke' => 1, 'deskripsi' => 'Orientasi'];
        $this->gagal($this->api('POST', '/pkl/progres', $isi), 400, 'Siswa belum memiliki lokasi PKL aktif. Input lokasi PKL terlebih dahulu');
        $lokasi = $this->lokasi()->json('data.id');
        $this->gagal($this->api('POST', '/pkl/progres', [...$isi, 'minggu_ke' => 0]), 400, 'Minggu ke harus angka 1 sampai 52');

        $id = $this->api('POST', '/pkl/progres', $isi)->assertCreated()->json('data.id');
        $this->api('POST', '/pkl/progres', [...$isi, 'minggu_ke' => '2', 'deskripsi' => ''])->assertCreated();
        $this->gagal($this->api('POST', '/pkl/progres', $isi), 409, 'Progres minggu ke-1 untuk siswa ini sudah ada');
        $this->gagal($this->api('PUT', "/pkl/progres/{$id}", [...$isi, 'minggu_ke' => 2]), 409, 'Progres minggu ke-2 untuk siswa ini sudah ada');
        $this->api('PUT', "/pkl/progres/{$id}", [...$isi, 'deskripsi' => 'Orientasi lapangan'])->assertOk();
        $this->gagal($this->api('PUT', '/pkl/progres/'.Str::uuid(), $isi), 404, 'Data progres PKL tidak ditemukan');

        $this->api('GET', '/pkl/progres')->assertOk()->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.deskripsi', 'Orientasi lapangan')->assertJsonPath('data.0.nama_perusahaan', 'PT Toba Jaya')->assertJsonPath('data.1.minggu_ke', 2);
        $this->api('GET', '/pkl/progres?kelas_id='.$this->rombel2)->assertOk()->assertJsonCount(0, 'data');

        $this->gagal($this->api('DELETE', "/pkl/lokasi/{$lokasi}"), 409, 'Lokasi PKL ini sudah memiliki laporan progres dan tidak bisa dihapus');
        $this->api('DELETE', "/pkl/progres/{$id}")->assertOk();
        $this->gagal($this->api('DELETE', "/pkl/progres/{$id}"), 404, 'Data progres PKL tidak ditemukan');
    }

    public function test_nilai_pkl(): void
    {
        $this->api('GET', '/pkl/nilai?kelas_id='.$this->rombel)->assertOk()
            ->assertJsonPath('data.bobot', ['praktik' => 50, 'sikap' => 30, 'laporan' => 20, 'tersimpan' => false])
            ->assertJsonCount(2, 'data.siswa')->assertJsonPath('data.siswa.0.id', null)->assertJsonPath('data.siswa.0.nilai_akhir', null);

        $baris = fn (string $siswa, mixed $p) => ['siswa_id' => $siswa, 'nilai_praktik' => $p, 'nilai_sikap' => 80, 'nilai_laporan' => 70, 'catatan' => ''];
        $bobot = ['praktik' => 60, 'sikap' => 20, 'laporan' => 20];
        $this->gagal($this->api('POST', '/pkl/nilai', ['kelas_id' => $this->rombel, 'bobot' => $bobot, 'data_nilai' => []]), 400, 'kelas_id dan data_nilai wajib diisi');
        $this->gagal($this->api('POST', '/pkl/nilai', ['kelas_id' => $this->rombel, 'bobot' => $bobot, 'data_nilai' => array_fill(0, 201, [])]), 400, 'Paling banyak 200 siswa per penyimpanan');
        $this->gagal($this->api('POST', '/pkl/nilai', ['kelas_id' => $this->rombel, 'bobot' => ['praktik' => 50, 'sikap' => 30, 'laporan' => 30], 'data_nilai' => [$baris($this->siswa[0], 90)]]), 400, 'Total bobot praktik, sikap, dan laporan harus 100%');
        $this->gagal($this->api('POST', '/pkl/nilai', ['kelas_id' => $this->rombel, 'bobot' => 'x', 'data_nilai' => [$baris($this->siswa[0], 90)]]), 400, 'Bobot harus angka 0 sampai 100');
        $this->gagal($this->api('POST', '/pkl/nilai', ['kelas_id' => $this->rombel, 'bobot' => $bobot, 'data_nilai' => ['x']]), 400, 'Baris 1: Siswa wajib dipilih');
        $this->gagal($this->api('POST', '/pkl/nilai', ['kelas_id' => $this->rombel, 'bobot' => $bobot, 'data_nilai' => [$baris($this->siswaLain, 90)]]), 400, 'Baris 1: Siswa tidak terdaftar aktif di kelas ini');
        $this->gagal($this->api('POST', '/pkl/nilai', ['kelas_id' => $this->rombel, 'bobot' => $bobot, 'data_nilai' => [$baris($this->siswa[0], 101)]]), 400, 'Baris 1: nilai harus angka 0 sampai 100');

        $simpan = ['kelas_id' => $this->rombel, 'bobot' => $bobot, 'data_nilai' => [$baris($this->siswa[0], 95), $baris($this->siswa[1], 60)]];
        $this->api('POST', '/pkl/nilai', $simpan)->assertOk()->assertJsonPath('data.jumlah', 2);
        $this->api('POST', '/pkl/nilai', $simpan)->assertOk();
        $this->assertSame(2, DB::table('nilai_pkl')->where('tahun_ajaran_id', $this->taId)->count());

        $this->api('GET', '/pkl/nilai?kelas_id='.$this->rombel)->assertOk()
            ->assertJsonPath('data.bobot.tersimpan', true)->assertJsonPath('data.bobot.praktik', 60)
            ->assertJsonPath('data.siswa.0.nilai_akhir', 87)->assertJsonPath('data.siswa.0.predikat', 'Baik')
            ->assertJsonPath('data.siswa.1.nilai_akhir', 66)->assertJsonPath('data.siswa.1.predikat', 'Perlu Bimbingan')
            ->assertJsonPath('data.siswa.0.nama_kelas', 'XII TKJ V');
        $this->assertSame(['Sangat Baik', 'Cukup'], [PklApiController::predikat(90), PklApiController::predikat(70)]);
        $this->assertSame('dipindahkan', PklApiController::status(false, 'dipindahkan', null));
        $this->assertSame('selesai', PklApiController::status(false, 'selesai', null));
    }

    public function test_soal_dan_progres_ukk(): void
    {
        $this->gagal($this->kirim('/ukk/soal', ['kelas_id' => $this->rombel, 'judul_tugas' => '', 'instruksi' => 'x']), 400, 'Judul tugas wajib diisi');
        $this->gagal($this->kirim('/ukk/soal', ['kelas_id' => $this->rombel, 'judul_tugas' => 'Kasir', 'instruksi' => 'x', 'lampiran' => 'ftp://x']), 400, 'Link dokumen pendukung harus diawali http:// atau https://');
        $this->gagal($this->kirim('/ukk/soal', ['kelas_id' => $this->rombel, 'judul_tugas' => 'Kasir', 'instruksi' => 'x', 'file' => UploadedFile::fake()->image('a.png')]), 400, 'Dokumen harus PDF, DOC, atau DOCX maksimal 20 MB');
        $soal = $this->kirim('/ukk/soal', [
            'kelas_id' => $this->rombel, 'judul_tugas' => 'Aplikasi Kasir', 'instruksi' => 'Buat CRUD', 'lampiran' => 'https://contoh.id/soal',
            'file' => UploadedFile::fake()->create('soal.pdf', 30, 'application/pdf'),
        ])->assertCreated()->json('data.id');
        $soal2 = $this->kirim('/ukk/soal', ['kelas_id' => $this->rombel2, 'judul_tugas' => 'Jaringan', 'instruksi' => 'Setting router'])->json('data.id');

        $this->api('GET', '/ukk/soal')->assertOk()->assertJsonCount(2, 'data')->assertJsonPath('data.1.tahun_ajaran', '2090/2091 V')
            ->assertJsonPath('data.1.ada_file', true)->assertJsonPath('data.1.lampiran', 'https://contoh.id/soal');
        $this->api('GET', '/ukk/soal?kelas_id='.$this->rombel)->assertOk()->assertJsonCount(1, 'data');
        $this->actingAs($this->vokasi)->get("/vokasi/api/ukk/soal/{$soal}/berkas?unduh=1")->assertOk()->assertDownload('soal.pdf');
        $this->gagal($this->api('GET', '/ukk/soal/'.Str::uuid().'/berkas'), 404, 'Soal UKK tidak ditemukan');

        $isi = ['kelas_id' => $this->rombel, 'siswa_id' => $this->siswa[0], 'soal_id' => $soal, 'tahap' => 'Desain DB', 'deskripsi' => 'ERD selesai'];
        $this->gagal($this->api('POST', '/ukk/progres', [...$isi, 'soal_id' => '']), 400, 'Soal UKK wajib dipilih');
        $this->gagal($this->api('POST', '/ukk/progres', [...$isi, 'soal_id' => $soal2]), 400, 'Soal UKK tidak sesuai dengan kelas yang dipilih');
        $this->gagal($this->api('POST', '/ukk/progres', [...$isi, 'deskripsi' => '']), 400, 'Deskripsi progres wajib diisi');
        $id = $this->api('POST', '/ukk/progres', [...$isi, 'tanggal' => '2090-11-01', 'link_bukti' => 'https://bukti.id'])->assertCreated()->json('data.id');
        $this->api('POST', '/ukk/progres', [...$isi, 'tahap' => 'Coding'])->assertCreated();
        $this->api('GET', '/ukk/progres')->assertOk()->assertJsonCount(2, 'data')->assertJsonPath('data.0.tahap', 'Coding')
            ->assertJsonPath('data.1.link_bukti', 'https://bukti.id')->assertJsonPath('data.1.judul_tugas', 'Aplikasi Kasir');
        $this->api('GET', '/ukk/progres?kelas_id='.$this->rombel2)->assertOk()->assertJsonCount(0, 'data');
        $this->api('DELETE', "/ukk/progres/{$id}")->assertOk();
        $this->gagal($this->api('DELETE', "/ukk/progres/{$id}"), 404, 'Progres UKK tidak ditemukan');
    }

    public function test_bobot_dan_nilai_ukk(): void
    {
        $soal = $this->kirim('/ukk/soal', ['kelas_id' => $this->rombel, 'judul_tugas' => 'Kasir', 'instruksi' => 'CRUD'])->json('data.id');
        $this->api('GET', '/ukk/bobot')->assertOk()->assertJsonPath('data', ['bobot_praktik' => 70, 'bobot_sikap' => 30, 'tersimpan' => false]);
        $this->gagal($this->api('PUT', '/ukk/bobot', ['bobot_praktik' => 'a', 'bobot_sikap' => 30]), 400, 'bobot_praktik dan bobot_sikap wajib berupa angka 0 sampai 100');
        $this->gagal($this->api('PUT', '/ukk/bobot', ['bobot_praktik' => 60, 'bobot_sikap' => 30]), 400, 'Total bobot harus 100%, diterima 90%');
        $this->api('PUT', '/ukk/bobot', ['bobot_praktik' => 80, 'bobot_sikap' => 20])->assertOk()->assertJsonPath('data.tersimpan', true);
        $this->api('GET', '/ukk/bobot?tahun_ajaran_id='.$this->taId)->assertOk()->assertJsonPath('data.bobot_praktik', 80);

        $isi = ['kelas_id' => $this->rombel, 'siswa_id' => $this->siswa[0], 'soal_id' => $soal, 'nilai_praktik' => 90, 'nilai_sikap' => 80];
        $this->gagal($this->api('POST', '/ukk/nilai', [...$isi, 'nilai_sikap' => '']), 400, 'Nilai praktik dan sikap harus angka 0 sampai 100');
        $this->api('POST', '/ukk/nilai', $isi)->assertCreated()->assertJsonPath('data.nilai_akhir', 88);
        $this->api('POST', '/ukk/nilai', [...$isi, 'nilai_praktik' => 100, 'catatan_penguji' => 'Rapi'])->assertCreated()->assertJsonPath('data.nilai_akhir', 96);
        $res = $this->api('GET', '/ukk/nilai')->assertOk()->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.nilai_akhir', 96)->assertJsonPath('data.0.bobot_praktik', 80)->assertJsonPath('data.0.catatan_penguji', 'Rapi');
        $this->api('GET', '/ukk/nilai?kelas_id='.$this->rombel2)->assertOk()->assertJsonCount(0, 'data');
        $this->api('DELETE', '/ukk/nilai/'.$res->json('data.0.id'))->assertOk();
        $this->gagal($this->api('DELETE', '/ukk/nilai/'.$res->json('data.0.id')), 404, 'Nilai UKK tidak ditemukan');
    }

    public function test_sertifikat_ukk(): void
    {
        $isi = ['kelas_id' => $this->rombel, 'siswa_id' => $this->siswa[0], 'nomor_sertifikat' => 'UKK/2090/001', 'catatan' => 'Kompeten'];
        $this->gagal($this->kirim('/ukk/sertifikat', [...$isi, 'nomor_sertifikat' => '']), 400, 'Nomor sertifikat wajib diisi');
        $this->gagal($this->kirim('/ukk/sertifikat', [...$isi, 'file' => UploadedFile::fake()->create('a.zip', 5, 'application/zip')]), 400, 'Berkas harus PDF, DOC, DOCX, JPG, PNG, atau WEBP maksimal 20 MB');
        $id = $this->kirim('/ukk/sertifikat', [...$isi, 'file' => UploadedFile::fake()->image('sertifikat.jpg')])->assertCreated()->json('data.id');
        $this->gagal($this->kirim('/ukk/sertifikat', [...$isi, 'nomor_sertifikat' => 'ukk/2090/001']), 409, 'Nomor sertifikat sudah dipakai');
        $this->kirim('/ukk/sertifikat', [...$isi, 'siswa_id' => $this->siswa[1], 'nomor_sertifikat' => 'UKK/2090/002', 'tanggal_terbit' => '2091-01-02', 'predikat' => 'Sangat Kompeten'])->assertCreated();

        $this->api('GET', '/ukk/sertifikat')->assertOk()->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.tanggal_terbit', '2091-01-02')->assertJsonPath('data.0.predikat', 'Sangat Kompeten')
            ->assertJsonPath('data.1.ada_file', true)->assertJsonPath('data.1.nama_kelas', 'XII TKJ V');
        $this->api('GET', '/ukk/sertifikat?kelas_id='.$this->rombel2)->assertOk()->assertJsonCount(0, 'data');
        $this->api('GET', '/ukk/sertifikat?tahun_ajaran_id='.$this->taLama)->assertOk()->assertJsonCount(0, 'data');
        $this->actingAs($this->vokasi)->get("/vokasi/api/ukk/sertifikat/{$id}/berkas")->assertOk();
        $this->gagal($this->api('GET', '/ukk/sertifikat/'.Str::uuid().'/berkas'), 404, 'Sertifikat tidak ditemukan');

        $this->api('DELETE', "/ukk/sertifikat/{$id}")->assertOk();
        $this->assertSame([], Storage::disk('local')->allFiles('ukk/sertifikat'));
        $this->gagal($this->api('DELETE', "/ukk/sertifikat/{$id}"), 404, 'Sertifikat tidak ditemukan');
    }
}
