<?php

namespace Tests\Feature\Http\Bk;

use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

final class BkModulTest extends TestCase
{
    use DatabaseTransactions;

    private function buatUser(string $roleNama): User
    {
        $role = Role::firstOrCreate(['nama' => $roleNama], ['label' => ucfirst($roleNama)]);

        $user = new User;
        $user->forceFill([
            'id' => (string) Str::uuid(),
            'username' => 'bk.'.$roleNama.'.'.Str::random(6),
            'nama_lengkap' => 'Penguji '.$roleNama,
            'password_hash' => bcrypt('Sigumpar#2026'),
            'role_id' => $role->id,
            'is_aktif' => true,
            'harus_ganti_password' => false,
        ]);
        $user->save();

        return $user;
    }

    public function test_k18_wali_kelas_dan_waka_ditolak_di_semua_endpoint_bk(): void
    {
        $wali = $this->buatUser('wali-kelas');
        $waka = $this->buatUser('waka-sekolah');

        $this->actingAs($wali)->get('/bk/pemanggilan')->assertForbidden();
        $this->actingAs($wali)->get('/bk/pendampingan')->assertForbidden();
        $this->actingAs($wali)->get('/bk/pengembalian')->assertForbidden();
        $this->actingAs($waka)->get('/bk/pemanggilan')->assertForbidden();
        $this->actingAs($waka)->post('/bk/orang-tua', [])->assertForbidden();
        $this->actingAs($waka)->post('/bk/lampiran', [])->assertForbidden();
    }

    public function test_alur_lengkap_bk_pemanggilan_pendampingan_pengembalian_ortu_dan_lampiran(): void
    {
        Storage::fake('public');
        $bk = $this->buatUser('bk');

        $siswaId = (string) Str::uuid();
        DB::table('siswa')->insert(['id' => $siswaId, 'nisn' => '333001', 'nama_lengkap' => 'Siswa BK', 'created_at' => now(), 'updated_at' => now()]);

        // K-51 Orang Tua oleh BK
        $this->actingAs($bk)->post('/bk/orang-tua', [
            'siswa_id' => $siswaId,
            'nama' => 'Bapak Siswa',
            'hubungan' => 'Ayah',
            'no_hp' => '08123456',
        ])->assertRedirect()->assertSessionHas('sukses');
        $ortuId = (string) DB::table('orang_tua')->where('siswa_id', $siswaId)->value('id');

        // Pemanggilan
        $this->actingAs($bk)->get('/bk/pemanggilan')->assertOk();
        $this->actingAs($bk)->post('/bk/pemanggilan', [
            'siswa_id' => $siswaId,
            'orang_tua_id' => $ortuId,
            'nomor_surat' => 'BK/001/2026',
            'tanggal_panggilan' => '2026-12-14',
            'kategori' => 'Disiplin',
            'alasan' => 'Sering terlambat',
        ])->assertRedirect()->assertSessionHas('sukses');
        $pemanggilanId = (string) DB::table('pemanggilan_ortu')->where('nomor_surat', 'BK/001/2026')->value('id');

        $this->actingAs($bk)->put("/bk/pemanggilan/{$pemanggilanId}", [
            'status' => 'selesai',
            'hasil_pertemuan' => 'Ortu hadir',
            'kesepakatan' => 'Pembinaan bersama',
        ])->assertRedirect()->assertSessionHas('sukses');

        // Sudah selesai -> terkunci
        $this->actingAs($bk)->put("/bk/pemanggilan/{$pemanggilanId}", [
            'status' => 'dijadwalkan',
        ])->assertRedirect()->assertSessionHas('error');

        // Pendampingan
        $this->actingAs($bk)->get('/bk/pendampingan')->assertOk();
        $this->actingAs($bk)->post('/bk/pendampingan', [
            'siswa_id' => $siswaId,
            'jenis' => 'Konseling',
            'tanggal' => '2026-12-14',
            'topik' => 'Motivasi Belajar',
        ])->assertRedirect()->assertSessionHas('sukses');
        $pendampinganId = (string) DB::table('pendampingan_ortu')->where('siswa_id', $siswaId)->value('id');

        $this->actingAs($bk)->post("/bk/pendampingan/{$pendampinganId}/selesai")->assertRedirect()->assertSessionHas('sukses');
        $this->actingAs($bk)->post("/bk/pendampingan/{$pendampinganId}/selesai")->assertRedirect()->assertSessionHas('error');

        // Pengembalian
        $this->actingAs($bk)->get('/bk/pengembalian')->assertOk();
        $this->actingAs($bk)->post('/bk/pengembalian', [
            'siswa_id' => $siswaId,
            'orang_tua_id' => $ortuId,
            'nomor_surat' => 'BK/KMB/001',
            'tanggal_pengajuan' => '2026-12-14',
            'jenis' => 'Pembinaan',
            'alasan' => 'Pelanggaran berat',
        ])->assertRedirect()->assertSessionHas('sukses');

        // Duplikat pengajuan aktif ditolak
        $this->actingAs($bk)->post('/bk/pengembalian', [
            'siswa_id' => $siswaId,
            'tanggal_pengajuan' => '2026-12-15',
            'jenis' => 'Pembinaan',
            'alasan' => 'Duplikat',
        ])->assertRedirect()->assertSessionHas('error');

        // Lampiran (harus tepat 1 induk)
        $file = UploadedFile::fake()->create('bukti.pdf', 100, 'application/pdf');
        $this->actingAs($bk)->post('/bk/lampiran', [
            'pemanggilan_id' => $pemanggilanId,
            'pendampingan_id' => $pendampinganId,
            'file' => $file,
        ])->assertRedirect()->assertSessionHas('error');

        $this->actingAs($bk)->post('/bk/lampiran', [
            'pemanggilan_id' => $pemanggilanId,
            'file' => UploadedFile::fake()->create('bukti2.pdf', 100, 'application/pdf'),
        ])->assertRedirect()->assertSessionHas('sukses');
    }
}
