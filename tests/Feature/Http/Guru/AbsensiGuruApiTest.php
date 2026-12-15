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
 * API JSON Absensi Guru `/guru/absensi-guru/*` — aturan sama dengan
 * `/api/learning/absensi-guru` sistem lama (batas 07.30 WIB, Senin–Jumat).
 */
final class AbsensiGuruApiTest extends TestCase
{
    use DatabaseTransactions;

    /** 14 Desember 2090 jatuh pada hari Kamis. */
    private const KAMIS = '2090-12-14';

    private User $guru;

    private string $guruId;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        Storage::fake('public');
        $this->guruId = $this->buatGuru('Guru Absen Foto');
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
            'username' => 'absen.guru.'.Str::lower(Str::random(6)),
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
    private function kirim(array $data, ?User $sebagai = null): TestResponse
    {
        return $this->actingAs($sebagai ?? $this->guru)->post('/guru/absensi-guru/data', $data, ['Accept' => 'application/json']);
    }

    private function foto(string $nama = 'selfie.jpg'): UploadedFile
    {
        return UploadedFile::fake()->image($nama);
    }

    private function gagal(TestResponse $res, int $status, string $pesan): void
    {
        $res->assertStatus($status)->assertJson(['success' => false, 'message' => $pesan]);
    }

