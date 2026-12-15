<?php

namespace App\Http\Controllers\Kepsek;

use App\Application\Academic\Services\ImportMasterService;
use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

final class KepsekController extends Controller
{
    /** Halaman Rekap Absensi Guru; data dari `/pimpinan/api/absensi-guru`. */
    public function absensiGuru(): Response
    {
        return Inertia::render('Kepsek/AbsensiGuru');
    }

    /** Halaman Rekap Absensi Siswa; data dari `/pimpinan/api` (rekap per kelas & mapel). */
    public function absensiSiswa(): Response
    {
        return Inertia::render('Kepsek/AbsensiSiswa');
    }

    public function perangkatAjar(): Response
    {
        $data = DB::table('perangkat_pembelajaran as pp')
            ->join('guru as g', 'g.id', '=', 'pp.guru_id')
            ->leftJoin('mata_pelajaran as m', 'm.id', '=', 'pp.mapel_id')
            ->select([
                'pp.id',
                'pp.nama_dokumen',
                'pp.jenis_dokumen',
                'pp.versi',
                'pp.file_path',
                'g.nama_lengkap as guru_nama',
                'm.nama_mapel',
                DB::raw('(SELECT status FROM review_perangkat rp WHERE rp.perangkat_id = pp.id ORDER BY rp.created_at DESC LIMIT 1) as status_review'),
                DB::raw('(SELECT komentar FROM review_perangkat rp WHERE rp.perangkat_id = pp.id ORDER BY rp.created_at DESC LIMIT 1) as catatan_review'),
            ])
            ->orderByDesc('pp.tanggal_upload')
            ->get()
            ->map(static fn (object $r): array => (array) $r)
            ->values()
            ->all();

        return Inertia::render('Kepsek/PerangkatAjar', ['perangkat' => $data]);
    }

    public function reviewPerangkat(Request $request, string $id): RedirectResponse
    {
        $validated = $request->validate([
            'status' => ['required', Rule::in(['disetujui', 'revisi', 'ditolak'])],
            'komentar' => ['nullable', 'string'],
        ]);

        /** @var User $actor */
        $actor = $request->user();

        DB::table('review_perangkat')->insert([
            'id' => (string) Str::uuid(),
            'perangkat_id' => $id,
            'reviewer_user_id' => $actor->id,
            'peran_reviewer' => 'kepala-sekolah',
            'status' => $validated['status'],
            'komentar' => $validated['komentar'] ?? null,
            'created_at' => now(),
        ]);

        return back()->with('sukses', 'Review perangkat ajar berhasil disimpan.');
    }

    public function evaluasiKinerja(): Response
    {
        $evaluasi = DB::table('evaluasi_guru as e')
            ->join('guru as g', 'g.id', '=', 'e.guru_id')
            ->select(['e.*', 'g.nama_lengkap as guru_nama'])
            ->orderByDesc('e.created_at')
            ->get()
            ->map(static function (object $r): array {
                $p1 = is_numeric($r->perencanaan) ? (float) $r->perencanaan : 0.0;
                $p2 = is_numeric($r->pelaksanaan) ? (float) $r->pelaksanaan : 0.0;
                $p3 = is_numeric($r->penilaian) ? (float) $r->penilaian : 0.0;
                $p4 = is_numeric($r->pengembangan) ? (float) $r->pengembangan : 0.0;
                $p5 = is_numeric($r->kedisiplinan) ? (float) $r->kedisiplinan : 0.0;

                return [
                    ...(array) $r,
                    'skor' => round($p1 * 0.20 + $p2 * 0.30 + $p3 * 0.20 + $p4 * 0.15 + $p5 * 0.15, 2),
                ];
            })
            ->values()
            ->all();

        $guru = DB::table('guru')->select(['id', 'nama_lengkap'])->orderBy('nama_lengkap')->get()->map(static fn (object $r): array => (array) $r)->values()->all();

        return Inertia::render('Kepsek/EvaluasiKinerja', [
            'evaluasi' => $evaluasi,
            'guru' => $guru,
        ]);
    }

    public function storeEvaluasi(Request $request): RedirectResponse
    {
        $tahunAktifId = DB::table('tahun_ajaran')->where('is_active', true)->value('id');
        if ($tahunAktifId === null) {
            return back()->with('error', 'Aktifkan tahun ajaran terlebih dahulu.');
        }

        $validated = $request->validate([
            'guru_id' => ['required', 'uuid', 'exists:guru,id'],
            'semester' => ['required', Rule::in(['ganjil', 'genap'])],
            'perencanaan' => ['required', 'numeric', 'min:0', 'max:100'],
            'pelaksanaan' => ['required', 'numeric', 'min:0', 'max:100'],
            'penilaian' => ['required', 'numeric', 'min:0', 'max:100'],
            'pengembangan' => ['required', 'numeric', 'min:0', 'max:100'],
            'kedisiplinan' => ['required', 'numeric', 'min:0', 'max:100'],
            'catatan' => ['nullable', 'string'],
        ]);

        /** @var User $actor */
        $actor = $request->user();

        DB::table('evaluasi_guru')->insert([
            'id' => (string) Str::uuid(),
            'guru_id' => $validated['guru_id'],
            'tahun_ajaran_id' => $tahunAktifId,
            'semester' => $validated['semester'],
            'evaluator_user_id' => $actor->id,
            'perencanaan' => $validated['perencanaan'],
            'pelaksanaan' => $validated['pelaksanaan'],
            'penilaian' => $validated['penilaian'],
            'pengembangan' => $validated['pengembangan'],
            'kedisiplinan' => $validated['kedisiplinan'],
            'catatan' => $validated['catatan'] ?? null,
            'created_at' => now(),
        ]);

        return back()->with('sukses', 'Evaluasi kinerja guru berhasil disimpan.');
    }

