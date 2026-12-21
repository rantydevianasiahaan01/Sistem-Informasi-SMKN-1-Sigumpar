<?php

namespace App\Http\Controllers\Waka;

use App\Http\Controllers\Concerns\ApiJson;
use App\Http\Controllers\Concerns\DataRombel;
use App\Http\Controllers\Controller;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use stdClass;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * API JSON halaman monitoring Waka Sekolah `/waka/api/*` — data yang sama dengan halaman
 * monitoring Waka sistem lama (absensi guru, perangkat ajar, parenting), skema PDM v2.
 */
final class WakaApiController extends Controller
{
    use ApiJson;
    use DataRombel;

    private const ZONA = 'Asia/Jakarta';

    private const STATUS_REVIEW = ['disetujui', 'revisi', 'ditolak'];

    // ─── Absensi guru ─────────────────────────────────────────────────

    /** GET /waka/api/absensi-guru?tahun_ajaran_id=&tanggal= — kehadiran seluruh guru. */
    public function absensiGuru(Request $request): JsonResponse
    {
        $ta = $this->tahunAjaran($request->query('tahun_ajaran_id'));
        $tanggal = $this->tanggalOpsional($request, 'tanggal');

        // Mata pelajaran yang diampu guru pada tahun ajaran terpilih (absensi guru tidak per mapel).
        $q = DB::table('absensi_guru as ag')
            ->join('guru as g', 'g.id', '=', 'ag.guru_id')
            ->select(['ag.id', 'ag.tanggal', 'ag.jam_masuk', 'ag.jam_keluar', 'ag.status', 'ag.keterangan', 'ag.foto', 'g.nama_lengkap'])
            ->selectRaw(
                "(SELECT string_agg(DISTINCT m.nama_mapel, ', ') FROM pengampu p
                    JOIN mata_pelajaran m ON m.id = p.mapel_id
                    JOIN kelas_tahun_ajaran kta ON kta.id = p.kelas_tahun_ajaran_id
                  WHERE p.guru_id = ag.guru_id AND kta.tahun_ajaran_id = ?) as mapel",
                [$ta->id],
            );
        $this->dalamTahunAjaran($q, 'ag.tanggal', $ta);
        if ($tanggal !== null) {
            $q->where('ag.tanggal', $tanggal);
        }

        $data = $q->orderByDesc('ag.tanggal')->orderBy('g.nama_lengkap')->get()
            ->map(static fn (stdClass $r): array => [
                'id' => self::teks($r->id),
                'guru_nama' => self::teks($r->nama_lengkap),
                'mata_pelajaran' => self::teksAtauNull($r->mapel),
                'tanggal' => substr(self::teks($r->tanggal), 0, 10),
                'jam_masuk' => self::waktu($r->jam_masuk),
                'jam_keluar' => self::waktu($r->jam_keluar),
                'status' => self::teks($r->status),
                'keterangan' => self::teksAtauNull($r->keterangan),
                'foto_url' => self::teks($r->foto) === '' ? null : '/waka/api/absensi-guru/'.self::teks($r->id).'/foto',
            ])->values()->all();

