<?php

namespace Tests\Feature\Http\Api;

use App\Infrastructure\Auth\ApiTokenService;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

final class TcApiComplianceTest extends TestCase
{
    use DatabaseTransactions;

    private function buatUser(string $roleNama, ?string $guruId = null, ?string $customPasswordHash = null): User
    {
        $role = Role::firstOrCreate(['nama' => $roleNama], ['label' => ucfirst($roleNama)]);
        $user = new User;
        $user->forceFill([
            'id' => (string) Str::uuid(),
            'username' => 'api.'.$roleNama.'.'.Str::random(6),
            'nama_lengkap' => 'API '.$roleNama,
            'password_hash' => $customPasswordHash ?? bcrypt('Sigumpar#2026'),
            'role_id' => $role->id,
            'guru_id' => $guruId,
            'is_aktif' => true,
            'harus_ganti_password' => false,
        ]);
        $user->save();

        return $user;
    }

    private function tokenUntuk(User $user): string
    {
        return app(ApiTokenService::class)->buatToken($user->id);
    }

    public function test_api_token_service_dan_bearer_middleware(): void
    {
        $svc = app(ApiTokenService::class);
        $this->assertNull($svc->verifikasiUserId('bukan-jwt'));
        $this->assertNull($svc->verifikasiUserId('a.b.c'));

        // Token valid signature tapi payload bukan JSON array
        $hdr = rtrim(strtr(base64_encode('{"alg":"HS256"}'), '+/', '-_'), '=');
        $badPayload = rtrim(strtr(base64_encode('not-json'), '+/', '-_'), '=');
        $key = is_string(config('app.key')) && config('app.key') !== '' ? config('app.key') : 'smkn1-sigumpar-api-key';
        $sig = rtrim(strtr(base64_encode(hash_hmac('sha256', $hdr.'.'.$badPayload, $key, true)), '+/', '-_'), '=');
        $this->assertNull($svc->verifikasiUserId($hdr.'.'.$badPayload.'.'.$sig));

        // Token expired
        $expPayload = rtrim(strtr(base64_encode((string) json_encode(['sub' => (string) Str::uuid(), 'exp' => time() - 60])), '+/', '-_'), '=');
        $expSig = rtrim(strtr(base64_encode(hash_hmac('sha256', $hdr.'.'.$expPayload, $key, true)), '+/', '-_'), '=');
        $this->assertNull($svc->verifikasiUserId($hdr.'.'.$expPayload.'.'.$expSig));

        // TC-API-07: Tanpa token -> 401
        $this->getJson('/api/student/nilai/pengampu/123?semester=ganjil')->assertStatus(401);
        $this->withToken('invalid.token.here')->getJson('/api/student/nilai/pengampu')->assertStatus(401);

        // User tidak ada di DB -> 401
        $ghostToken = $svc->buatToken((string) Str::uuid());
        $this->withToken($ghostToken)->getJson('/api/student/nilai/pengampu')->assertStatus(401);
    }

    public function test_tc_api_01_sampai_03_login(): void
    {
        $guru = $this->buatUser('guru-mapel');

        // TC-API-01
        $this->postJson('/api/auth/login', ['username' => $guru->username, 'password' => 'Sigumpar#2026'])
            ->assertOk()
            ->assertJsonStructure(['success', 'access_token', 'expires_in', 'harus_ganti_password']);

        // TC-API-02 & TC-API-03
        $this->postJson('/api/auth/login', ['username' => $guru->username, 'password' => 'SalahSekali-123'])
            ->assertStatus(401)
            ->assertJson(['message' => 'Username atau password salah']);

        $this->postJson('/api/auth/login', ['username' => '', 'password' => 'apa-saja'])
            ->assertStatus(401);
    }

