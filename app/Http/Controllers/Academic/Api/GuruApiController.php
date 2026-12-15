<?php

namespace App\Http\Controllers\Academic\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use stdClass;

/**
 * Data guru (port `guruDataController.js`) beserta akun login dan hak aksesnya (K-30: banyak peran).
 *
 * Kolom "Mata Pelajaran" diambil dari menu Mata Pelajaran (pengampu tahun aktif), bukan teks bebas,
 * seperti halaman lama. Guru dan akunnya disimpan dalam satu transaksi.
 */
final class GuruApiController extends Controller
{
    use MasterTu;

    public function index(): JsonResponse
    {
        $tahunId = $this->tahunAktifId();
        $mapel = [];
        $baris = DB::table('pengampu')
            ->join('mata_pelajaran as m', 'm.id', '=', 'pengampu.mapel_id')
            ->join('kelas_tahun_ajaran as kta', 'kta.id', '=', 'pengampu.kelas_tahun_ajaran_id')
            ->join('kelas', 'kelas.id', '=', 'kta.kelas_id')
            ->where('kta.tahun_ajaran_id', $tahunId)
            ->orderBy('m.nama_mapel')->orderBy('kelas.nama_kelas')
            ->get(['pengampu.guru_id', 'm.nama_mapel', 'kelas.nama_kelas']);
        foreach ($baris as $b) {
            $mapel[self::teks($b->guru_id)][] = self::teks($b->nama_mapel).' ('.self::teks($b->nama_kelas).')';
        }

        $akun = [];
        foreach (User::query()->whereNotNull('guru_id')->orderBy('username')->get() as $u) {
            $akun[self::teks($u->guru_id)] ??= ['id' => $u->id, 'username' => $u->username, 'roles' => $u->peran()];
        }

        $data = DB::table('guru')
            ->select(['id', 'nip', 'nama_lengkap', 'email', 'no_telepon', 'jabatan'])
            ->orderBy('nama_lengkap')
            ->get()
            ->map(static fn (stdClass $g): array => [
                ...(array) $g,
                'akun' => $akun[self::teks($g->id)] ?? null,
                'mapel' => $mapel[self::teks($g->id)] ?? [],
            ]);

        return $this->ok('Daftar guru', $data);
    }

    /** Daftar hak akses (peran) untuk kotak centang di form guru. */
    public function peran(): JsonResponse
    {
        return $this->ok('Daftar hak akses', DB::table('roles')->select(['nama', 'label'])->orderBy('label')->get());
    }

    public function simpan(Request $request): JsonResponse
    {
        $data = $this->isian($request);
        $akun = $request->boolean('akun.buat') ? $this->isianAkunBaru($request) : null;
        $id = (string) Str::uuid();
        $this->transaksi(function () use ($request, $id, $data, $akun): void {
            $waktu = self::sekarang();
            DB::table('guru')->insert(['id' => $id, ...$data, 'created_at' => $waktu, 'updated_at' => $waktu]);
            if ($akun !== null) {
                $this->buatAkun($request, $id, $data, $akun);
            }
        }, 'NIP atau username sudah terdaftar');

        return $this->ok($akun !== null ? "Guru baru dan akun login \"{$akun['username']}\" berhasil dibuat" : 'Guru baru berhasil ditambahkan', ['id' => $id, ...$data], 201);
    }

    public function ubah(Request $request, string $id): JsonResponse
    {
        $this->cari('guru', $id, 'Data guru tidak ditemukan');
        $data = $this->isian($request, $id);
        $akunLama = User::query()->where('guru_id', $id)->orderBy('username')->first();
        $buatAkun = $akunLama === null && $request->boolean('akun.buat') ? $this->isianAkunBaru($request) : null;
        $roleIds = $akunLama !== null && is_array($request->input('akun')) ? $this->idPeran($request) : null;
        $password = $akunLama !== null ? self::teksAtauNull($request->input('akun.password')) : null;
        if ($password !== null && mb_strlen($password) < 8) {
            $this->gagal(400, 'Password minimal 8 karakter');
        }
        if ($akunLama !== null && $roleIds !== null) {
            $bentrok = User::query()->where('guru_id', $id)->where('role_id', $roleIds[0])->where('id', '!=', $akunLama->id)->exists();
            if ($bentrok) {
                $this->gagal(409, 'Peran utama itu sudah dipakai akun lain milik guru yang sama');
            }
        }

        $this->transaksi(function () use ($request, $id, $data, $akunLama, $buatAkun, $roleIds, $password): void {
            DB::table('guru')->where('id', $id)->update([...$data, 'updated_at' => self::sekarang()]);
            if ($akunLama !== null) {
                $akunLama->forceFill(['nama_lengkap' => $data['nama_lengkap'], 'email' => $data['email']]);
                if ($password !== null) {
                    $akunLama->forceFill(['password_hash' => Hash::make($password), 'harus_ganti_password' => true, 'password_updated_at' => now()]);
                }
                $akunLama->save();
                if ($roleIds !== null) {
                    $akunLama->aturPeran($roleIds);
                }
            } elseif ($buatAkun !== null) {
                $this->buatAkun($request, $id, $data, $buatAkun);
            }
        }, 'NIP atau username sudah terdaftar');

        $pesan = match (true) {
            $password !== null => 'Data guru diperbarui. Password direset, guru wajib menggantinya saat masuk berikutnya.',
            $buatAkun !== null => "Data guru diperbarui dan akun login \"{$buatAkun['username']}\" dibuat",
            default => 'Data guru berhasil diperbarui',
        };

        return $this->ok($pesan, ['id' => $id, ...$data]);
    }