        return $this->ok('Absensi guru', $data);
    }

    /** GET /waka/api/absensi-guru/{id}/foto — foto bukti absensi masuk. */
    public function fotoAbsensi(Request $request, string $id): Response
    {
        $nilai = self::teks($this->baris('absensi_guru', $id, 'Absensi guru tidak ditemukan')->foto);

        // Foto lama dari sistem Node tersimpan sebagai data URL base64.
        if (preg_match('#^data:(image/[a-z+]+);base64,(.+)$#s', $nilai, $m) === 1) {
            return response((string) base64_decode($m[2]), 200, ['Content-Type' => $m[1], 'Cache-Control' => 'private, max-age=86400']);
        }

        return $this->kirimBerkas($request, $nilai, null, self::mimeDari($nilai));
    }

    // ─── Perangkat ajar ───────────────────────────────────────────────

    /** GET /waka/api/perangkat?tahun_ajaran_id= — perangkat pembelajaran seluruh guru. */
    public function perangkat(Request $request): JsonResponse
    {
        $ta = $this->tahunAjaran($request->query('tahun_ajaran_id'));
        $q = $this->queryPerangkat();
        // Waktu unggah disimpan dalam UTC; batas tahun ajaran dihitung per hari WIB.
        if ($ta->tanggal_mulai !== null) {
            $q->where('pp.tanggal_upload', '>=', self::batasHari(self::teks($ta->tanggal_mulai), false));
        }
        if ($ta->tanggal_selesai !== null) {
            $q->where('pp.tanggal_upload', '<=', self::batasHari(self::teks($ta->tanggal_selesai), true));
        }

        $data = $q->orderByDesc('pp.tanggal_upload')->orderByDesc('pp.versi')->get()
            ->map(static fn (stdClass $r): array => self::bentukPerangkat($r))
            ->values()->all();

        return $this->ok('Perangkat pembelajaran', $data);
    }

    /** GET /waka/api/perangkat/{id}/berkas?unduh=1 — buka (inline) atau unduh berkas dokumen. */
    public function berkasPerangkat(Request $request, string $id): StreamedResponse
    {
        $r = $this->baris('perangkat_pembelajaran', $id, 'Dokumen tidak ditemukan');

        return $this->kirimBerkas($request, self::teks($r->file_path), self::teks($r->file_name), self::teks($r->file_mime));
    }

    /** POST /waka/api/perangkat/{id}/review {status, komentar?} — review perangkat oleh Waka (atau Kepala Sekolah lewat /kepsek/api). */
    public function reviewPerangkat(Request $request, string $id): JsonResponse
    {
        $r = $this->baris('perangkat_pembelajaran', $id, 'Dokumen tidak ditemukan');
        $status = self::teks($request->input('status'));
        if (! in_array($status, self::STATUS_REVIEW, true)) {
            $this->gagal(400, 'Status review harus disetujui, revisi, atau ditolak');
        }
        $komentar = $this->teksOpsional($request->input('komentar'), 1000, 'Komentar');
        if ($status !== 'disetujui' && $komentar === null) {
            $this->gagal(400, 'Komentar wajib diisi untuk revisi atau penolakan');
        }

        /** @var User $user */
        $user = $request->user();
        DB::table('review_perangkat')->insert([
            'id' => (string) Str::uuid(),
            'perangkat_id' => $r->id,
            'reviewer_user_id' => $user->id,
            // Rute `kepsek.api.*` dipakai halaman Pemeriksaan Perangkat Kepala Sekolah.
            'peran_reviewer' => $request->routeIs('kepsek.*') ? 'kepala-sekolah' : 'waka-sekolah',
            'status' => $status,
            'komentar' => $komentar,
            'created_at' => now(),
        ]);

        /** @var stdClass $baris */
        $baris = $this->queryPerangkat()->where('pp.id', $r->id)->first();

        return $this->ok('Review perangkat ajar berhasil disimpan', self::bentukPerangkat($baris));
    }

    // ─── Parenting ────────────────────────────────────────────────────

    /** GET /waka/api/parenting?tahun_ajaran_id=&kelas_id= — laporan parenting seluruh kelas. */
    public function parenting(Request $request): JsonResponse
    {
        $ta = $this->tahunAjaran($request->query('tahun_ajaran_id'));
        $q = DB::table('catatan_parenting as cp')
            ->join('kelas_tahun_ajaran as kta', 'kta.id', '=', 'cp.kelas_tahun_ajaran_id')
            ->join('kelas as k', 'k.id', '=', 'kta.kelas_id')
            ->where('kta.tahun_ajaran_id', $ta->id)
            ->select(['cp.id', 'cp.kelas_tahun_ajaran_id', 'cp.tanggal', 'cp.agenda', 'cp.kehadiran_ortu', 'cp.ringkasan', 'cp.dokumentasi_url', 'k.nama_kelas']);
        $kelasId = $request->query('kelas_id');
        if ($kelasId !== null && $kelasId !== '') {
            $q->where('cp.kelas_tahun_ajaran_id', $this->rombel($kelasId)->id);
        }

        $data = $q->orderByDesc('cp.tanggal')->orderBy('k.nama_kelas')->get()
            ->map(static fn (stdClass $r): array => [
                'id' => self::teks($r->id),
                'kelas_id' => self::teks($r->kelas_tahun_ajaran_id),
                'nama_kelas' => self::teks($r->nama_kelas),
                'tanggal' => substr(self::teks($r->tanggal), 0, 10),
                'agenda' => self::teks($r->agenda),
                'kehadiran_ortu' => is_numeric($r->kehadiran_ortu) ? (int) $r->kehadiran_ortu : 0,
                'ringkasan' => self::teksAtauNull($r->ringkasan),
                'foto_url' => self::teks($r->dokumentasi_url) === '' ? null : '/waka/api/parenting/'.self::teks($r->id).'/dokumentasi',
            ])->values()->all();

        return $this->ok('Catatan parenting', $data);
    }

    /** GET /waka/api/parenting/{id}/dokumentasi — foto dokumentasi parenting. */
    public function dokumentasiParenting(Request $request, string $id): StreamedResponse
    {
        $path = self::teks($this->baris('catatan_parenting', $id, 'Catatan parenting tidak ditemukan')->dokumentasi_url);

        return $this->kirimBerkas($request, $path, null, self::mimeDari($path));
    }

    // ─── Bantuan ──────────────────────────────────────────────────────

    /** Batasi kolom tanggal ke rentang tahun ajaran (bila tanggalnya diisi). */
    private function dalamTahunAjaran(Builder $q, string $kolom, stdClass $ta): void
    {
        if ($ta->tanggal_mulai !== null) {
            $q->where($kolom, '>=', $ta->tanggal_mulai);
        }
        if ($ta->tanggal_selesai !== null) {
            $q->where($kolom, '<=', $ta->tanggal_selesai);
        }
    }

    private function queryPerangkat(): Builder
    {
        // Status review = review terakhir (kepala sekolah atau waka).
        return DB::table('perangkat_pembelajaran as pp')
            ->join('guru as g', 'g.id', '=', 'pp.guru_id')
            ->leftJoin('mata_pelajaran as m', 'm.id', '=', 'pp.mapel_id')
            ->select([
                'pp.id', 'pp.nama_dokumen', 'pp.jenis_dokumen', 'pp.file_name', 'pp.file_mime', 'pp.versi', 'pp.tanggal_upload',
                'g.nama_lengkap as guru_nama', 'm.nama_mapel',
                DB::raw("COALESCE((SELECT rp.status FROM review_perangkat rp WHERE rp.perangkat_id = pp.id ORDER BY rp.created_at DESC LIMIT 1), 'menunggu') as status_review"),
                DB::raw('(SELECT rp.komentar FROM review_perangkat rp WHERE rp.perangkat_id = pp.id ORDER BY rp.created_at DESC LIMIT 1) as catatan_review'),
                DB::raw('(SELECT rp.peran_reviewer FROM review_perangkat rp WHERE rp.perangkat_id = pp.id ORDER BY rp.created_at DESC LIMIT 1) as peran_reviewer'),
            ]);
    }

    /** @return array<string, string|int|null> */
    private static function bentukPerangkat(stdClass $r): array
    {
        return [
            'id' => self::teks($r->id),
            'nama_dokumen' => self::teks($r->nama_dokumen),
            'jenis_dokumen' => self::teks($r->jenis_dokumen),
            'file_name' => self::teks($r->file_name),
            'file_mime' => self::teksAtauNull($r->file_mime),
            'versi' => (int) self::teks($r->versi),
            'guru_nama' => self::teks($r->guru_nama),
            'nama_mapel' => self::teksAtauNull($r->nama_mapel),
            'tanggal_upload' => CarbonImmutable::parse(self::teks($r->tanggal_upload), 'UTC')->setTimezone(self::ZONA)->format('Y-m-d H:i'),
            'status_review' => self::teks($r->status_review),
            'catatan_review' => self::teksAtauNull($r->catatan_review),
            'peran_reviewer' => self::teksAtauNull($r->peran_reviewer),
        ];
    }

    /** Awal/akhir hari WIB sebagai waktu UTC (ISO 8601). */
    private static function batasHari(string $tanggal, bool $akhir): string
    {
        $hari = CarbonImmutable::parse(substr($tanggal, 0, 10), self::ZONA);

        return ($akhir ? $hari->endOfDay() : $hari->startOfDay())->utc()->toIso8601String();
    }

    /** Waktu dari database sebagai ISO 8601 (UTC), diformat ke WIB oleh halaman. */
    private static function waktu(mixed $nilai): ?string
    {
        return is_string($nilai) && $nilai !== '' ? CarbonImmutable::parse($nilai)->utc()->toIso8601String() : null;
    }

    private static function mimeDari(string $path): string
    {
        return match (strtolower(pathinfo($path, PATHINFO_EXTENSION))) {
            'pdf' => 'application/pdf',
            'png' => 'image/png',
            'webp' => 'image/webp',
            default => 'image/jpeg',
        };
    }
}