    public function updateEvaluasi(Request $request, string $id): RedirectResponse
    {
        $validated = $request->validate([
            'semester' => ['required', Rule::in(['ganjil', 'genap'])],
            'perencanaan' => ['required', 'numeric', 'min:0', 'max:100'],
            'pelaksanaan' => ['required', 'numeric', 'min:0', 'max:100'],
            'penilaian' => ['required', 'numeric', 'min:0', 'max:100'],
            'pengembangan' => ['required', 'numeric', 'min:0', 'max:100'],
            'kedisiplinan' => ['required', 'numeric', 'min:0', 'max:100'],
            'catatan' => ['nullable', 'string'],
        ]);

        $exists = DB::table('evaluasi_guru')->where('id', $id)->exists();
        if (! $exists) {
            return back()->with('error', 'Data evaluasi tidak ditemukan.');
        }

        DB::table('evaluasi_guru')
            ->where('id', $id)
            ->update([
                'semester' => $validated['semester'],
                'perencanaan' => $validated['perencanaan'],
                'pelaksanaan' => $validated['pelaksanaan'],
                'penilaian' => $validated['penilaian'],
                'pengembangan' => $validated['pengembangan'],
                'kedisiplinan' => $validated['kedisiplinan'],
                'catatan' => $validated['catatan'] ?? null,
            ]);

        return back()->with('sukses', 'Evaluasi kinerja guru berhasil diperbarui.');
    }

    public function destroyEvaluasi(string $id): RedirectResponse
    {
        $deleted = DB::table('evaluasi_guru')->where('id', $id)->delete();
        if ($deleted === 0) {
            return back()->with('error', 'Data evaluasi tidak ditemukan.');
        }

        return back()->with('sukses', 'Evaluasi kinerja guru berhasil dihapus.');
    }

    public function templateEvaluasi(Request $request, ImportMasterService $service): HttpResponse
    {
        $format = $request->string('format')->lower()->value();
        if ($format === 'json') {
            return response($service->buatTemplateJson('evaluasi-kinerja'), 200, [
                'Content-Type' => 'application/json; charset=UTF-8',
                'Content-Disposition' => 'attachment; filename="template-evaluasi-kinerja.json"',
            ]);
        }

        return response($service->buatTemplateXlsx('evaluasi-kinerja'), 200, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition' => 'attachment; filename="template-evaluasi-kinerja.xlsx"',
        ]);
    }

    public function importEvaluasi(Request $request, ImportMasterService $service): RedirectResponse
    {
        $request->validate([
            'file' => ['required', 'file', 'max:5120'],
        ]);

        /** @var UploadedFile $file */
        $file = $request->file('file');
        $ext = mb_strtolower($file->getClientOriginalExtension());
        if (! in_array($ext, ['json', 'xlsx', 'xls', 'csv'], true)) {
            return back()->with('error', 'Format berkas harus JSON, XLSX, XLS, atau CSV.');
        }

        $baris = $service->bacaBarisDariFile($file);
        if ($baris === []) {
            return back()->with('error', 'Berkas kosong atau format kolom tidak valid.');
        }

        /** @var User $actor */
        $actor = $request->user();
        $jumlah = $service->impor('evaluasi-kinerja', $baris, $actor->id);

        return back()->with('sukses', "Berhasil mengimpor {$jumlah} data evaluasi kinerja guru.");
    }

    public function pkl(): Response
    {
        $data = DB::table('penempatan_pkl as pk')
            ->join('siswa as s', 's.id', '=', 'pk.siswa_id')
            ->join('perusahaan_pkl as pr', 'pr.id', '=', 'pk.perusahaan_id')
            ->select(['pk.id', 'pk.posisi', 'pk.tanggal_mulai', 'pk.status', 's.nama_lengkap as siswa_nama', 'pr.nama as perusahaan_nama'])
            ->orderBy('s.nama_lengkap')
            ->get()
            ->map(static fn (object $r): array => (array) $r)
            ->values()
            ->all();

        return Inertia::render('Kepsek/Pkl', ['data' => $data]);
    }

    public function ukk(): Response
    {
        $data = DB::table('nilai_ukk as nu')
            ->join('siswa as s', 's.id', '=', 'nu.siswa_id')
            ->join('soal_ukk as su', 'su.id', '=', 'nu.soal_id')
            ->select(['nu.id', 'nu.nilai_praktik', 'nu.nilai_sikap', 's.nama_lengkap as siswa_nama', 'su.judul_tugas'])
            ->orderBy('s.nama_lengkap')
            ->get()
            ->map(static fn (object $r): array => (array) $r)
            ->values()
            ->all();

        return Inertia::render('Kepsek/Ukk', ['data' => $data]);
    }

    /** Daftar pengajuan pengembalian siswa; data dan keputusan lewat API BK (`/bk/api/pengembalian`). */
    public function persetujuanPengembalian(): Response
    {
        return Inertia::render('Kepsek/PersetujuanPengembalian');
    }

    /** Tinjau satu pengajuan lalu setujui/tolak (route lama `/kepsek/persetujuan-pengembalian/:id`). */
    public function tinjauPengembalian(string $id): Response
    {
        return Inertia::render('Kepsek/TinjauPengembalian', ['id' => $id]);
    }

    /** Rekap nilai final semua kelas; data dari `/pimpinan/api/rekap-nilai`. */
    public function rekapNilaiFinal(): Response
    {
        return Inertia::render('Kepsek/RekapNilaiFinal');
    }
}
