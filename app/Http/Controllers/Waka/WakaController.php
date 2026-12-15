<?php

namespace App\Http\Controllers\Waka;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

final class WakaController extends Controller
{
    public function kurikulum(): Response
    {
        $program = DB::table('program_kerja as pk')
            ->leftJoin('guru as g', 'g.id', '=', 'pk.penanggung_jawab_guru_id')
            ->select(['pk.*', 'g.nama_lengkap as pj_nama'])
            ->orderBy('pk.nama_program')
            ->get()
            ->map(static fn (object $r): array => (array) $r)
            ->values()
            ->all();

        $supervisi = DB::table('supervisi_guru as sg')
            ->join('pengampu as p', 'p.id', '=', 'sg.pengampu_id')
            ->join('guru as g', 'g.id', '=', 'p.guru_id')
            ->join('mata_pelajaran as m', 'm.id', '=', 'p.mapel_id')
            ->select(['sg.*', 'g.nama_lengkap as guru_nama', 'm.nama_mapel'])
            ->orderByDesc('sg.tanggal')
            ->get()
            ->map(static fn (object $r): array => (array) $r)
            ->values()
            ->all();

        $pengampu = DB::table('pengampu as p')
            ->join('guru as g', 'g.id', '=', 'p.guru_id')
            ->join('mata_pelajaran as m', 'm.id', '=', 'p.mapel_id')
            ->select(['p.id', 'g.nama_lengkap as guru_nama', 'm.nama_mapel'])
            ->orderBy('g.nama_lengkap')
            ->get()
            ->map(static fn (object $r): array => (array) $r)
            ->values()
            ->all();

        return Inertia::render('Waka/Kurikulum', [
            'program' => $program,
            'supervisi' => $supervisi,
            'pengampu' => $pengampu,
            'rekap' => $this->rekapKurikulum(),
        ]);
    }

    /**
     * Rekap kurikulum seperti halaman Kurikulum lama: semua kelas beserta mata pelajaran
     * yang diampu di kelas itu pada tahun ajaran aktif, plus jumlah mapel dan jadwal.
     *
     * @return array{total_mapel: int, total_jadwal: int, kelas: array<int, array{id: string, tingkat: string, nama_kelas: string, mapel: array<int, string>}>}
     */
    private function rekapKurikulum(): array
    {
        $taAktif = DB::table('tahun_ajaran')->where('is_active', true)->value('id');

        $mapelPerKelas = DB::table('pengampu as p')
            ->join('kelas_tahun_ajaran as kta', 'kta.id', '=', 'p.kelas_tahun_ajaran_id')
            ->join('mata_pelajaran as m', 'm.id', '=', 'p.mapel_id')
            ->where('kta.tahun_ajaran_id', $taAktif)
            ->distinct()
            ->orderBy('m.nama_mapel')
            ->get(['kta.kelas_id', 'm.nama_mapel'])
            ->groupBy(static fn (object $r): string => self::teks($r->kelas_id))
            ->map(static fn ($baris): array => $baris->map(static fn (object $r): string => self::teks($r->nama_mapel))->values()->all());

        $kelas = DB::table('kelas')
            ->orderBy('tingkat')
            ->orderBy('nama_kelas')
            ->get(['id', 'tingkat', 'nama_kelas'])
            ->map(static fn (object $r): array => [
                'id' => self::teks($r->id),
                'tingkat' => self::teks($r->tingkat),
                'nama_kelas' => self::teks($r->nama_kelas),
                'mapel' => $mapelPerKelas->get(self::teks($r->id), []),
            ])
            ->values()
            ->all();

        return [
            'total_mapel' => DB::table('mata_pelajaran')->count(),
            'total_jadwal' => DB::table('jadwal_mengajar')->count(),
            'kelas' => $kelas,
        ];
    }

    private static function teks(mixed $nilai): string
    {
        return is_scalar($nilai) ? (string) $nilai : '';
    }

    public function storeProgram(Request $request): RedirectResponse
    {
        $tahunAktifId = DB::table('tahun_ajaran')->where('is_active', true)->value('id');
        if ($tahunAktifId === null) {
            return back()->with('error', 'Aktifkan tahun ajaran terlebih dahulu.');
        }

        $validated = $request->validate([
            'nama_program' => ['required', 'string', 'max:200'],
            'bidang' => ['nullable', 'string', 'max:100'],
            'status' => ['required', Rule::in(['belum_mulai', 'berjalan', 'selesai'])],
        ]);

        DB::table('program_kerja')->insert([
            'id' => (string) Str::uuid(),
            'tahun_ajaran_id' => $tahunAktifId,
            'nama_program' => $request->string('nama_program')->trim()->value(),
            'bidang' => $validated['bidang'] ?? null,
            'status' => $validated['status'],
        ]);

        return back()->with('sukses', 'Program kerja berhasil ditambahkan.');
    }