    public function test_masuk_pulang_riwayat_dan_foto(): void
    {
        $this->actingAs($this->guru)->get('/absensi-guru')->assertOk();
        $this->jam(self::KAMIS.' 07:15:00');

        $this->gagal($this->kirim(['jenis' => 'Pulang', 'foto' => $this->foto()]), 400, 'Anda belum melakukan absensi masuk hari ini');

        $this->kirim(['jenis' => 'Masuk', 'foto' => $this->foto(), 'keterangan' => ' Tepat waktu '])->assertCreated()
            ->assertJson(['success' => true, 'message' => 'Absensi guru berhasil dicatat'])
            ->assertJsonPath('data.status', 'hadir')
            ->assertJsonPath('data.tanggal', self::KAMIS)
            ->assertJsonPath('data.jam_masuk', '2090-12-14T00:15:00+00:00')
            ->assertJsonPath('data.keterangan', 'Tepat waktu')
            ->assertJsonPath('data.foto_pulang_url', null);
        $this->gagal($this->kirim(['jenis' => 'Masuk', 'foto' => $this->foto()]), 409, 'Anda sudah melakukan absensi masuk pada tanggal ini');

        $this->jam(self::KAMIS.' 15:00:00');
        $res = $this->kirim(['jenis' => 'Pulang', 'foto' => $this->foto('pulang.png')])->assertOk()
            ->assertJson(['message' => 'Absensi pulang berhasil dicatat'])
            ->assertJsonPath('data.keterangan', 'Tepat waktu')
            ->assertJsonPath('data.jam_keluar', '2090-12-14T08:00:00+00:00');
        $id = $res->json('data.id');
        $this->assertIsString($id);
        $res->assertJsonPath('data.foto_url', "/guru/absensi-guru/foto/{$id}/masuk")
            ->assertJsonPath('data.foto_pulang_url', "/guru/absensi-guru/foto/{$id}/pulang");
        $this->gagal($this->kirim(['jenis' => 'Pulang', 'foto' => $this->foto()]), 409, 'Anda sudah melakukan absensi pulang pada tanggal ini');

        // Foto hanya untuk pemilik; disimpan di disk privat.
        $this->assertCount(2, Storage::disk('local')->files('absensi-guru'));
        $this->actingAs($this->guru)->get("/guru/absensi-guru/foto/{$id}/masuk")->assertOk();
        $this->actingAs($this->guru)->get("/guru/absensi-guru/foto/{$id}/pulang")->assertOk();
        $lain = $this->buatUser('guru-mapel', $this->buatGuru('Guru Lain'));
        $this->actingAs($lain)->getJson("/guru/absensi-guru/foto/{$id}/masuk")->assertNotFound();
        $this->actingAs($this->guru)->getJson("/guru/absensi-guru/foto/{$id}/selfie")->assertNotFound();
        $this->actingAs($this->guru)->getJson('/guru/absensi-guru/foto/bukan-uuid/masuk')
            ->assertNotFound()->assertJson(['message' => 'Foto tidak ditemukan']);
        $this->actingAs($this->buatUser('tata-usaha'))->getJson("/guru/absensi-guru/foto/{$id}/masuk")->assertForbidden();

        // Riwayat milik sendiri, terbaru dulu, dengan hari_ini WIB.
        DB::table('absensi_guru')->insert([
            'id' => (string) Str::uuid(), 'guru_id' => $this->guruId, 'tanggal' => '2090-12-13',
            'jam_masuk' => null, 'status' => 'izin', 'keterangan' => null,
        ]);
        $this->actingAs($this->guru)->getJson('/guru/absensi-guru/data')->assertOk()
            ->assertJsonPath('data.hari_ini', self::KAMIS)
            ->assertJsonCount(2, 'data.riwayat')
            ->assertJsonPath('data.riwayat.0.id', $id)
            ->assertJsonPath('data.riwayat.1.status', 'izin')
            ->assertJsonPath('data.riwayat.1.jam_masuk', null)
            ->assertJsonPath('data.riwayat.1.foto_url', null);
        $this->actingAs($lain)->getJson('/guru/absensi-guru/data')->assertOk()->assertJsonCount(0, 'data.riwayat');

        // Saring tahun ajaran berdasarkan rentang tanggalnya.
        $ta = (string) Str::uuid();
        DB::table('tahun_ajaran')->insert([
            'id' => $ta, 'label' => '2090/2091 Uji', 'is_active' => false, 'tanggal_mulai' => self::KAMIS, 'tanggal_selesai' => '2091-06-30',
        ]);
        $this->actingAs($this->guru)->getJson("/guru/absensi-guru/data?tahun_ajaran_id={$ta}")->assertOk()
            ->assertJsonCount(1, 'data.riwayat');
        $taTanpaTanggal = (string) Str::uuid();
        DB::table('tahun_ajaran')->insert(['id' => $taTanpaTanggal, 'label' => '2092/2093 Uji', 'is_active' => false]);
        $this->actingAs($this->guru)->getJson("/guru/absensi-guru/data?tahun_ajaran_id={$taTanpaTanggal}")->assertOk()
            ->assertJsonCount(2, 'data.riwayat');
        $this->gagal($this->actingAs($this->guru)->getJson('/guru/absensi-guru/data?tahun_ajaran_id=bukan-uuid'), 404, 'Tahun ajaran tidak ditemukan');
        $this->gagal($this->actingAs($this->guru)->getJson('/guru/absensi-guru/data?tahun_ajaran_id='.Str::uuid()), 404, 'Tahun ajaran tidak ditemukan');

        // Akun tanpa data guru (admin) melihat riwayat kosong.
        $this->actingAs($this->buatUser('guru-mapel'))->getJson('/guru/absensi-guru/data')->assertOk()
            ->assertJsonCount(0, 'data.riwayat');
    }

    public function test_batas_jam_07_30_dan_kirim_terlambat(): void
    {
        // Tepat 07.30.00 masih boleh.
        $this->jam(self::KAMIS.' 07:30:00');
        $this->kirim(['jenis' => 'Masuk', 'foto' => $this->foto()])->assertCreated()->assertJsonPath('data.status', 'hadir');

        $lain = $this->buatUser('guru-mapel', $this->buatGuru('Guru Telat'));
        $this->jam(self::KAMIS.' 07:30:01');
        $this->kirim(['jenis' => 'Masuk', 'foto' => $this->foto()], $lain)->assertStatus(400)->assertJson([
            'success' => false,
            'canForceLate' => true,
            'message' => 'Absensi masuk sudah ditutup. Batas absensi pukul 07.30 WIB',
        ]);
        $this->assertSame(0, DB::table('absensi_guru')->where('guru_id', $lain->guru_id)->count());

        $this->kirim(['jenis' => 'Masuk', 'foto' => $this->foto(), 'force_terlambat' => 'true'], $lain)->assertCreated()
            ->assertJson(['message' => 'Absensi terlambat berhasil dicatat'])
            ->assertJsonPath('data.status', 'terlambat')
            ->assertJsonPath('data.keterangan', null);

        // Absen pulang tidak dibatasi jam.
        $this->jam(self::KAMIS.' 16:00:00');
        $this->kirim(['jenis' => 'Pulang', 'foto' => $this->foto(), 'keterangan' => 'Rapat sore'], $lain)->assertOk()
            ->assertJsonPath('data.keterangan', 'Rapat sore');
    }

