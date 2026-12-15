<?php

namespace App\Http\Controllers\Guru;

use App\Http\Controllers\Controller;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;
use stdClass;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

/**
 * API JSON Absensi Guru (absen masuk/pulang dengan foto), aturan sama dengan
 * `/api/learning/absensi-guru` sistem lama, dipasang di `/guru/absensi-guru/*`.
 *
 * - Tanggal dan jam dihitung dalam WIB (Asia/Jakarta). Absensi hanya Senin–Jumat.
 * - Absen masuk lewat 07.30 WIB ditolak dengan `canForceLate: true`; bila guru memilih
 *   "Kirim Terlambat" (`force_terlambat`), tercatat dengan status `terlambat`.
 * - Satu baris per guru per tanggal. Absen pulang mengisi jam_keluar dan foto_pulang.
 * - Foto disimpan di disk privat dan hanya bisa dibuka lewat `/guru/absensi-guru/foto/*`
 *   oleh pemiliknya (foto lama base64 atau `/storage/...` tetap dibaca).
 */
final class AbsensiGuruApiController extends Controller
{
    public const ZONA = 'Asia/Jakarta';

    private const BATAS_MASUK = '07:30:00';

    private const MAKS_FOTO = 5 * 1024 * 1024;

    private const JENIS_FOTO = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];

    /** GET /guru/absensi-guru/data?tahun_ajaran_id= — riwayat absensi guru yang login. */
    public function riwayat(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $hariIni = self::sekarang()->toDateString();

        $data = [];
        if ($user->guru_id !== null) {
            $q = DB::table('absensi_guru')->where('guru_id', $user->guru_id);

            $taId = $request->query('tahun_ajaran_id');
            if (is_string($taId) && $taId !== '') {
                $ta = Str::isUuid($taId) ? DB::table('tahun_ajaran')->where('id', $taId)->first() : null;
                if ($ta === null) {
                    $this->gagal(404, 'Tahun ajaran tidak ditemukan');
                }
                if ($ta->tanggal_mulai !== null) {
                    $q->where('tanggal', '>=', $ta->tanggal_mulai);
                }
                if ($ta->tanggal_selesai !== null) {
                    $q->where('tanggal', '<=', $ta->tanggal_selesai);
                }
            }

            $data = $q->orderByDesc('tanggal')->orderByDesc('jam_masuk')->get()
                ->map(fn (stdClass $r): array => $this->bentuk($r))
                ->values()->all();
        }

        return $this->ok('Riwayat absensi guru', ['hari_ini' => $hariIni, 'riwayat' => $data]);
    }

    /** POST /guru/absensi-guru/data (multipart: jenis, foto, keterangan, force_terlambat). */
    public function simpan(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        if ($user->guru_id === null) {
            $this->gagal(400, 'Akun ini belum terhubung ke data guru.');
        }

        $jenis = $request->input('jenis', 'Masuk');
        if (! in_array($jenis, ['Masuk', 'Pulang'], true)) {
            $this->gagal(400, 'Jenis absensi harus Masuk atau Pulang');
        }

        $foto = $request->file('foto');
        if (! $foto instanceof UploadedFile) {
            $this->gagal(400, 'Foto absensi wajib diunggah.');
        }
        $mime = $foto->isValid() ? $foto->getMimeType() : null;
        if (! is_string($mime) || ! isset(self::JENIS_FOTO[$mime]) || $foto->getSize() > self::MAKS_FOTO) {
            $this->gagal(400, 'Foto harus berupa gambar JPG, PNG, atau WEBP maksimal 5 MB');
        }

        $isian = $request->input('keterangan');
        $keterangan = trim(is_string($isian) ? $isian : '');
        if (mb_strlen($keterangan) > 500) {
            $this->gagal(400, 'Keterangan paling banyak 500 karakter');
        }

        $sekarang = self::sekarang();
        if ($sekarang->isWeekend()) {
            $this->gagal(400, 'Absensi hanya dibuka Senin sampai Jumat');
        }

        $terlambat = filter_var($request->input('force_terlambat', false), FILTER_VALIDATE_BOOLEAN);
        if ($jenis === 'Masuk' && $sekarang->format('H:i:s') > self::BATAS_MASUK && ! $terlambat) {
            throw new HttpResponseException(response()->json([
                'success' => false,
                'canForceLate' => true,
                'message' => 'Absensi masuk sudah ditutup. Batas absensi pukul 07.30 WIB',
                'data' => null,
            ], 400));
        }

        $tanggal = $sekarang->toDateString();
        $ada = DB::table('absensi_guru')->where('guru_id', $user->guru_id)->where('tanggal', $tanggal)->first();
        $waktu = $sekarang->utc()->toIso8601String();

        if ($jenis === 'Pulang') {
            if ($ada === null) {
                $this->gagal(400, 'Anda belum melakukan absensi masuk hari ini');
            }
            if ($ada->jam_keluar !== null) {
                $this->gagal(409, 'Anda sudah melakukan absensi pulang pada tanggal ini');
            }
            DB::table('absensi_guru')->where('id', $ada->id)->update([
                'jam_keluar' => $waktu,
                'foto_pulang' => $this->simpanFoto($foto, $mime),
                'keterangan' => $keterangan !== '' ? $keterangan : $ada->keterangan,
            ]);

            return $this->ok('Absensi pulang berhasil dicatat', $this->bentukId(self::teks($ada->id)));
        }

        if ($ada !== null) {
            $this->gagal(409, 'Anda sudah melakukan absensi masuk pada tanggal ini');
        }

        // Indeks unik (guru_id, tanggal) menolak kiriman ganda yang datang bersamaan.
        $id = (string) Str::uuid();
        DB::table('absensi_guru')->insert([
            'id' => $id,
            'guru_id' => $user->guru_id,
            'tanggal' => $tanggal,
            'jam_masuk' => $waktu,
            'foto' => $this->simpanFoto($foto, $mime),
            'status' => $terlambat ? 'terlambat' : 'hadir',
            'keterangan' => $keterangan !== '' ? $keterangan : null,
        ]);

        return $this->ok($terlambat ? 'Absensi terlambat berhasil dicatat' : 'Absensi guru berhasil dicatat', $this->bentukId($id), 201);
    }

    /** GET /guru/absensi-guru/foto/{id}/{jenis} — foto masuk/pulang milik guru yang login. */
    public function foto(Request $request, string $id, string $jenis): Response|BinaryFileResponse
    {
        /** @var User $user */
        $user = $request->user();
        $r = Str::isUuid($id) && in_array($jenis, ['masuk', 'pulang'], true)
            ? DB::table('absensi_guru')
                ->where('id', $id)
                ->when($user->guru_id !== null, static fn (Builder $q): Builder => $q->where('guru_id', $user->guru_id))
                ->first()
            : null;
        $nilai = $r === null ? '' : self::teks($jenis === 'masuk' ? $r->foto : $r->foto_pulang);

        // Foto lama dari sistem Node tersimpan sebagai data URL base64.
        if (preg_match('#^data:(image/[a-z+]+);base64,(.+)$#s', $nilai, $m) === 1) {
            $isi = base64_decode($m[2], true);
            if ($isi !== false) {
                return response($isi, 200, ['Content-Type' => $m[1], 'Cache-Control' => 'private, max-age=86400']);
            }
        }

        [$disk, $path] = str_starts_with($nilai, '/storage/') ? ['public', substr($nilai, 9)] : ['local', $nilai];
        if ($path === '' || ! Storage::disk($disk)->exists($path)) {
            $this->gagal(404, 'Foto tidak ditemukan');
        }

        return response()->file(Storage::disk($disk)->path($path), ['Cache-Control' => 'private, max-age=86400']);
    }

    // ─── Bantuan ──────────────────────────────────────────────────────

    /** Waktu sekarang di WIB. Terpisah supaya tes bisa membekukan waktu dengan Carbon::setTestNow. */
    private static function sekarang(): CarbonImmutable
    {
        return CarbonImmutable::now(self::ZONA);
    }

    private function simpanFoto(UploadedFile $foto, string $mime): string
    {
        $path = $foto->storeAs('absensi-guru', Str::uuid().'.'.self::JENIS_FOTO[$mime], 'local');

        return is_string($path) ? $path : throw new RuntimeException('Foto absensi gagal disimpan');
    }

    /** @return array<string, mixed> */
    private function bentukId(string $id): array
    {
        $r = DB::table('absensi_guru')->where('id', $id)->first();

        return $r === null ? [] : $this->bentuk($r);
    }

    /**
     * @return array{id: string, tanggal: string, jam_masuk: string|null, jam_keluar: string|null, status: string, keterangan: string|null, foto_url: string|null, foto_pulang_url: string|null}
     */
    private function bentuk(stdClass $r): array
    {
        $id = self::teks($r->id);

        return [
            'id' => $id,
            'tanggal' => substr(self::teks($r->tanggal), 0, 10),
            'jam_masuk' => self::waktu($r->jam_masuk),
            'jam_keluar' => self::waktu($r->jam_keluar),
            'status' => self::teks($r->status),
            'keterangan' => $r->keterangan === null ? null : self::teks($r->keterangan),
            'foto_url' => self::teks($r->foto) === '' ? null : "/guru/absensi-guru/foto/{$id}/masuk",
            'foto_pulang_url' => self::teks($r->foto_pulang) === '' ? null : "/guru/absensi-guru/foto/{$id}/pulang",
        ];
    }

    /** Waktu dari database sebagai ISO 8601 (UTC), diformat ke WIB oleh halaman. */
    private static function waktu(mixed $nilai): ?string
    {
        return is_string($nilai) && $nilai !== '' ? CarbonImmutable::parse($nilai)->utc()->toIso8601String() : null;
    }

    private static function teks(mixed $nilai): string
    {
        return is_scalar($nilai) ? (string) $nilai : '';
    }

    private function ok(string $pesan, mixed $data, int $status = 200): JsonResponse
    {
        return response()->json(['success' => true, 'message' => $pesan, 'data' => $data], $status);
    }

    private function gagal(int $status, string $pesan): never
    {
        throw new HttpResponseException(response()->json(['success' => false, 'message' => $pesan, 'data' => null], $status));
    }
}
