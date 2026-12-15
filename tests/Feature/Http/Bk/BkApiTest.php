<?php

namespace Tests\Feature\Http\Bk;

use App\Http\Controllers\Bk\BkApiController;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/**
 * API JSON BK `/bk/api/*` — siswa & orang tua, pemanggilan, pendampingan,
 * pengembalian (keputusan kepala sekolah), lampiran, dan surat (aturan sistem lama).
 */
final class BkApiTest extends TestCase
{
    use DatabaseTransactions;

    private User $bk;

    private User $kepsek;

    private string $guruBk;

    /** @var list<string> [Andreas aktif, Bunga aktif, Citra dikembalikan] */
    private array $siswa = [];

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');

        // Penandatangan surat dihitung dari akun aktif yang terhubung ke Data Guru.
        DB::table('users')->whereNotNull('guru_id')->update(['is_aktif' => false]);
        // Data BK lain di database laptop tidak ikut terhitung (dikembalikan oleh rollback).
        DB::table('lampiran_bk')->delete();
        DB::table('pemanggilan_ortu')->delete();
        DB::table('pendampingan_ortu')->delete();
        DB::table('pengembalian_siswa')->delete();

        $this->guruBk = $this->buatGuru('Guru BK Uji', '198001012005011001');
        $this->bk = $this->buatUser('bk', $this->guruBk, 'Rina BK');
        $this->kepsek = $this->buatUser('kepala-sekolah');

        DB::table('tahun_ajaran')->update(['is_active' => false]);
        $ta = (string) Str::uuid();
        DB::table('tahun_ajaran')->insert(['id' => $ta, 'label' => '2090/2091 BK', 'is_active' => true]);
        $kelas = (string) Str::uuid();
        DB::table('kelas')->insert(['id' => $kelas, 'nama_kelas' => 'XII TKJ BK', 'tingkat' => 'XII']);
        $rombel = (string) Str::uuid();
        DB::table('kelas_tahun_ajaran')->insert(['id' => $rombel, 'kelas_id' => $kelas, 'tahun_ajaran_id' => $ta]);