    public function test_tc_api_nilai_dan_otorisasi_tc_05_18(): void
    {
        $guruId = (string) Str::uuid();
        DB::table('guru')->insert(['id' => $guruId, 'nama_lengkap' => 'Guru API', 'created_at' => now(), 'updated_at' => now()]);
        $guruLainId = (string) Str::uuid();
        DB::table('guru')->insert(['id' => $guruLainId, 'nama_lengkap' => 'Guru Lain', 'created_at' => now(), 'updated_at' => now()]);

        $guru = $this->buatUser('guru-mapel', $guruId);
        $bk = $this->buatUser('bk');

        $taId = (string) Str::uuid();
        DB::table('tahun_ajaran')->insert(['id' => $taId, 'label' => '2026/2027 API', 'is_active' => true]);
        $kelasId = (string) Str::uuid();
        DB::table('kelas')->insert(['id' => $kelasId, 'nama_kelas' => 'X API 1', 'tingkat' => 'X']);
        $rombelId = (string) Str::uuid();
        DB::table('kelas_tahun_ajaran')->insert(['id' => $rombelId, 'kelas_id' => $kelasId, 'tahun_ajaran_id' => $taId]);
        $mapelId = (string) Str::uuid();
        DB::table('mata_pelajaran')->insert(['id' => $mapelId, 'kode' => 'API', 'nama_mapel' => 'API Test', 'kkm' => 75]);
        $mapelId2 = (string) Str::uuid();
        DB::table('mata_pelajaran')->insert(['id' => $mapelId2, 'kode' => 'API2', 'nama_mapel' => 'API Test 2', 'kkm' => 75]);
        $pengampuId = (string) Str::uuid();
        DB::table('pengampu')->insert(['id' => $pengampuId, 'mapel_id' => $mapelId, 'kelas_tahun_ajaran_id' => $rombelId, 'guru_id' => $guruId]);
        $pengampuLainId = (string) Str::uuid();
        DB::table('pengampu')->insert(['id' => $pengampuLainId, 'mapel_id' => $mapelId2, 'kelas_tahun_ajaran_id' => $rombelId, 'guru_id' => $guruLainId]);

        $siswaId = (string) Str::uuid();
        DB::table('siswa')->insert(['id' => $siswaId, 'nisn' => '888001', 'nama_lengkap' => 'Siswa API', 'created_at' => now(), 'updated_at' => now()]);
        DB::table('siswa_kelas_tahun_ajaran')->insert(['id' => (string) Str::uuid(), 'siswa_id' => $siswaId, 'kelas_tahun_ajaran_id' => $rombelId, 'status' => 'aktif']);

        $tokenGuru = $this->tokenUntuk($guru);
        $tokenBk = $this->tokenUntuk($bk);

        // Non guru -> 403 (TC-05-18a)
        $this->withToken($tokenBk)->getJson('/api/student/nilai/pengampu')->assertStatus(403);
        $this->withToken($tokenBk)->getJson("/api/student/nilai/pengampu/{$pengampuId}?semester=ganjil")->assertStatus(403);
        $this->withToken($tokenBk)->putJson("/api/student/nilai/pengampu/{$pengampuId}", ['semester' => 'ganjil', 'nilai' => []])->assertStatus(403);
        $this->withToken($tokenBk)->putJson("/api/student/nilai/pengampu/{$pengampuId}/bobot", [])->assertStatus(403);

        // TC-API-04 & TC-API-05 & TC-API-06
        $this->withToken($tokenGuru)->getJson('/api/student/nilai/pengampu')->assertOk();
        $this->withToken($tokenGuru)->getJson("/api/student/nilai/pengampu/{$pengampuId}")->assertStatus(400);
        $this->withToken($tokenGuru)->getJson('/api/student/nilai/pengampu/bukan-uuid?semester=ganjil')->assertStatus(404);
        $this->withToken($tokenGuru)->getJson("/api/student/nilai/pengampu/{$pengampuId}?semester=ganjil")->assertOk();

        // TC-05-18b: bukan pengampunya -> 404
        $this->withToken($tokenGuru)->putJson("/api/student/nilai/pengampu/{$pengampuLainId}", ['semester' => 'ganjil', 'nilai' => []])->assertStatus(404);
        $this->withToken($tokenGuru)->putJson("/api/student/nilai/pengampu/{$pengampuLainId}/bobot", [])->assertStatus(404);

        // Validasi simpanNilai
        $this->withToken($tokenGuru)->putJson("/api/student/nilai/pengampu/{$pengampuId}", ['nilai' => []])->assertStatus(400);
        $this->withToken($tokenGuru)->putJson("/api/student/nilai/pengampu/{$pengampuId}", ['semester' => 'ganjil'])->assertStatus(400);
        $this->withToken($tokenGuru)->putJson("/api/student/nilai/pengampu/{$pengampuId}", ['semester' => 'ganjil', 'nilai' => [['uts' => 50]]])->assertStatus(400);

        // TC-API-10, 11, 12
        $this->withToken($tokenGuru)->putJson("/api/student/nilai/pengampu/{$pengampuId}", [
            'semester' => 'ganjil',
            'nilai' => [['siswa_id' => $siswaId, 'uts' => 100.01]],
        ])->assertStatus(400);
        $this->withToken($tokenGuru)->putJson("/api/student/nilai/pengampu/{$pengampuId}", [
            'semester' => 'ganjil',
            'nilai' => [['siswa_id' => $siswaId, 'uts' => -1]],
        ])->assertStatus(400);
        $this->withToken($tokenGuru)->putJson("/api/student/nilai/pengampu/{$pengampuId}", [
            'semester' => 'ganjil',
            'nilai' => [['siswa_id' => $siswaId, 'predikat_perilaku' => 'F']],
        ])->assertStatus(400);

        // TC-API-08 & TC-API-09 (100 dan 0)
        $this->withToken($tokenGuru)->putJson("/api/student/nilai/pengampu/{$pengampuId}", [
            'semester' => 'ganjil',
            'nilai' => [['siswa_id' => $siswaId, 'uts' => 100]],
        ])->assertOk();
        $this->withToken($tokenGuru)->putJson("/api/student/nilai/pengampu/{$pengampuId}", [
            'semester' => 'ganjil',
            'nilai' => [['siswa_id' => $siswaId, 'uts' => 0]],
        ])->assertOk();

        // TC-API-13: bobot 95 -> 400, lalu 100 -> 200 (insert & update)
        $bobotBad = [
            'semester' => 'ganjil',
            'bobot_harian' => 10,
            'bobot_tugas' => 15,
            'bobot_kuis' => 10,
            'bobot_uts' => 20,
            'bobot_uas' => 20,
            'bobot_praktik' => 10,
            'bobot_perilaku' => 10,
        ];
        $this->withToken($tokenGuru)->putJson("/api/student/nilai/pengampu/{$pengampuId}/bobot", $bobotBad)->assertStatus(400);
        $bobotOk = [...$bobotBad, 'semester' => 'invalid', 'bobot_harian' => 15];
        $this->withToken($tokenGuru)->putJson("/api/student/nilai/pengampu/{$pengampuId}/bobot", $bobotOk)->assertOk();
        $this->withToken($tokenGuru)->putJson("/api/student/nilai/pengampu/{$pengampuId}/bobot", $bobotOk)->assertOk();
    }