    public function updateProgram(Request $request, string $id): RedirectResponse
    {
        $validated = $request->validate([
            'nama_program' => ['required', 'string', 'max:200'],
            'bidang' => ['nullable', 'string', 'max:100'],
            'status' => ['required', Rule::in(['belum_mulai', 'berjalan', 'selesai'])],
        ]);

        if (! DB::table('program_kerja')->where('id', $id)->exists()) {
            return back()->with('error', 'Program kerja tidak ditemukan.');
        }

        DB::table('program_kerja')->where('id', $id)->update([
            'nama_program' => $request->string('nama_program')->trim()->value(),
            'bidang' => $validated['bidang'] ?? null,
            'status' => $validated['status'],
        ]);

        return back()->with('sukses', 'Program kerja berhasil diperbarui.');
    }

    public function destroyProgram(string $id): RedirectResponse
    {
        if (DB::table('program_kerja')->where('id', $id)->delete() === 0) {
            return back()->with('error', 'Program kerja tidak ditemukan.');
        }

        return back()->with('sukses', 'Program kerja berhasil dihapus.');
    }

    public function storeSupervisi(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'pengampu_id' => ['required', 'uuid', 'exists:pengampu,id'],
            'tanggal' => ['required', 'date'],
            'aspek_penilaian' => ['nullable', 'string', 'max:150'],
            'nilai' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'catatan' => ['nullable', 'string'],
        ]);

        /** @var User $actor */
        $actor = $request->user();

        DB::table('supervisi_guru')->insert([
            'id' => (string) Str::uuid(),
            'pengampu_id' => $validated['pengampu_id'],
            'tanggal' => $validated['tanggal'],
            'aspek_penilaian' => $validated['aspek_penilaian'] ?? null,
            'nilai' => $validated['nilai'] ?? null,
            'catatan' => $validated['catatan'] ?? null,
            'supervisor_user_id' => $actor->id,
        ]);

        return back()->with('sukses', 'Supervisi guru berhasil disimpan.');
    }

    public function updateSupervisi(Request $request, string $id): RedirectResponse
    {
        $validated = $request->validate([
            'pengampu_id' => ['required', 'uuid', 'exists:pengampu,id'],
            'tanggal' => ['required', 'date'],
            'aspek_penilaian' => ['nullable', 'string', 'max:150'],
            'nilai' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'catatan' => ['nullable', 'string'],
        ]);

        if (! DB::table('supervisi_guru')->where('id', $id)->exists()) {
            return back()->with('error', 'Data supervisi tidak ditemukan.');
        }

        DB::table('supervisi_guru')->where('id', $id)->update([
            'pengampu_id' => $validated['pengampu_id'],
            'tanggal' => $validated['tanggal'],
            'aspek_penilaian' => $validated['aspek_penilaian'] ?? null,
            'nilai' => $validated['nilai'] ?? null,
            'catatan' => $validated['catatan'] ?? null,
        ]);

        return back()->with('sukses', 'Data supervisi berhasil diperbarui.');
    }

    public function destroySupervisi(string $id): RedirectResponse
    {
        if (DB::table('supervisi_guru')->where('id', $id)->delete() === 0) {
            return back()->with('error', 'Data supervisi tidak ditemukan.');
        }

        return back()->with('sukses', 'Data supervisi berhasil dihapus.');
    }

    public function jadwal(): Response
    {
        $data = DB::table('jadwal_mengajar as j')
            ->join('pengampu as p', 'p.id', '=', 'j.pengampu_id')
            ->join('mata_pelajaran as m', 'm.id', '=', 'p.mapel_id')
            ->join('kelas_tahun_ajaran as kta', 'kta.id', '=', 'p.kelas_tahun_ajaran_id')
            ->join('kelas as k', 'k.id', '=', 'kta.kelas_id')
            ->join('guru as g', 'g.id', '=', 'p.guru_id')
            ->select(['j.id', 'j.hari', 'j.waktu_mulai', 'j.waktu_berakhir', 'j.ruang', 'm.nama_mapel', 'k.nama_kelas', 'g.nama_lengkap as guru_nama'])
            ->orderBy('j.hari')
            ->orderBy('j.waktu_mulai')
            ->get()
            ->map(static fn (object $r): array => (array) $r)
            ->values()
            ->all();

        return Inertia::render('Waka/Jadwal', ['jadwal' => $data]);
    }

    /** Data dimuat halaman lewat API JSON `/waka/api/*` (WakaApiController). */
    public function absensiGuru(): Response
    {
        return Inertia::render('Waka/AbsensiGuru');
    }

    /** Data dimuat halaman lewat API JSON `/waka/api/*` (WakaApiController). */
    public function perangkat(): Response
    {
        return Inertia::render('Waka/Perangkat');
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
            'peran_reviewer' => 'waka-sekolah',
            'status' => $validated['status'],
            'komentar' => $validated['komentar'] ?? null,
            'created_at' => now(),
        ]);

        return back()->with('sukses', 'Review perangkat ajar oleh Waka berhasil disimpan.');
    }

    /** Data dimuat halaman lewat API JSON `/waka/api/*` (WakaApiController). */
    public function parenting(): Response
    {
        return Inertia::render('Waka/Parenting');
    }
}