    public function hapus(string $id): JsonResponse
    {
        $this->cari('guru', $id, 'Data guru tidak ditemukan');
        $this->pastikanTidakDipakai('guru', [$id], 'Guru masih terhubung dengan akun login, mata pelajaran, jadwal, atau data lain sehingga tidak bisa dihapus');
        DB::table('guru')->where('id', $id)->delete();

        return $this->ok('Data guru berhasil dihapus', null);
    }

    /**
     * @param  array{nip: ?string, nama_lengkap: string, email: ?string, no_telepon: ?string}  $guru
     * @param  array{username: string, password: string, role_ids: non-empty-list<string>}  $akun
     */
    private function buatAkun(Request $request, string $guruId, array $guru, array $akun): void
    {
        /** @var User $pembuat */
        $pembuat = $request->user();
        $user = (new User)->forceFill([
            'id' => (string) Str::uuid(),
            'username' => $akun['username'],
            'nama_lengkap' => $guru['nama_lengkap'],
            'email' => $guru['email'],
            'password_hash' => Hash::make($akun['password']),
            'role_id' => $akun['role_ids'][0],
            'guru_id' => $guruId,
            'dibuat_oleh' => $pembuat->id,
            'is_aktif' => true,
            'harus_ganti_password' => true,
            'password_updated_at' => now(),
        ]);
        $user->save();
        $user->aturPeran($akun['role_ids']);
    }

    /** @return array{username: string, password: string, role_ids: non-empty-list<string>} */
    private function isianAkunBaru(Request $request): array
    {
        $username = mb_strtolower($this->wajib($request, 'akun.username', 'Username wajib diisi', 50, 'Username maksimal 50 karakter'));
        if (DB::table('users')->where('username', $username)->exists()) {
            $this->gagal(409, 'Username sudah dipakai');
        }
        $password = self::teks($request->input('akun.password'));
        if (mb_strlen($password) < 8) {
            $this->gagal(400, 'Password minimal 8 karakter');
        }

        return ['username' => $username, 'password' => $password, 'role_ids' => $this->idPeran($request)];
    }

    /**
     * Nama peran dari form (urutan dipertahankan; yang pertama jadi peran utama) diubah ke id.
     *
     * @return non-empty-list<string>
     */
    private function idPeran(Request $request): array
    {
        $nama = $request->input('akun.roles');
        $nama = array_values(array_unique(array_filter(is_array($nama) ? $nama : [], 'is_string')));
        if ($nama === []) {
            $this->gagal(400, 'Pilih minimal satu hak akses');
        }
        $peta = DB::table('roles')->whereIn('nama', $nama)->pluck('id', 'nama');

        return array_map(fn (string $n): string => self::teksAtauNull($peta->get($n)) ?? $this->gagal(400, "Hak akses \"{$n}\" tidak dikenal"), $nama);
    }

    /** @return array{nip: ?string, nama_lengkap: string, email: ?string, no_telepon: ?string} */
    private function isian(Request $request, ?string $id = null): array
    {
        $nip = $this->opsional($request, 'nip', 30, 'NIP maksimal 30 karakter');
        if ($nip !== null && DB::table('guru')->where('nip', $nip)->where('id', '!=', $id ?? '00000000-0000-0000-0000-000000000000')->exists()) {
            $this->gagal(400, $id === null ? 'NIP sudah terdaftar' : 'NIP sudah dipakai guru lain');
        }
        $email = $this->opsional($request, 'email', 150, 'Email maksimal 150 karakter');
        if ($email !== null && filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
            $this->gagal(400, 'Format email tidak valid');
        }

        return [
            'nip' => $nip,
            'nama_lengkap' => $this->wajib($request, 'nama_lengkap', 'Nama lengkap wajib diisi', 150, 'Nama lengkap maksimal 150 karakter'),
            'email' => $email,
            'no_telepon' => $this->opsional($request, 'no_telepon', 20, 'No. telepon maksimal 20 karakter'),
        ];
    }
}