        foreach (['Andreas BK' => 'aktif', 'Bunga BK' => 'aktif', 'Citra BK' => 'dikembalikan'] as $nama => $status) {
            $id = (string) Str::uuid();
            DB::table('siswa')->insert(['id' => $id, 'nisn' => 'B'.Str::random(9), 'nama_lengkap' => $nama, 'created_at' => now(), 'updated_at' => now()]);
            DB::table('siswa_kelas_tahun_ajaran')->insert(['id' => (string) Str::uuid(), 'siswa_id' => $id, 'kelas_tahun_ajaran_id' => $rombel, 'status' => $status]);
            $this->siswa[] = $id;
        }
    }

    private function buatGuru(string $nama, ?string $nip = null): string
    {
        $id = (string) Str::uuid();
        DB::table('guru')->insert(['id' => $id, 'nama_lengkap' => $nama, 'nip' => $nip, 'created_at' => now(), 'updated_at' => now()]);

        return $id;
    }

    /** @param  string|list<string>  $peran */
    private function buatUser(string|array $peran, ?string $guruId = null, string $nama = 'Penguji'): User
    {
        $ids = array_map(static fn (string $p): string => (string) Role::firstOrCreate(['nama' => $p], ['label' => ucfirst($p)])->id, (array) $peran);
        $user = (new User)->forceFill([
            'id' => (string) Str::uuid(), 'username' => 'bk.api.'.Str::lower(Str::random(6)), 'nama_lengkap' => $nama,
            'password_hash' => bcrypt('Sigumpar#2026'), 'role_id' => $ids[0], 'guru_id' => $guruId,
            'is_aktif' => true, 'harus_ganti_password' => false,
        ]);
        $user->save();
        if (count($ids) > 1) {
            $user->aturPeran($ids);
        }

        return $user;
    }

    /** @param  array<string, mixed>  $data */
    private function api(string $method, string $url, array $data = [], ?User $sebagai = null): TestResponse
    {
        return $this->actingAs($sebagai ?? $this->bk)->json($method, '/bk/api'.$url, $data);
    }

    private function gagal(TestResponse $res, int $status, string $pesan): void
    {
        $res->assertStatus($status)->assertJsonPath('success', false)->assertJsonPath('message', $pesan);
    }

    /** @param  array<string, mixed>  $data */
    private function buatPemanggilan(array $data = []): string
    {
        $res = $this->api('POST', '/pemanggilan', [
            'siswa_id' => $this->siswa[0], 'tanggal_panggilan' => '2090-08-10', 'kategori' => 'perilaku', 'alasan' => 'Sering bolos', ...$data,
        ])->assertCreated();

        return (string) $res->json('data.id');
    }

    private function pdf(string $nama = 'surat.pdf'): UploadedFile
    {
        return UploadedFile::fake()->createWithContent($nama, "%PDF-1.4\n%uji\n");
    }

    /** Tabel audit_log diganti nama di dalam transaksi tes, jadi setiap pencatatan gagal (dibatalkan saat rollback). */
    private function matikanAuditLog(): void
    {
        DB::statement('ALTER TABLE audit_log RENAME TO audit_log_uji_bk');
    }

    public function test_hak_akses_dan_halaman(): void
    {
        $wali = $this->buatUser('wali-kelas');
        $this->actingAs($wali)->getJson('/bk/api/siswa')->assertForbidden();
        foreach (['/bk/pemanggilan/riwayat', '/bk/pendampingan/riwayat', '/bk/pengembalian/riwayat', '/bk/pemanggilan'] as $url) {
            $this->actingAs($this->bk)->get($url)->assertOk();
        }

        $this->gagal($this->api('GET', '/pemanggilan', [], $this->kepsek), 403, 'Data BK hanya dapat diakses oleh Guru BK');
        $this->gagal($this->api('POST', '/pemanggilan', [], $this->kepsek), 403, 'Kepala Sekolah hanya dapat memutuskan pengajuan pengembalian');
        $this->gagal($this->api('POST', '/pendampingan', [], $this->kepsek), 403, 'Hanya guru BK yang dapat membuat catatan pendampingan');
        $this->gagal($this->api('POST', '/pengembalian', [], $this->kepsek), 403, 'Hanya guru BK yang dapat mengajukan pengembalian siswa');
        $this->gagal($this->api('GET', '/surat/pratinjau', [], $this->kepsek), 403, 'Surat BK hanya dapat dibuat oleh Guru BK');
        $this->api('GET', '/pengembalian', [], $this->kepsek)->assertOk()->assertJsonPath('ringkasan.total', 0);

        // Konteks tanpa akun (dipanggil langsung) juga ditolak.
        $c = app(BkApiController::class);
        $this->expectException(HttpResponseException::class);
        $c->cariSiswa(request());
    }

    public function test_siswa_dan_orang_tua(): void
    {
        $this->api('GET', '/siswa')->assertOk()->assertJsonPath('paging.total', 2)
            ->assertJsonPath('data.0.nama_kelas', 'XII TKJ BK')->assertJsonPath('data.0.nama_lengkap', 'Andreas BK');
        $this->api('GET', '/siswa?cari=bunga&batas=1&halaman=1')->assertOk()->assertJsonPath('paging.total', 1)->assertJsonPath('paging.batas', 1);
        $this->gagal($this->api('GET', '/siswa?cari='.str_repeat('x', 101)), 400, 'cari paling panjang 100 karakter');

        $this->gagal($this->api('GET', '/siswa/bukan-uuid'), 400, 'id siswa tidak valid');
        $this->gagal($this->api('GET', '/siswa/'.Str::uuid()), 404, 'Siswa tidak ditemukan');

        $url = '/siswa/'.$this->siswa[0].'/orang-tua';
        $this->gagal($this->api('POST', $url, ['hubungan' => 'ayah']), 400, 'nama wajib diisi');
        $this->gagal($this->api('POST', $url, ['nama' => 'Pak Tua', 'hubungan' => 'kakek']), 400, 'hubungan harus salah satu dari ayah, ibu, wali');
        $this->gagal($this->api('POST', $url, ['nama' => ['x'], 'hubungan' => 'ayah']), 400, 'nama harus berupa teks');
        $this->gagal($this->api('POST', '/siswa/'.Str::uuid().'/orang-tua', ['nama' => 'X', 'hubungan' => 'ayah']), 404, 'Siswa tidak ditemukan');

        $id = $this->api('POST', $url, ['nama' => 'Rosmaida', 'hubungan' => 'ibu'])->assertCreated()
            ->assertJsonPath('message', 'Data orang tua disimpan')->json('data.id');
        $this->api('POST', $url, ['nama' => ' rosmaida ', 'hubungan' => 'ibu'])->assertOk()
            ->assertJsonPath('message', 'Data orang tua diperbarui')->assertJsonPath('data.id', $id)->assertJsonPath('data.no_hp', null);
        $this->api('POST', $url, ['nama' => 'Rosmaida', 'hubungan' => 'ibu', 'no_hp' => '0812'])->assertOk()->assertJsonPath('data.no_hp', '0812');
        $this->api('POST', $url, ['nama' => 'Rosmaida', 'hubungan' => 'ibu', 'no_hp' => '0812'])->assertOk()->assertJsonPath('data.no_hp', '0812');

        $this->buatPemanggilan(['orang_tua_id' => $id]);
        $this->api('GET', '/siswa/'.$this->siswa[0], [], $this->kepsek)->assertOk()
            ->assertJsonPath('data.nama_kelas', 'XII TKJ BK')->assertJsonPath('data.orang_tua.0.nama', 'Rosmaida')
            ->assertJsonCount(1, 'data.pemanggilan')->assertJsonCount(0, 'data.pendampingan')->assertJsonCount(0, 'data.pengembalian');
        $this->assertSame(2, DB::table('audit_log')->where('entitas', 'orang_tua')->where('entitas_id', $id)->count());
    }

    public function test_pemanggilan(): void
    {
        $dasar = ['siswa_id' => $this->siswa[0], 'tanggal_panggilan' => '2090-08-10', 'kategori' => 'perilaku', 'alasan' => 'Bolos'];
        $this->gagal($this->api('POST', '/pemanggilan', [...$dasar, 'siswa_id' => 'x']), 400, 'siswa_id tidak valid');
        $this->gagal($this->api('POST', '/pemanggilan', [...$dasar, 'kategori' => 'x']), 400, 'kategori harus salah satu dari akademik, kedisiplinan, kehadiran, perilaku, lainnya');
        $this->gagal($this->api('POST', '/pemanggilan', [...$dasar, 'alasan' => ' ']), 400, 'alasan wajib diisi');
        $this->gagal($this->api('POST', '/pemanggilan', [...$dasar, 'tanggal_panggilan' => '']), 400, 'tanggal_panggilan wajib diisi');
        $this->gagal($this->api('POST', '/pemanggilan', [...$dasar, 'tanggal_surat' => '2090-02-30']), 400, 'tanggal_surat harus berformat YYYY-MM-DD');
        $this->gagal($this->api('POST', '/pemanggilan', [...$dasar, 'jam' => '25:00']), 400, 'jam harus berformat HH:MM');
        $this->gagal($this->api('POST', '/pemanggilan', [...$dasar, 'nomor_surat' => str_repeat('9', 61)]), 400, 'nomor_surat paling panjang 60 karakter');
        $this->gagal($this->api('POST', '/pemanggilan', [...$dasar, 'siswa_id' => (string) Str::uuid()]), 404, 'Siswa tidak ditemukan');
        $ortuLain = (string) $this->api('POST', '/siswa/'.$this->siswa[1].'/orang-tua', ['nama' => 'Ayah Bunga', 'hubungan' => 'ayah'])->json('data.id');
        $this->gagal($this->api('POST', '/pemanggilan', [...$dasar, 'orang_tua_id' => $ortuLain]), 400, 'Orang tua tersebut bukan orang tua siswa ini');

        $id = $this->api('POST', '/pemanggilan', [...$dasar, 'nomor_surat' => '421/BK/1', 'tanggal_surat' => '2090-08-01', 'jam' => '09:30:00', 'tempat' => 'Ruang BK'])
            ->assertCreated()->assertJsonPath('data.status', 'dijadwalkan')->assertJsonPath('data.jam', '09:30')
            ->assertJsonPath('data.nama_pembuat', 'Rina BK')->assertJsonPath('data.nama_kelas', 'XII TKJ BK')->json('data.id');
        $this->gagal($this->api('POST', '/pemanggilan', [...$dasar, 'nomor_surat' => '421/BK/1']), 409, 'Nomor surat sudah dipakai');
        $kedua = $this->buatPemanggilan(['siswa_id' => $this->siswa[1], 'tanggal_panggilan' => '2090-09-01', 'kategori' => 'akademik', 'nomor_surat' => '421/BK/2']);

        $this->api('GET', '/pemanggilan')->assertOk()->assertJsonPath('paging.total', 2)->assertJsonPath('data.0.id', $kedua)
            ->assertJsonPath('ringkasan.dijadwalkan', 2)->assertJsonPath('ringkasan.total', 2)->assertJsonPath('ringkasan.selesai', 0);
        $this->api('GET', '/pemanggilan?kategori=perilaku&siswa_id='.$this->siswa[0].'&dari=2090-08-01&sampai=2090-08-31&status=dijadwalkan&batas=500')
            ->assertOk()->assertJsonPath('paging.total', 1)->assertJsonPath('paging.batas', 200)->assertJsonPath('data.0.id', $id);
        $this->gagal($this->api('GET', '/pemanggilan?status=x'), 400, 'status harus salah satu dari dijadwalkan, hadir, tidak_hadir, dijadwal_ulang, selesai');
        $this->gagal($this->api('GET', '/pemanggilan?dari=kemarin'), 400, 'dari harus berformat YYYY-MM-DD');
        $this->gagal($this->api('GET', '/pemanggilan?siswa_id=1'), 400, 'siswa_id tidak valid');
        $this->api('GET', '/pemanggilan/'.$id)->assertOk()->assertJsonPath('data.tempat', 'Ruang BK');
        $this->gagal($this->api('GET', '/pemanggilan/'.Str::uuid()), 404, 'Pemanggilan tidak ditemukan');

        // Ubah
        $ortu = (string) $this->api('POST', '/siswa/'.$this->siswa[0].'/orang-tua', ['nama' => 'Ibu Andreas', 'hubungan' => 'ibu'])->json('data.id');
        $this->gagal($this->api('PUT', "/pemanggilan/{$id}", ['tempat' => 'Ruang BK']), 400, 'Tidak ada yang diubah');
        $this->gagal($this->api('PUT', "/pemanggilan/{$id}", ['nomor_surat' => '421/BK/2']), 409, 'Nomor surat sudah dipakai');
        $this->gagal($this->api('PUT', "/pemanggilan/{$id}", ['orang_tua_id' => $ortuLain]), 400, 'Orang tua tersebut bukan orang tua siswa ini');
        $this->gagal($this->api('PUT', "/pemanggilan/{$id}", ['status' => 'selesai']), 409, 'Status tidak bisa berubah dari dijadwalkan ke selesai');
        $this->gagal($this->api('PUT', "/pemanggilan/{$id}", ['status' => 'dijadwal_ulang']), 400, 'Jadwal ulang wajib disertai tanggal_panggilan yang baru');
        $this->api('PUT', "/pemanggilan/{$id}", [
            'orang_tua_id' => $ortu, 'nomor_surat' => '421/BK/1A', 'tanggal_surat' => '2090-08-02', 'jam' => '', 'tempat' => 'Aula',
            'kategori' => 'kehadiran', 'alasan' => 'Bolos 3 hari', 'kesepakatan' => 'Hadir', 'tindak_lanjut' => null,
            'status' => 'dijadwal_ulang', 'tanggal_panggilan' => '2090-08-12',
        ])->assertOk()->assertJsonPath('data.status', 'dijadwal_ulang')->assertJsonPath('data.nama_orang_tua', 'Ibu Andreas')->assertJsonPath('data.jam', null);
        $this->api('PUT', "/pemanggilan/{$id}", ['status' => 'dijadwal_ulang', 'tanggal_panggilan' => '2090-08-14'])->assertOk();
        $this->assertTrue(DB::table('audit_log')->where('entitas_id', $id)->where('aksi', 'ubah_pemanggilan')->exists());
        $this->api('PUT', "/pemanggilan/{$id}", ['status' => 'hadir'])->assertOk();
        $this->gagal($this->api('PUT', "/pemanggilan/{$id}", ['status' => 'selesai', 'hasil_pertemuan' => '']), 400, 'hasil_pertemuan wajib diisi sebelum pemanggilan ditandai selesai');
        $this->api('PUT', "/pemanggilan/{$id}", ['status' => 'selesai', 'hasil_pertemuan' => 'Sepakat'])->assertOk()->assertJsonPath('data.status', 'selesai');
        $this->gagal($this->api('PUT', "/pemanggilan/{$id}", ['tempat' => 'X']), 409, 'Pemanggilan yang sudah selesai tidak dapat diubah');
        $this->gagal($this->api('PUT', '/pemanggilan/'.Str::uuid(), []), 404, 'Pemanggilan tidak ditemukan');
        $this->assertTrue(DB::table('audit_log')->where('entitas_id', $id)->where('aksi', 'pemanggilan_selesai')->exists());
    }

    public function test_pendampingan(): void
    {
        $dasar = ['siswa_id' => $this->siswa[0], 'jenis' => 'pendampingan', 'tanggal' => '2090-08-10', 'topik' => 'Motivasi belajar'];
        $this->gagal($this->api('POST', '/pendampingan', [...$dasar, 'sesi_ke' => 0]), 400, 'sesi_ke harus bilangan bulat 1 sampai 999');
        $this->gagal($this->api('POST', '/pendampingan', [...$dasar, 'topik' => str_repeat('t', 201)]), 400, 'topik paling panjang 200 karakter');
        $this->gagal($this->api('POST', '/pendampingan', [...$dasar, 'jenis' => 'x']), 400, 'jenis harus salah satu dari pendampingan, pembinaan');

        $satu = $this->api('POST', '/pendampingan', $dasar)->assertCreated()->assertJsonPath('data.sesi_ke', 1)->json('data.id');
        $dua = $this->api('POST', '/pendampingan', [...$dasar, 'tanggal' => '2090-08-17', 'permasalahan' => 'P', 'uraian_kegiatan' => 'U', 'rencana_tindak_lanjut' => 'R'])
            ->assertCreated()->assertJsonPath('data.sesi_ke', 2)->json('data.id');
        $this->api('POST', '/pendampingan', [...$dasar, 'jenis' => 'pembinaan', 'sesi_ke' => '5', 'siswa_id' => $this->siswa[1]])->assertCreated()->assertJsonPath('data.sesi_ke', 5);

        $this->api('GET', '/pendampingan?jenis=pendampingan')->assertOk()->assertJsonPath('paging.total', 2)
            ->assertJsonPath('data.0.id', $dua)->assertJsonPath('ringkasan.masih_berjalan', 2);
        $this->gagal($this->api('GET', '/pendampingan?jenis=x'), 400, 'jenis harus salah satu dari pendampingan, pembinaan');
        $this->api('GET', "/pendampingan/{$satu}")->assertOk()->assertJsonPath('data.topik', 'Motivasi belajar');

        $ortu = (string) $this->api('POST', '/siswa/'.$this->siswa[0].'/orang-tua', ['nama' => 'Ayah Andreas', 'hubungan' => 'ayah'])->json('data.id');
        $this->gagal($this->api('PUT', "/pendampingan/{$satu}", ['topik' => 'Motivasi belajar']), 400, 'Tidak ada yang diubah');
        $this->gagal($this->api('PUT', "/pendampingan/{$satu}", ['status' => 'selesai']), 400, 'hasil wajib diisi sebelum pendampingan ditandai selesai');
        $this->api('PUT', "/pendampingan/{$satu}", [
            'orang_tua_id' => $ortu, 'jenis' => 'pembinaan', 'tanggal' => '2090-08-11', 'sesi_ke' => null, 'topik' => 'Disiplin',
            'permasalahan' => 'Terlambat', 'uraian_kegiatan' => 'Diskusi', 'rencana_tindak_lanjut' => 'Pantau',
        ])->assertOk()->assertJsonPath('data.jenis', 'pembinaan')->assertJsonPath('data.sesi_ke', null);
        $this->api('PUT', "/pendampingan/{$satu}", ['status' => 'selesai', 'hasil' => 'Membaik'])->assertOk()->assertJsonPath('data.status', 'selesai');
        $this->gagal($this->api('PUT', "/pendampingan/{$satu}", ['hasil' => 'X']), 409, 'Pendampingan yang sudah selesai tidak dapat diubah');
        $this->assertTrue(DB::table('audit_log')->where('entitas_id', $satu)->where('aksi', 'pendampingan_selesai')->exists());
        $this->gagal($this->api('GET', '/pendampingan/'.Str::uuid()), 404, 'Pendampingan tidak ditemukan');
    }

    public function test_pengembalian_dan_keputusan_kepala_sekolah(): void
    {
        $dasar = ['siswa_id' => $this->siswa[0], 'jenis' => 'sementara', 'tanggal_mulai' => '2090-09-01', 'tanggal_sampai' => '2090-09-14', 'alasan' => 'Pembinaan'];
        $this->gagal($this->api('POST', '/pengembalian', [...$dasar, 'tanggal_sampai' => null]), 400, 'Pengembalian sementara wajib mengisi tanggal_mulai dan tanggal_sampai');
        $this->gagal($this->api('POST', '/pengembalian', [...$dasar, 'tanggal_sampai' => '2090-08-01']), 400, 'tanggal_sampai tidak boleh sebelum tanggal_mulai');
        $this->gagal($this->api('POST', '/pengembalian', [...$dasar, 'jenis' => 'permanen']), 400, 'Pengembalian permanen tidak memakai tanggal_sampai');

        $id = $this->api('POST', '/pengembalian', [...$dasar, 'nomor_surat' => '421/BK/P1'])->assertCreated()
            ->assertJsonPath('data.status', 'diajukan')->assertJsonPath('data.nama_pengaju', 'Rina BK')->json('data.id');
        $this->assertNotNull(DB::table('pengembalian_siswa')->where('id', $id)->value('tanggal_pengajuan'));
        $this->gagal($this->api('POST', '/pengembalian', $dasar), 409, 'Siswa ini masih punya pengembalian berstatus diajukan');
        $this->gagal($this->api('POST', '/pengembalian', [...$dasar, 'siswa_id' => $this->siswa[1], 'nomor_surat' => '421/BK/P1']), 409, 'Nomor surat sudah dipakai');

        // Ubah selama diajukan; pindah ke permanen mengosongkan tanggal_sampai.
        $this->gagal($this->api('PUT', "/pengembalian/{$id}", ['alasan' => 'Pembinaan']), 400, 'Tidak ada yang diubah');
        $this->api('PUT', "/pengembalian/{$id}", [
            'jenis' => 'permanen', 'nomor_surat' => '421/BK/P1A', 'tanggal_pengajuan' => '2090-08-30', 'alasan' => 'Pelanggaran berat',
            'dasar_pertimbangan' => 'Riwayat', 'orang_tua_id' => null, 'tanggal_mulai' => '2090-09-02',
        ])->assertOk()->assertJsonPath('data.jenis', 'permanen')->assertJsonPath('data.tanggal_sampai', null);

        // Keputusan
        $this->gagal($this->api('POST', "/pengembalian/{$id}/keputusan", ['keputusan' => 'disetujui']), 403, 'Hanya kepala sekolah yang dapat memutuskan pengembalian siswa');
        $ganda = $this->buatUser(['bk', 'kepala-sekolah'], null, 'Admin Ganda');
        $lain = $this->api('POST', '/pengembalian', [...$dasar, 'siswa_id' => $this->siswa[1]], $ganda)->assertCreated()->json('data.id');
        $this->gagal($this->api('POST', "/pengembalian/{$lain}/keputusan", ['keputusan' => 'disetujui'], $ganda), 403, 'Pengajuan tidak dapat diputuskan oleh akun yang mengajukannya');
        $this->gagal($this->api('POST', "/pengembalian/{$id}/keputusan", ['keputusan' => 'ditolak'], $this->kepsek), 400, 'catatan_keputusan wajib diisi');
        $this->gagal($this->api('POST', "/pengembalian/{$id}/keputusan", ['keputusan' => 'x'], $this->kepsek), 400, 'keputusan harus salah satu dari disetujui, ditolak');
        $this->gagal($this->api('POST', '/pengembalian/'.Str::uuid().'/keputusan', ['keputusan' => 'disetujui'], $this->kepsek), 404, 'Pengembalian tidak ditemukan');

        $this->api('GET', '/pengembalian', [], $this->kepsek)->assertOk()->assertJsonPath('ringkasan.diajukan', 2);
        $this->api('POST', "/pengembalian/{$id}/keputusan", ['keputusan' => 'disetujui'], $this->kepsek)->assertOk()
            ->assertJsonPath('message', 'Pengembalian disetujui; status siswa di kelas menjadi dikembalikan')
            ->assertJsonPath('data.status', 'disetujui')->assertJsonPath('data.nama_pemutus', 'Penguji');
        $this->assertSame('dikembalikan', DB::table('siswa_kelas_tahun_ajaran')->where('siswa_id', $this->siswa[0])->value('status'));
        $this->gagal($this->api('POST', "/pengembalian/{$id}/keputusan", ['keputusan' => 'ditolak', 'catatan_keputusan' => 'x'], $this->kepsek), 409, 'Pengajuan ini sudah disetujui');
        $this->api('POST', "/pengembalian/{$lain}/keputusan", ['keputusan' => 'ditolak', 'catatan_keputusan' => 'Belum cukup bukti'], $this->kepsek)
            ->assertOk()->assertJsonPath('message', 'Pengembalian ditolak');
        $this->gagal($this->api('PUT', "/pengembalian/{$id}", ['alasan' => 'X']), 409, 'Pengajuan yang sudah disetujui tidak dapat diubah');

        // Selesai
        $this->gagal($this->api('POST', "/pengembalian/{$lain}/selesai"), 409, 'Hanya pengembalian yang disetujui yang bisa diselesaikan (sekarang ditolak)');
        $this->api('POST', "/pengembalian/{$id}/selesai")->assertOk()->assertJsonPath('data.status', 'selesai');
        $this->gagal($this->api('POST', "/pengembalian/{$id}/selesai", [], $this->kepsek), 403, 'Hanya guru BK yang dapat menyelesaikan pengembalian');

        // Daftar, filter, detail, riwayat
        $this->api('GET', '/pengembalian?jenis=permanen&siswa_id='.$this->siswa[0], [], $this->kepsek)->assertOk()->assertJsonPath('paging.total', 1);
        $this->gagal($this->api('GET', '/pengembalian?jenis=x'), 400, 'jenis harus salah satu dari sementara, permanen');
        $this->gagal($this->api('GET', '/pengembalian?siswa_id=x'), 400, 'siswa_id tidak valid');
        $this->api('GET', "/pengembalian/{$id}", [], $this->kepsek)->assertOk()->assertJsonPath('data.nomor_surat', '421/BK/P1A');
        $riwayat = $this->api('GET', "/pengembalian/{$id}/riwayat", [], $this->kepsek)->assertOk();
        /** @var list<array<string, mixed>> $aktivitas */
        $aktivitas = (array) $riwayat->json('data');
        $this->assertEqualsCanonicalizing(['ajukan_pengembalian', 'ubah_pengembalian', 'pengembalian_disetujui', 'pengembalian_selesai'], array_column($aktivitas, 'aksi'));
        $setuju = collect($aktivitas)->firstWhere('aksi', 'pengembalian_disetujui');
        $this->assertSame('disetujui', data_get($setuju, 'data_baru.status'));
        $this->assertNull(data_get(collect($aktivitas)->firstWhere('aksi', 'ajukan_pengembalian'), 'data_lama'));
        $this->assertStringEndsWith('Z', (string) data_get($setuju, 'waktu'));
        $this->gagal($this->api('GET', '/pengembalian/'.Str::uuid().'/riwayat'), 404, 'Pengembalian tidak ditemukan');
    }

    public function test_lampiran(): void
    {
        $pem = $this->buatPemanggilan();
        $peng = $this->api('POST', '/pengembalian', ['siswa_id' => $this->siswa[1], 'jenis' => 'permanen', 'alasan' => 'X'])->json('data.id');

        $this->gagal($this->api('POST', '/lampiran', ['pemanggilan_id' => $pem]), 400, 'file wajib diunggah');
        $besar = UploadedFile::fake()->create('besar.pdf', 6000);
        $this->gagal($this->api('POST', '/lampiran', ['pemanggilan_id' => $pem, 'file' => $besar]), 400, 'Ukuran file maksimal 5 MB');
        $teks = UploadedFile::fake()->createWithContent('palsu.pdf', 'bukan pdf');
        $this->gagal($this->api('POST', '/lampiran', ['pemanggilan_id' => $pem, 'file' => $teks]), 400, 'File harus PDF, JPG, atau PNG');
        $this->gagal($this->api('POST', '/lampiran', ['file' => $this->pdf()]), 400, 'Isi tepat satu dari pemanggilan_id, pendampingan_id, atau pengembalian_id');
        $this->gagal($this->api('POST', '/lampiran', ['pemanggilan_id' => $pem, 'pengembalian_id' => $peng, 'file' => $this->pdf()]), 400, 'Isi tepat satu dari pemanggilan_id, pendampingan_id, atau pengembalian_id');
        $this->gagal($this->api('POST', '/lampiran', ['pendampingan_id' => (string) Str::uuid(), 'file' => $this->pdf()]), 404, 'Pendampingan tidak ditemukan');
        $this->gagal($this->api('POST', '/lampiran', ['file' => $this->pdf()], $this->kepsek), 403, 'Hanya guru BK yang dapat mengunggah lampiran');

        $pdf = $this->api('POST', '/lampiran', ['pemanggilan_id' => $pem, 'file' => $this->pdf()])->assertCreated()
            ->assertJsonPath('data.file_mime', 'application/pdf')->assertJsonPath('data.nama_pengunggah', 'Rina BK')->json('data');
        $this->assertIsArray($pdf);
        $this->assertStringStartsWith('bk-', (string) $pdf['nama_file']);
        $png = UploadedFile::fake()->createWithContent('foto.png', "\x89PNG\r\n\x1a\nxxxx");
        $this->api('POST', '/lampiran', ['pengembalian_id' => $peng, 'file' => $png])->assertCreated()->assertJsonPath('data.file_mime', 'image/png');
        $jpg = UploadedFile::fake()->createWithContent('foto.jpg', "\xFF\xD8\xFFxxxx");
        $jpgId = $this->api('POST', '/lampiran', ['pengembalian_id' => $peng, 'file' => $jpg])->assertCreated()->assertJsonPath('data.file_mime', 'image/jpeg')->json('data.id');

        $this->api('GET', "/lampiran?pemanggilan_id={$pem}")->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.url_unduh', '/bk/api/lampiran/'.$pdf['id']);
        $this->api('GET', "/lampiran?pengembalian_id={$peng}", [], $this->kepsek)->assertOk()->assertJsonCount(2, 'data');
        $this->gagal($this->api('GET', "/lampiran?pemanggilan_id={$pem}", [], $this->kepsek), 403, 'Data BK hanya dapat diakses oleh Guru BK');

        $res = $this->actingAs($this->bk)->get('/bk/api/lampiran/'.$pdf['id'])->assertOk();
        $this->assertSame('nosniff', $res->headers->get('X-Content-Type-Options'));
        $this->assertStringContainsString('no-store', (string) $res->headers->get('Cache-Control'));
        $this->actingAs($this->kepsek)->get("/bk/api/lampiran/{$jpgId}")->assertOk();
        $this->gagal($this->actingAs($this->kepsek)->getJson('/bk/api/lampiran/'.$pdf['id']), 403, 'Data BK hanya dapat diakses oleh Guru BK');
        $this->gagal($this->api('GET', '/lampiran/'.Str::uuid()), 404, 'Lampiran tidak ditemukan');
        $this->assertTrue(DB::table('audit_log')->where('entitas', 'lampiran_bk')->whereRaw("data_baru->>'pengembalian_id' = ?", [$peng])->exists());

        // Gagal mencatat ke database: berkas tidak tertinggal di disk.
        $this->matikanAuditLog();
        $this->api('POST', '/lampiran', ['pemanggilan_id' => $pem, 'file' => $this->pdf()])->assertStatus(500);
        $this->assertCount(3, Storage::disk('local')->allFiles('bk'));
    }

    public function test_surat_dan_arsip(): void
    {
        $ortu = (string) $this->api('POST', '/siswa/'.$this->siswa[0].'/orang-tua', ['nama' => 'Rosmaida', 'hubungan' => 'ibu'])->json('data.id');
        $pem = $this->buatPemanggilan(['orang_tua_id' => $ortu, 'nomor_surat' => '421/BK/S1', 'jam' => '09:00']);
        $tanpaNomor = $this->buatPemanggilan(['siswa_id' => $this->siswa[1]]);

        // Penandatangan: belum ada kepala sekolah ber-Data Guru.
        $p = $this->api('GET', "/surat/pratinjau?pemanggilan_id={$pem}")->assertOk()
            ->assertJsonPath('data.jenis_surat', 'pemanggilan_ortu')->assertJsonPath('data.siswa.nama_kelas', 'XII TKJ BK')
            ->assertJsonPath('data.orang_tua.nama', 'Rosmaida')->assertJsonPath('data.catatan.alasan', 'Sering bolos')
            ->assertJsonPath('data.penandatangan.nip', '198001012005011001')->assertJsonPath('data.kepala_sekolah', null);
        $this->assertContains('Belum ada guru dengan hak akses Kepala Sekolah di Data Guru. Nama Kepala Sekolah dikosongkan.', (array) $p->json('data.peringatan_penandatangan'));
        $this->buatUser('kepala-sekolah', $this->buatGuru('Kepsek A'), 'Arie Kepsek');
        $this->api('GET', "/surat/pratinjau?pemanggilan_id={$tanpaNomor}")->assertOk()
            ->assertJsonPath('data.kepala_sekolah.nama', 'Arie Kepsek')->assertJsonPath('data.orang_tua', null)
            ->assertJsonPath('data.peringatan_penandatangan', ['NIP Kepala Sekolah belum diisi di Data Guru.']);
        $this->buatUser('kepala-sekolah', $this->buatGuru('Kepsek B', '1970'), 'Kepsek Kedua');
        $tanpaNip = $this->buatUser('bk', $this->buatGuru('BK Tanpa NIP'));
        $this->api('GET', "/surat/pratinjau?pemanggilan_id={$pem}", [], $tanpaNip)->assertOk()->assertJsonPath('data.peringatan_penandatangan', [
            'NIP Guru BK belum ada. Hubungkan akun ini ke Data Guru dan isi NIP-nya.',
            'Lebih dari satu guru memegang hak akses Kepala Sekolah di Data Guru. Sisakan satu supaya nama Kepala Sekolah terisi.',
        ]);
        $this->gagal($this->api('GET', '/surat/pratinjau'), 400, 'Isi tepat satu dari pemanggilan_id, pendampingan_id, atau pengembalian_id');

        // Terbitkan
        $this->gagal($this->api('POST', '/surat', ['pemanggilan_id' => $pem]), 400, 'tanggal_surat wajib diisi');
        $this->gagal($this->api('POST', '/surat', ['pemanggilan_id' => $tanpaNomor, 'tanggal_surat' => '2090-08-01']), 400, 'Nomor surat wajib diisi sebelum surat diterbitkan');
        $arsip = $this->api('POST', '/surat', ['pemanggilan_id' => $pem, 'tanggal_surat' => '2090-08-01', 'nomor_surat' => '421/BK/S1'])
            ->assertCreated()->assertJsonPath('data.baru', true)->assertJsonPath('data.pemanggilan_id', $pem)
            ->assertJsonPath('data.jenis_surat', 'pemanggilan_ortu')->json('data.id');
        $this->assertSame('BK - Panggilan Orang Tua', DB::table('arsip_surat')->where('id', $arsip)->value('kategori'));
        $this->api('POST', '/surat', ['pemanggilan_id' => $pem, 'tanggal_surat' => '2090-08-01', 'nomor_surat' => '421/BK/S1'])
            ->assertOk()->assertJsonPath('data.baru', false)->assertJsonPath('data.id', $arsip);
        $this->gagal($this->api('POST', '/surat', ['pemanggilan_id' => $tanpaNomor, 'tanggal_surat' => '2090-08-01', 'nomor_surat' => '421/BK/S1']), 409, 'Nomor surat sudah dipakai');
        // Nomor yang sudah diarsipkan tidak boleh dipakai pengajuan lain, tetapi boleh tetap dipakai catatannya sendiri.
        $this->gagal($this->api('PUT', "/pemanggilan/{$tanpaNomor}", ['nomor_surat' => '421/BK/S1']), 409, 'Nomor surat sudah dipakai');
        $this->api('PUT', "/pemanggilan/{$pem}", ['nomor_surat' => '421/BK/S1', 'tempat' => 'Aula'])->assertOk();

        $peng = $this->api('POST', '/pengembalian', ['siswa_id' => $this->siswa[1], 'jenis' => 'permanen', 'alasan' => 'X'])->json('data.id');
        $this->gagal($this->api('POST', '/surat', ['pengembalian_id' => $peng, 'tanggal_surat' => '2090-08-01', 'nomor_surat' => 'P-1']), 409, 'Surat pengembalian baru bisa diterbitkan setelah disetujui kepala sekolah');
        $this->api('POST', "/pengembalian/{$peng}/keputusan", ['keputusan' => 'disetujui'], $this->kepsek)->assertOk()->assertJsonPath('message', 'Pengembalian disetujui; status siswa di kelas menjadi dikembalikan');
        $this->api('POST', '/surat', ['pengembalian_id' => $peng, 'tanggal_surat' => '2090-08-02', 'nomor_surat' => 'P-1'])->assertCreated()->assertJsonPath('data.pengembalian_id', $peng);
        $this->assertContains('terbitkan_surat_bk', array_column((array) $this->api('GET', "/pengembalian/{$peng}/riwayat")->json('data'), 'aksi'));

        $pend = $this->api('POST', '/pendampingan', ['siswa_id' => $this->siswa[0], 'jenis' => 'pembinaan', 'tanggal' => '2090-08-10', 'topik' => 'T'])->json('data.id');
        $this->api('POST', '/surat', ['pendampingan_id' => $pend, 'tanggal_surat' => '2090-08-03', 'nomor_surat' => 'D-1'])->assertCreated()->assertJsonPath('data.pendampingan_id', $pend);

        // Daftar dan detail arsip
        $semua = collect((array) $this->api('GET', '/surat')->assertOk()->json('data'));
        $this->assertTrue($semua->contains('id', $arsip));
        $this->assertGreaterThanOrEqual(3, $semua->count());
        $this->api('GET', "/surat?pemanggilan_id={$pem}")->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.nomor_surat', '421/BK/S1');
        $this->api('GET', "/surat/{$arsip}")->assertOk()->assertJsonPath('data.data_surat.nomor_surat', '421/BK/S1')
            ->assertJsonPath('data.data_surat.catatan.alasan', 'Sering bolos')->assertJsonMissingPath('data.data_surat.peringatan_penandatangan');
        $this->gagal($this->api('GET', '/surat/'.Str::uuid()), 404, 'Arsip surat tidak ditemukan');
        $this->gagal($this->api('GET', '/surat', [], $this->kepsek), 403, 'Data BK hanya dapat diakses oleh Guru BK');
    }

    public function test_kegagalan_database_saat_menyimpan(): void
    {
        $pem = $this->buatPemanggilan(['nomor_surat' => 'G-1']);

        // Nomor bentrok di database (lolos pengecekan karena balapan) dijawab 409. Ditiru dengan
        // indeks unik sementara di audit_log; dibatalkan bersama transaksi tes.
        DB::statement("CREATE UNIQUE INDEX uji_bk_bentrok ON audit_log (aksi) WHERE actor_username = '{$this->bk->username}'");
        $this->gagal($this->api('POST', '/pemanggilan', ['siswa_id' => $this->siswa[1], 'tanggal_panggilan' => '2090-08-10', 'kategori' => 'lainnya', 'alasan' => 'A']), 409, 'Nomor surat sudah dipakai');
        DB::statement('DROP INDEX uji_bk_bentrok');

        // Galat database lain diteruskan (500); berkas surat yang sudah ditulis dihapus lagi.
        $this->matikanAuditLog();
        $this->api('PUT', "/pemanggilan/{$pem}", ['tempat' => 'Aula'])->assertStatus(500);
        $this->api('POST', '/surat', ['pemanggilan_id' => $pem, 'tanggal_surat' => '2090-08-01', 'nomor_surat' => 'G-1'])->assertStatus(500);
        $this->assertSame([], Storage::disk('local')->allFiles('bk-surat'));
    }
}
