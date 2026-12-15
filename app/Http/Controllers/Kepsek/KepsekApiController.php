<?php

namespace App\Http\Controllers\Kepsek;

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

/**
 * API JSON Kepala Sekolah `/kepsek/api/*` untuk halaman Pemeriksaan Perangkat (riwayat versi & review)
 * dan Evaluasi Kinerja Guru, mengikuti halaman sistem lama. Daftar, berkas, dan keputusan review
 * perangkat memakai WakaApiController lewat rute `kepsek.api.*`.
 */
final class KepsekApiController extends Controller
{
    use ApiJson;
    use DataRombel;

    /** Aspek evaluasi dan bobotnya (%), sama dengan halaman lama dan view `v_evaluasi_guru`. */
    public const ASPEK = ['perencanaan' => 20, 'pelaksanaan' => 30, 'penilaian' => 20, 'pengembangan' => 15, 'kedisiplinan' => 15];

    // ─── Perangkat ajar ───────────────────────────────────────────────

    /** GET /kepsek/api/perangkat/{id}/riwayat — semua versi dokumen dan riwayat review-nya. */
    public function riwayatPerangkat(string $id): JsonResponse
    {
        $doc = $this->baris('perangkat_pembelajaran', $id, 'Dokumen tidak ditemukan');
        // Rantai versi: dokumen akar (parent_id kosong) beserta semua revisinya.
        $akar = self::teksAtauNull($doc->parent_id) ?? self::teks($doc->id);
        $rantai = static function (Builder $q) use ($akar): void {
            $q->where('pp.id', $akar)->orWhere('pp.parent_id', $akar);
        };

        $versi = DB::table('perangkat_pembelajaran as pp')
            ->where($rantai)
            ->select(['pp.id', 'pp.nama_dokumen', 'pp.jenis_dokumen', 'pp.file_name', 'pp.file_mime', 'pp.versi', 'pp.tanggal_upload'])
            ->selectRaw("COALESCE((SELECT rp.status FROM review_perangkat rp WHERE rp.perangkat_id = pp.id ORDER BY rp.created_at DESC LIMIT 1), 'menunggu') as status_review")
            ->orderBy('pp.versi')
            ->get()
            ->map(static fn (stdClass $r): array => [
                'id' => self::teks($r->id),
                'nama_dokumen' => self::teks($r->nama_dokumen),
                'jenis_dokumen' => self::teks($r->jenis_dokumen),
                'file_name' => self::teks($r->file_name),
                'file_mime' => self::teksAtauNull($r->file_mime),
                'versi' => (int) self::teks($r->versi),
                'tanggal_upload' => self::waktu($r->tanggal_upload),
                'status_review' => self::teks($r->status_review),
            ])->values()->all();

        $review = DB::table('review_perangkat as rp')
            ->join('perangkat_pembelajaran as pp', 'pp.id', '=', 'rp.perangkat_id')
            ->leftJoin('users as u', 'u.id', '=', 'rp.reviewer_user_id')
            ->where($rantai)
            ->select(['rp.id', 'rp.status', 'rp.komentar', 'rp.peran_reviewer', 'rp.created_at', 'pp.versi', 'u.nama_lengkap'])
            ->orderByDesc('rp.created_at')
            ->get()
            ->map(static fn (stdClass $r): array => [
                'id' => self::teks($r->id),
                'status' => self::teks($r->status),
                'komentar' => self::teksAtauNull($r->komentar),
                'peran_reviewer' => self::teks($r->peran_reviewer),
                'reviewer_nama' => self::teksAtauNull($r->nama_lengkap),
                'versi' => (int) self::teks($r->versi),
                'created_at' => self::waktu($r->created_at),
            ])->values()->all();

        return $this->ok('Riwayat dokumen', ['versi' => $versi, 'review' => $review]);
    }

    // ─── Evaluasi kinerja guru ────────────────────────────────────────

    /** GET /kepsek/api/evaluasi/guru?tahun_ajaran_id= — guru yang mengampu mapel beserta mapel (kelas)-nya. */
    public function guruEvaluasi(Request $request): JsonResponse
    {
        $ta = $this->tahunAjaran($request->query('tahun_ajaran_id'));
        $baris = DB::table('pengampu as pg')
            ->join('guru as g', 'g.id', '=', 'pg.guru_id')
            ->join('mata_pelajaran as m', 'm.id', '=', 'pg.mapel_id')
            ->join('kelas_tahun_ajaran as kta', 'kta.id', '=', 'pg.kelas_tahun_ajaran_id')
            ->join('kelas as k', 'k.id', '=', 'kta.kelas_id')
            ->where('kta.tahun_ajaran_id', $ta->id)
            ->orderBy('g.nama_lengkap')->orderBy('m.nama_mapel')->orderBy('k.nama_kelas')
            ->get(['g.id', 'g.nama_lengkap', 'g.email', 'm.nama_mapel', 'k.nama_kelas']);

        /** @var array<string, array{id: string, nama_lengkap: string, email: string|null, mapel: list<array{nama_mapel: string, nama_kelas: string}>}> $guru */
        $guru = [];
        foreach ($baris as $r) {
            $id = self::teks($r->id);
            $guru[$id] ??= ['id' => $id, 'nama_lengkap' => self::teks($r->nama_lengkap), 'email' => self::teksAtauNull($r->email), 'mapel' => []];
            $guru[$id]['mapel'][] = ['nama_mapel' => self::teks($r->nama_mapel), 'nama_kelas' => self::teks($r->nama_kelas)];
        }

        return $this->ok('Guru mata pelajaran', array_values($guru));
    }