    public function test_tc_api_bk_dan_vocational(): void
    {
        $bk = $this->buatUser('bk');
        $walas = $this->buatUser('wali-kelas');
        $waka = $this->buatUser('waka-sekolah');
        $kepsek = $this->buatUser('kepala-sekolah');
        $vokasi = $this->buatUser('vokasi');
        $guru = $this->buatUser('guru-mapel');

        $tokenBk = $this->tokenUntuk($bk);
        $tokenWalas = $this->tokenUntuk($walas);
        $tokenWaka = $this->tokenUntuk($waka);
        $tokenKepsek = $this->tokenUntuk($kepsek);
        $tokenVokasi = $this->tokenUntuk($vokasi);
        $tokenGuru = $this->tokenUntuk($guru);

        $siswaId = (string) Str::uuid();
        DB::table('siswa')->insert(['id' => $siswaId, 'nisn' => '888002', 'nama_lengkap' => 'Andi API', 'created_at' => now(), 'updated_at' => now()]);

        // TC-BK-06a, TC-01-01a, TC-02-01a, TC-03-01a, TC-08-06a
        $this->withToken($tokenWalas)->getJson('/api/student/bk/siswa?cari=a')->assertStatus(403);
        $this->withToken($tokenWalas)->getJson('/api/student/bk/pemanggilan')->assertStatus(403);
        $this->withToken($tokenWalas)->getJson('/api/student/bk/pemanggilan/x')->assertStatus(403);
        $this->withToken($tokenWalas)->putJson('/api/student/bk/pemanggilan/x', [])->assertStatus(403);
        $this->withToken($tokenWalas)->postJson('/api/student/bk/pemanggilan', [])->assertStatus(403);
        $this->withToken($tokenKepsek)->postJson('/api/student/bk/pemanggilan', [])->assertStatus(403);
        $this->withToken($tokenWalas)->getJson('/api/student/bk/pendampingan')->assertStatus(403);
        $this->withToken($tokenWalas)->postJson('/api/student/bk/pendampingan', [])->assertStatus(403);
        $this->withToken($tokenWalas)->putJson('/api/student/bk/pendampingan/x', [])->assertStatus(403);
        $this->withToken($tokenWalas)->getJson('/api/student/bk/pengembalian')->assertStatus(403);
        $this->withToken($tokenKepsek)->postJson('/api/student/bk/pengembalian', [])->assertStatus(403);
        $this->withToken($tokenWalas)->postJson('/api/student/bk/pengembalian', [])->assertStatus(403);
        $this->withToken($tokenWalas)->postJson('/api/student/bk/pengembalian/x/selesai')->assertStatus(403);
        $this->withToken($tokenWalas)->getJson('/api/student/bk/lampiran/x')->assertStatus(403);
        $this->withToken($tokenWalas)->getJson('/api/student/bk/surat')->assertStatus(403);
        $this->withToken($tokenKepsek)->getJson('/api/student/bk/surat/pratinjau')->assertStatus(403);
        $this->withToken($tokenKepsek)->postJson('/api/student/bk/surat', [])->assertStatus(403);

        // TC-API-14, TC-API-15, TC-API-16
        $this->withToken($tokenBk)->getJson('/api/student/bk/siswa?cari=a')->assertOk();
        $this->withToken($tokenBk)->getJson('/api/student/bk/pemanggilan')->assertOk();
        $this->withToken($tokenBk)->getJson('/api/student/bk/pemanggilan/bukan-uuid')->assertStatus(404);
        $this->withToken($tokenBk)->postJson('/api/student/bk/pemanggilan', ['kategori' => 'olahraga'])->assertStatus(400);
        $this->withToken($tokenBk)->postJson('/api/student/bk/pemanggilan', ['kategori' => 'kedisiplinan'])->assertStatus(400);

        $pmRes = $this->withToken($tokenBk)->postJson('/api/student/bk/pemanggilan', [
            'siswa_id' => $siswaId,
            'tanggal_panggilan' => '2026-12-20',
            'kategori' => 'kedisiplinan',
            'alasan' => 'Terlambat',
        ])->assertStatus(201);
        $pmId = (string) $pmRes->json('data.id');

        $this->withToken($tokenBk)->getJson("/api/student/bk/pemanggilan/{$pmId}")->assertOk();
        // TC-01-05b: dijadwalkan -> selesai => 409, lalu dijadwalkan -> dijadwal_ulang => 200
        $this->withToken($tokenBk)->putJson("/api/student/bk/pemanggilan/{$pmId}", ['status' => 'selesai'])->assertStatus(409);
        $this->withToken($tokenBk)->putJson("/api/student/bk/pemanggilan/{$pmId}", ['status' => 'dijadwal_ulang'])->assertOk();
        $this->withToken($tokenBk)->putJson('/api/student/bk/pemanggilan/bukan-uuid', [])->assertStatus(404);

        // TC-BK-01b: DELETE tidak ada -> 404/405
        $this->withToken($tokenBk)->deleteJson("/api/student/bk/pemanggilan/{$pmId}")->assertStatus(405);

        // Pendampingan & TC-02-06a
        $this->withToken($tokenBk)->getJson('/api/student/bk/pendampingan')->assertOk();
        $this->withToken($tokenBk)->postJson('/api/student/bk/pendampingan', [])->assertStatus(400);
        $pdRes = $this->withToken($tokenBk)->postJson('/api/student/bk/pendampingan', [
            'siswa_id' => $siswaId,
            'tanggal' => '2026-12-20',
            'topik' => 'Motivasi',
        ])->assertStatus(201);
        $pdId = (string) $pdRes->json('data.id');
        $this->withToken($tokenBk)->putJson("/api/student/bk/pendampingan/{$pdId}", ['topik' => 'Motivasi 2'])->assertOk();
        DB::table('pendampingan_ortu')->where('id', $pdId)->update(['status' => 'selesai']);
        $this->withToken($tokenBk)->putJson("/api/student/bk/pendampingan/{$pdId}", ['topik' => 'Terkunci'])->assertStatus(409);
        $this->withToken($tokenBk)->putJson('/api/student/bk/pendampingan/bukan-uuid', [])->assertStatus(404);

        // Pengembalian, Keputusan, Selesai, & Surat (TC-09-06a, TC-09-07a, TC-03-10a, TC-08-05a, TC-API-17, 18, 19)
        $this->withToken($tokenBk)->getJson('/api/student/bk/pengembalian')->assertOk();
        $this->withToken($tokenBk)->postJson('/api/student/bk/pengembalian', [])->assertStatus(400);
        $pgRes = $this->withToken($tokenBk)->postJson('/api/student/bk/pengembalian', [
            'siswa_id' => $siswaId,
            'alasan' => 'Pembinaan lanjut',
        ])->assertStatus(201);
        $pgId = (string) $pgRes->json('data.id');

        $this->withToken($tokenWaka)->postJson("/api/student/bk/pengembalian/{$pgId}/keputusan", [])->assertStatus(403);
        $this->withToken($tokenBk)->postJson("/api/student/bk/pengembalian/{$pgId}/keputusan", [])->assertStatus(403);
        $this->withToken($tokenKepsek)->postJson('/api/student/bk/pengembalian/bukan-uuid/keputusan', ['keputusan' => 'disetujui'])->assertStatus(404);
        $this->withToken($tokenKepsek)->postJson("/api/student/bk/pengembalian/{$pgId}/keputusan", ['keputusan' => 'ditolak'])->assertStatus(400);

        // Surat & selesai sebelum disetujui -> 409
        $this->withToken($tokenBk)->postJson('/api/student/bk/pengembalian/bukan-uuid/selesai')->assertStatus(404);
        $this->withToken($tokenBk)->postJson("/api/student/bk/pengembalian/{$pgId}/selesai")->assertStatus(409);
        $this->withToken($tokenBk)->postJson('/api/student/bk/surat', ['pengembalian_id' => $pgId])->assertStatus(409);

        // Setujui lalu putuskan ulang (409), selesaikan (200), dan terbitkan surat (201)
        $this->withToken($tokenKepsek)->postJson("/api/student/bk/pengembalian/{$pgId}/keputusan", ['keputusan' => 'disetujui'])->assertOk();
        $this->withToken($tokenKepsek)->postJson("/api/student/bk/pengembalian/{$pgId}/keputusan", ['keputusan' => 'ditolak', 'catatan_keputusan' => 'Telat'])->assertStatus(409);
        $this->withToken($tokenBk)->postJson("/api/student/bk/pengembalian/{$pgId}/selesai")->assertOk();

        $this->withToken($tokenBk)->getJson('/api/student/bk/surat')->assertOk();
        $this->withToken($tokenBk)->getJson('/api/student/bk/surat/pratinjau')->assertOk();
        $this->withToken($tokenBk)->postJson('/api/student/bk/surat', ['nomor_surat' => str_repeat('X', 61)])->assertStatus(400);
        $this->withToken($tokenBk)->postJson('/api/student/bk/surat', ['pengembalian_id' => $pgId, 'nomor_surat' => '001/BK/2026'])->assertStatus(201);

        // Lampiran
        $lampId = (string) Str::uuid();
        DB::table('lampiran_bk')->insert([
            'id' => $lampId,
            'pemanggilan_id' => $pmId,
            'file_path' => '/storage/bk-lampiran/bukti.pdf',
            'file_mime' => 'application/pdf',
            'diunggah_oleh' => $bk->id,
            'diunggah_pada' => now(),
        ]);
        $this->withToken($tokenBk)->getJson("/api/student/bk/lampiran/{$lampId}")->assertOk();
        $this->withToken($tokenBk)->getJson('/api/student/bk/lampiran/bukan-uuid')->assertStatus(404);

        // Vocational PKL perpindahan (TC-06-06a, TC-06-07b, TC-API-20)
        $this->withToken($tokenVokasi)->getJson('/api/vocational/pkl/perpindahan')->assertOk();
        $this->withToken($tokenKepsek)->getJson('/api/vocational/pkl/perpindahan')->assertOk();
        $this->withToken($tokenWaka)->getJson('/api/vocational/pkl/perpindahan')->assertOk();
        $this->withToken($tokenGuru)->getJson('/api/vocational/pkl/perpindahan')->assertStatus(403);

        $this->withToken($tokenKepsek)->postJson('/api/vocational/pkl/perpindahan', [])->assertStatus(403);
        $this->withToken($tokenVokasi)->postJson('/api/vocational/pkl/perpindahan', [])->assertStatus(400);
        $this->withToken($tokenVokasi)->postJson('/api/vocational/pkl/perpindahan', ['alasan' => 'Pindah', 'tanggal_pindah' => '2026-02-30'])->assertStatus(400);
        $this->withToken($tokenVokasi)->postJson('/api/vocational/pkl/perpindahan', ['alasan' => 'Pindah', 'tanggal_pindah' => '2026-12-20', 'disetujui_oleh' => 'guru'])->assertStatus(400);
        $this->withToken($tokenVokasi)->postJson('/api/vocational/pkl/perpindahan', ['alasan' => 'Pindah', 'tanggal_pindah' => '2026-12-20', 'disetujui_oleh' => 'koordinator_pkl'])->assertStatus(400);

        $taId = (string) Str::uuid();
        DB::table('tahun_ajaran')->insert(['id' => $taId, 'label' => '2026/2027 VOC', 'is_active' => true]);
        $pt1 = (string) Str::uuid();
        $pt2 = (string) Str::uuid();
        DB::table('perusahaan_pkl')->insert(['id' => $pt1, 'nama' => 'PT A']);
        DB::table('perusahaan_pkl')->insert(['id' => $pt2, 'nama' => 'PT B']);
        $penempatanId = (string) Str::uuid();
        DB::table('penempatan_pkl')->insert([
            'id' => $penempatanId,
            'siswa_id' => $siswaId,
            'perusahaan_id' => $pt1,
            'tahun_ajaran_id' => $taId,
            'tanggal_mulai' => '2026-12-01',
            'status' => 'aktif',
        ]);
        $this->withToken($tokenVokasi)->postJson('/api/vocational/pkl/perpindahan', [
            'penempatan_id' => $penempatanId,
            'perusahaan_tujuan_id' => $pt2,
            'tanggal_pindah' => '2026-12-20',
            'alasan' => 'Dekat rumah',
            'disetujui_oleh' => 'koordinator_pkl',
        ])->assertStatus(201);
    }
}
