<?php

namespace App\Http\Controllers\Pimpinan;

use App\Http\Controllers\Concerns\ApiJson;
use App\Http\Controllers\Controller;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use stdClass;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

/**
 * API baca untuk Kepala Sekolah dan Waka Sekolah (`/pimpinan/api/*`).
 *
 * Rekap kelas/nilai memakai WaliApiController (tanpa batas wali kelas lewat rute `pimpinan.*`);
 * di sini rekap absensi guru semua guru beserta foto absensinya (port `RekapAbsensiGuruPage` lama).
 */
final class PimpinanApiController extends Controller
{
    use ApiJson;

    private const STATUS_GURU = ['hadir', 'terlambat', 'izin', 'sakit', 'alpa'];

    /**
     * GET /pimpinan/api/absensi-guru?tanggal= | tanggal_mulai=&tanggal_akhir= &status= &tahun_ajaran_id=
     * Tanpa tanggal: semua tanggal di tahun ajaran terpilih (default tahun aktif).
     */
    public function absensiGuru(Request $request): JsonResponse
    {
        $ta = $this->tahunAjaran($request->query('tahun_ajaran_id'));
        $q = DB::table('absensi_guru as ag')
            ->join('guru as g', 'g.id', '=', 'ag.guru_id')
            ->select(['ag.id', 'ag.guru_id', 'g.nama_lengkap as nama_guru', 'ag.tanggal', 'ag.jam_masuk', 'ag.jam_keluar', 'ag.status', 'ag.keterangan', 'ag.foto', 'ag.foto_pulang'])
            ->selectRaw(
                '(SELECT string_agg(DISTINCT m.nama_mapel, \', \' ORDER BY m.nama_mapel) FROM pengampu p'
                .' JOIN mata_pelajaran m ON m.id = p.mapel_id'
                .' JOIN kelas_tahun_ajaran kta ON kta.id = p.kelas_tahun_ajaran_id'
                .' WHERE p.guru_id = ag.guru_id AND kta.tahun_ajaran_id = ?) as mata_pelajaran',
                [$ta->id],
            )
            ->orderByDesc('ag.tanggal')->orderBy('g.nama_lengkap');

        $tanggal = $this->tanggalOpsional($request, 'tanggal');
        if ($tanggal !== null) {
            $q->where('ag.tanggal', $tanggal);
        } else {
            $mulai = $this->tanggalOpsional($request, 'tanggal_mulai') ?? self::teksAtauNull($ta->tanggal_mulai);
            $akhir = $this->tanggalOpsional($request, 'tanggal_akhir') ?? self::teksAtauNull($ta->tanggal_selesai);
            if ($mulai !== null) {
                $q->where('ag.tanggal', '>=', substr($mulai, 0, 10));
            }
            if ($akhir !== null) {
                $q->where('ag.tanggal', '<=', substr($akhir, 0, 10));
            }
        }
        $status = self::teksAtauNull($request->query('status'));
        if ($status !== null) {
            if (! in_array($status, self::STATUS_GURU, true)) {
                $this->gagal(400, 'Status harus hadir, terlambat, izin, sakit, atau alpa');
            }
            $q->where('ag.status', $status);
        }

        return $this->ok('Rekap absensi guru', $q->get()->map(self::bentuk(...))->values());
    }

    /** GET /pimpinan/api/absensi-guru/{id}/foto/{jenis} — foto absen masuk/pulang guru mana pun. */
    public function fotoAbsensiGuru(string $id, string $jenis): Response|BinaryFileResponse
    {
        $r = Str::isUuid($id) && in_array($jenis, ['masuk', 'pulang'], true) ? DB::table('absensi_guru')->where('id', $id)->first() : null;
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

    /** @return array<string, string|null> */
    private static function bentuk(stdClass $r): array
    {
        $id = self::teks($r->id);

        return [
            'id' => $id,
            'guru_id' => self::teks($r->guru_id),
            'nama_guru' => self::teks($r->nama_guru),
            'mata_pelajaran' => self::teksAtauNull($r->mata_pelajaran),
            'tanggal' => substr(self::teks($r->tanggal), 0, 10),
            'jam_masuk' => self::waktu($r->jam_masuk),
            'jam_keluar' => self::waktu($r->jam_keluar),
            'status' => self::teks($r->status),
            'keterangan' => self::teksAtauNull($r->keterangan),
            'foto_url' => self::teks($r->foto) === '' ? null : "/pimpinan/api/absensi-guru/{$id}/foto/masuk",
            'foto_pulang_url' => self::teks($r->foto_pulang) === '' ? null : "/pimpinan/api/absensi-guru/{$id}/foto/pulang",
        ];
    }

    /** Waktu dari database sebagai ISO 8601 (UTC), diformat ke WIB oleh halaman (sama seperti API absensi guru). */
    private static function waktu(mixed $nilai): ?string
    {
        return is_string($nilai) && $nilai !== '' ? CarbonImmutable::parse($nilai)->utc()->toIso8601String() : null;
    }
}