    /** GET /kepsek/api/evaluasi?tahun_ajaran_id= — hasil evaluasi kinerja pada tahun ajaran. */
    public function evaluasi(Request $request): JsonResponse
    {
        $ta = $this->tahunAjaran($request->query('tahun_ajaran_id'));
        $data = DB::table('evaluasi_guru as e')
            ->join('guru as g', 'g.id', '=', 'e.guru_id')
            ->leftJoin('users as u', 'u.id', '=', 'e.evaluator_user_id')
            ->where('e.tahun_ajaran_id', $ta->id)
            ->select(['e.id', 'e.guru_id', 'e.semester', 'e.catatan', 'e.created_at', 'g.nama_lengkap', 'u.nama_lengkap as evaluator_nama', ...array_map(static fn (string $a): string => 'e.'.$a, array_keys(self::ASPEK))])
            ->selectRaw(
                "(SELECT string_agg(m.nama_mapel || ' (' || k.nama_kelas || ')', ', ' ORDER BY m.nama_mapel, k.nama_kelas) FROM pengampu p
                    JOIN mata_pelajaran m ON m.id = p.mapel_id
                    JOIN kelas_tahun_ajaran kta ON kta.id = p.kelas_tahun_ajaran_id
                    JOIN kelas k ON k.id = kta.kelas_id
                  WHERE p.guru_id = e.guru_id AND kta.tahun_ajaran_id = e.tahun_ajaran_id) as mapel",
            )
            ->orderByDesc('e.created_at')
            ->get()
            ->map(static function (stdClass $r): array {
                $nilai = [];
                foreach (array_keys(self::ASPEK) as $a) {
                    $nilai[$a] = is_numeric($r->{$a}) ? (float) $r->{$a} : 0.0;
                }
                $skor = self::skor($nilai);

                return [
                    'id' => self::teks($r->id),
                    'guru_id' => self::teks($r->guru_id),
                    'nama_guru' => self::teks($r->nama_lengkap),
                    'mapel' => self::teksAtauNull($r->mapel),
                    'semester' => self::teks($r->semester),
                    'penilaian' => $nilai,
                    'skor' => $skor,
                    'predikat' => self::predikat($skor),
                    'catatan' => self::teksAtauNull($r->catatan),
                    'evaluator_nama' => self::teksAtauNull($r->evaluator_nama),
                    'created_at' => self::waktu($r->created_at),
                ];
            })->values()->all();

        return $this->ok('Hasil evaluasi kinerja', $data);
    }

    /** POST /kepsek/api/evaluasi {guru_id, tahun_ajaran_id?, penilaian{aspek: 0-100}, catatan?} */
    public function simpanEvaluasi(Request $request): JsonResponse
    {
        $ta = $this->tahunAjaran($request->input('tahun_ajaran_id'));
        $guruId = self::teks($request->input('guru_id'));
        if ($guruId === '') {
            $this->gagal(400, 'Pilih guru terlebih dahulu');
        }
        $guru = $this->baris('guru', $guruId, 'Guru tidak ditemukan');

        $penilaian = $request->input('penilaian');
        $penilaian = is_array($penilaian) ? $penilaian : [];
        $nilai = [];
        foreach (array_keys(self::ASPEK) as $a) {
            // Kosong (tidak diisi, null, atau "") dianggap 0.
            $v = $penilaian[$a] ?? 0;
            if ($v === '') {
                $v = 0;
            }
            if (! is_numeric($v) || (float) $v < 0 || (float) $v > 100) {
                $this->gagal(400, 'Nilai '.$a.' harus antara 0 sampai 100');
            }
            $nilai[$a] = round((float) $v, 2);
        }

        /** @var User $user */
        $user = $request->user();
        $id = (string) Str::uuid();
        DB::table('evaluasi_guru')->insert([
            'id' => $id,
            'guru_id' => $guru->id,
            'tahun_ajaran_id' => $ta->id,
            'semester' => self::semesterSekarang(),
            'evaluator_user_id' => $user->id,
            ...$nilai,
            'catatan' => $this->teksOpsional($request->input('catatan'), 2000, 'Catatan'),
            'created_at' => now(),
        ]);

        $skor = self::skor($nilai);

        return $this->ok('Evaluasi kinerja berhasil disimpan', ['id' => $id, 'skor' => $skor, 'predikat' => self::predikat($skor)], 201);
    }

    // ─── Bantuan ──────────────────────────────────────────────────────

    /** @param array<string, float> $nilai */
    public static function skor(array $nilai): float
    {
        $total = 0.0;
        foreach (self::ASPEK as $a => $bobot) {
            $total += ($nilai[$a] ?? 0.0) * $bobot / 100;
        }

        return round($total, 1);
    }

    public static function predikat(float $skor): string
    {
        return match (true) {
            $skor >= 90 => 'Sangat Baik',
            $skor >= 75 => 'Baik',
            $skor >= 60 => 'Cukup',
            default => 'Perlu Peningkatan',
        };
    }

    /** Semester berjalan: Juli–Desember ganjil, Januari–Juni genap. */
    private static function semesterSekarang(): string
    {
        return now()->month >= 7 ? 'ganjil' : 'genap';
    }

    /** Waktu dari database sebagai ISO 8601 (UTC). */
    private static function waktu(mixed $nilai): ?string
    {
        return is_string($nilai) && $nilai !== '' ? CarbonImmutable::parse($nilai, 'UTC')->toIso8601String() : null;
    }
}