    public function test_validasi(): void
    {
        $this->jam(self::KAMIS.' 07:00:00');
        $this->gagal($this->kirim(['jenis' => 'Masuk', 'foto' => $this->foto()], $this->buatUser('guru-mapel')), 400, 'Akun ini belum terhubung ke data guru.');
        $this->gagal($this->kirim(['jenis' => 'Istirahat', 'foto' => $this->foto()]), 400, 'Jenis absensi harus Masuk atau Pulang');
        $this->gagal($this->kirim(['jenis' => 'Masuk']), 400, 'Foto absensi wajib diunggah.');
        $this->gagal($this->kirim(['jenis' => 'Masuk', 'foto' => 'bukan-file']), 400, 'Foto absensi wajib diunggah.');
        $pesanFoto = 'Foto harus berupa gambar JPG, PNG, atau WEBP maksimal 5 MB';
        $this->gagal($this->kirim(['foto' => UploadedFile::fake()->createWithContent('a.txt', 'teks')]), 400, $pesanFoto);
        $this->gagal($this->kirim(['foto' => UploadedFile::fake()->image('besar.jpg')->size(6000)]), 400, $pesanFoto);
        $this->gagal($this->kirim(['foto' => $this->foto(), 'keterangan' => str_repeat('x', 501)]), 400, 'Keterangan paling banyak 500 karakter');

        $this->jam('2090-12-16 07:00:00'); // Sabtu
        $this->gagal($this->kirim(['foto' => $this->foto()]), 400, 'Absensi hanya dibuka Senin sampai Jumat');

        $this->assertSame(0, DB::table('absensi_guru')->where('guru_id', $this->guruId)->count());
        $this->assertCount(0, Storage::disk('local')->allFiles());
    }

    public function test_foto_lama_base64_dan_storage_publik(): void
    {
        $png = base64_encode((string) base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', true));
        Storage::disk('public')->put('absensi-guru/lama.jpg', 'isi-foto');
        $id = (string) Str::uuid();
        DB::table('absensi_guru')->insert([
            'id' => $id, 'guru_id' => $this->guruId, 'tanggal' => '2090-12-01', 'jam_masuk' => '2090-12-01 00:10:00+00',
            'jam_keluar' => '2090-12-01 08:00:00+00', 'status' => 'hadir',
            'foto' => "data:image/png;base64,{$png}", 'foto_pulang' => '/storage/absensi-guru/lama.jpg',
        ]);

        $this->actingAs($this->guru)->get("/guru/absensi-guru/foto/{$id}/masuk")->assertOk()
            ->assertHeader('Content-Type', 'image/png');
        $this->actingAs($this->guru)->get("/guru/absensi-guru/foto/{$id}/pulang")->assertOk();

        // Data URL rusak atau file yang hilang dijawab 404.
        DB::table('absensi_guru')->where('id', $id)->update(['foto' => 'data:image/png;base64,@@@', 'foto_pulang' => '/storage/hilang.jpg']);
        $this->actingAs($this->guru)->getJson("/guru/absensi-guru/foto/{$id}/masuk")->assertNotFound();
        $this->actingAs($this->guru)->getJson("/guru/absensi-guru/foto/{$id}/pulang")->assertNotFound();

        // Admin (tanpa data guru) boleh membuka foto siapa pun.
        DB::table('absensi_guru')->where('id', $id)->update(['foto_pulang' => '/storage/absensi-guru/lama.jpg']);
        $this->actingAs($this->buatUser('guru-mapel'))->get("/guru/absensi-guru/foto/{$id}/pulang")->assertOk();
    }
}
