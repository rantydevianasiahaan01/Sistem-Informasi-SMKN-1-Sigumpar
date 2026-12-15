<?php

namespace App\Http\Controllers\Vocational;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

final class PklController extends Controller
{
    public function lokasi(): Response
    {
        $tahunAktifId = DB::table('tahun_ajaran')->where('is_active', true)->value('id');

        $perusahaan = DB::table('perusahaan_pkl')
            ->orderBy('nama')
            ->get()
            ->map(static fn (object $row): array => (array) $row)
            ->values()
            ->all();

        $penempatan = DB::table('penempatan_pkl as pk')
            ->join('siswa as s', 's.id', '=', 'pk.siswa_id')
            ->join('perusahaan_pkl as pr', 'pr.id', '=', 'pk.perusahaan_id')
            ->when($tahunAktifId !== null, static fn ($q) => $q->where('pk.tahun_ajaran_id', $tahunAktifId))
            ->select([
                'pk.id',
                'pk.siswa_id',
                'pk.perusahaan_id',
                'pk.posisi',
                'pk.pembimbing_industri',
                'pk.tanggal_mulai',
                'pk.status',
                's.nisn',
                's.nama_lengkap as siswa_nama',
                'pr.nama as perusahaan_nama',
            ])
            ->orderBy('s.nama_lengkap')
            ->get()
            ->map(static fn (object $row): array => (array) $row)
            ->values()
            ->all();

        $siswa = DB::table('siswa')
            ->select(['id', 'nisn', 'nama_lengkap'])
            ->orderBy('nama_lengkap')
            ->get()
            ->map(static fn (object $row): array => (array) $row)
            ->values()
            ->all();

        return Inertia::render('Vokasi/Pkl/Lokasi', [
            'perusahaan' => $perusahaan,
            'penempatan' => $penempatan,
            'siswa' => $siswa,
        ]);
    }

    public function storePerusahaan(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'nama' => ['required', 'string', 'max:150'],
            'alamat' => ['nullable', 'string'],
            'bidang_usaha' => ['nullable', 'string', 'max:100'],
        ]);

        DB::table('perusahaan_pkl')->insert([
            'id' => (string) Str::uuid(),
            'nama' => $request->string('nama')->trim()->value(),
            'alamat' => $validated['alamat'] ?? null,
            'bidang_usaha' => $validated['bidang_usaha'] ?? null,
        ]);

        return back()->with('sukses', 'Data perusahaan PKL berhasil ditambahkan.');
    }

    public function destroyPerusahaan(string $id): RedirectResponse
    {
        if (DB::table('penempatan_pkl')->where('perusahaan_id', $id)->exists()) {
            return back()->with('error', 'Perusahaan sudah memiliki riwayat penempatan PKL dan tidak dapat dihapus.');
        }

        DB::table('perusahaan_pkl')->where('id', $id)->delete();

        return back()->with('sukses', 'Perusahaan PKL berhasil dihapus.');
    }

    public function storePenempatan(Request $request): RedirectResponse
    {
        $tahunAktifId = DB::table('tahun_ajaran')->where('is_active', true)->value('id');
        if ($tahunAktifId === null) {
            return back()->with('error', 'Aktifkan tahun ajaran terlebih dahulu.');
        }

        $validated = $request->validate([
            'siswa_id' => ['required', 'uuid', 'exists:siswa,id'],
            'perusahaan_id' => ['required', 'uuid', 'exists:perusahaan_pkl,id'],
            'posisi' => ['nullable', 'string', 'max:150'],
            'pembimbing_industri' => ['nullable', 'string', 'max:150'],
            'tanggal_mulai' => ['required', 'date'],
        ]);

        DB::table('penempatan_pkl')->insert([
            'id' => (string) Str::uuid(),
            'siswa_id' => $validated['siswa_id'],
            'perusahaan_id' => $validated['perusahaan_id'],
            'tahun_ajaran_id' => $tahunAktifId,
            'posisi' => $validated['posisi'] ?? null,
            'pembimbing_industri' => $validated['pembimbing_industri'] ?? null,
            'tanggal_mulai' => $validated['tanggal_mulai'],
            'status' => 'aktif',
        ]);

        return back()->with('sukses', 'Penempatan PKL siswa berhasil disimpan.');
    }

    public function progres(): Response
    {
        $progres = DB::table('laporan_progres_pkl as lp')
            ->join('penempatan_pkl as pk', 'pk.id', '=', 'lp.penempatan_id')
            ->join('siswa as s', 's.id', '=', 'pk.siswa_id')
            ->join('perusahaan_pkl as pr', 'pr.id', '=', 'pk.perusahaan_id')
            ->select(['lp.id', 'lp.penempatan_id', 'lp.minggu_ke', 'lp.deskripsi', 's.nama_lengkap as siswa_nama', 'pr.nama as perusahaan_nama'])
            ->orderByDesc('lp.minggu_ke')
            ->get()
            ->map(static fn (object $row): array => (array) $row)
            ->values()
            ->all();

        $penempatan = DB::table('penempatan_pkl as pk')
            ->join('siswa as s', 's.id', '=', 'pk.siswa_id')
            ->join('perusahaan_pkl as pr', 'pr.id', '=', 'pk.perusahaan_id')
            ->where('pk.status', 'aktif')
            ->select(['pk.id', 's.nama_lengkap as siswa_nama', 'pr.nama as perusahaan_nama'])
            ->orderBy('s.nama_lengkap')
            ->get()
            ->map(static fn (object $row): array => (array) $row)
            ->values()
            ->all();

        return Inertia::render('Vokasi/Pkl/Progres', [
            'progres' => $progres,
            'penempatan' => $penempatan,
        ]);
    }

    public function storeProgres(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'penempatan_id' => ['required', 'uuid', 'exists:penempatan_pkl,id'],
            'minggu_ke' => ['required', 'integer', 'min:1', 'max:52'],
            'deskripsi' => ['required', 'string'],
        ]);

        $duplikat = DB::table('laporan_progres_pkl')
            ->where('penempatan_id', $validated['penempatan_id'])
            ->where('minggu_ke', $validated['minggu_ke'])
            ->exists();
        if ($duplikat) {
            return back()->with('error', 'Laporan untuk minggu tersebut sudah tercatat.');
        }

        DB::table('laporan_progres_pkl')->insert([
            'id' => (string) Str::uuid(),
            'penempatan_id' => $validated['penempatan_id'],
            'minggu_ke' => $validated['minggu_ke'],
            'deskripsi' => $validated['deskripsi'],
            'created_at' => now(),
        ]);

        return back()->with('sukses', 'Progres PKL berhasil dicatat.');
    }

    public function nilai(): Response
    {
        $tahunAktifId = DB::table('tahun_ajaran')->where('is_active', true)->value('id');
        $pengaturan = $tahunAktifId !== null
            ? DB::table('pengaturan_pkl')->where('tahun_ajaran_id', $tahunAktifId)->first()
            : null;
        $bPraktik = $pengaturan !== null && is_numeric($pengaturan->bobot_praktik) ? (float) $pengaturan->bobot_praktik : 70.0;
        $bSikap = $pengaturan !== null && is_numeric($pengaturan->bobot_sikap) ? (float) $pengaturan->bobot_sikap : 15.0;
        $bLaporan = $pengaturan !== null && is_numeric($pengaturan->bobot_laporan) ? (float) $pengaturan->bobot_laporan : 15.0;

        $nilai = DB::table('nilai_pkl as np')
            ->join('siswa as s', 's.id', '=', 'np.siswa_id')
            ->when($tahunAktifId !== null, static fn ($q) => $q->where('np.tahun_ajaran_id', $tahunAktifId))
            ->select(['np.*', 's.nisn', 's.nama_lengkap as siswa_nama'])
            ->orderBy('s.nama_lengkap')
            ->get()
            ->map(static function (object $row) use ($bPraktik, $bSikap, $bLaporan): array {
                $praktik = is_numeric($row->nilai_praktik) ? (float) $row->nilai_praktik : 0.0;
                $sikap = is_numeric($row->nilai_sikap) ? (float) $row->nilai_sikap : 0.0;
                $laporan = is_numeric($row->nilai_laporan) ? (float) $row->nilai_laporan : 0.0;
                $akhir = round(($praktik * $bPraktik + $sikap * $bSikap + $laporan * $bLaporan) / 100.0, 2);

                return [
                    'id' => $row->id,
                    'siswa_id' => $row->siswa_id,
                    'nisn' => $row->nisn,
                    'siswa_nama' => $row->siswa_nama,
                    'nilai_praktik' => $row->nilai_praktik,
                    'nilai_sikap' => $row->nilai_sikap,
                    'nilai_laporan' => $row->nilai_laporan,
                    'nilai_akhir' => $akhir,
                    'catatan' => $row->catatan,
                ];
            })
            ->values()
            ->all();

        $siswa = DB::table('siswa')->select(['id', 'nisn', 'nama_lengkap'])->orderBy('nama_lengkap')->get()->map(static fn (object $r): array => (array) $r)->values()->all();

        return Inertia::render('Vokasi/Pkl/Nilai', [
            'nilai' => $nilai,
            'siswa' => $siswa,
        ]);
    }

    public function storeNilai(Request $request): RedirectResponse
    {
        $tahunAktifId = DB::table('tahun_ajaran')->where('is_active', true)->value('id');
        if ($tahunAktifId === null) {
            return back()->with('error', 'Aktifkan tahun ajaran terlebih dahulu.');
        }

        $validated = $request->validate([
            'siswa_id' => ['required', 'uuid', 'exists:siswa,id'],
            'nilai_praktik' => ['required', 'numeric', 'min:0', 'max:100'],
            'nilai_sikap' => ['required', 'numeric', 'min:0', 'max:100'],
            'nilai_laporan' => ['required', 'numeric', 'min:0', 'max:100'],
            'catatan' => ['nullable', 'string'],
        ]);

        /** @var User $actor */
        $actor = $request->user();

        $existing = DB::table('nilai_pkl')
            ->where('siswa_id', $validated['siswa_id'])
            ->where('tahun_ajaran_id', $tahunAktifId)
            ->first();

        $data = [
            'nilai_praktik' => $validated['nilai_praktik'],
            'nilai_sikap' => $validated['nilai_sikap'],
            'nilai_laporan' => $validated['nilai_laporan'],
            'catatan' => $validated['catatan'] ?? null,
            'dinilai_oleh' => $actor->id,
        ];

        if ($existing === null) {
            DB::table('nilai_pkl')->insert([
                'id' => (string) Str::uuid(),
                'siswa_id' => $validated['siswa_id'],
                'tahun_ajaran_id' => $tahunAktifId,
                ...$data,
            ]);
        } else {
            DB::table('nilai_pkl')->where('id', $existing->id)->update($data);
        }

        return back()->with('sukses', 'Nilai PKL berhasil disimpan.');
    }

    public function perpindahan(): Response
    {
        $riwayat = DB::table('perpindahan_pkl as pp')
            ->join('penempatan_pkl as pa', 'pa.id', '=', 'pp.penempatan_asal_id')
            ->join('penempatan_pkl as pt', 'pt.id', '=', 'pp.penempatan_tujuan_id')
            ->join('siswa as s', 's.id', '=', 'pa.siswa_id')
            ->join('perusahaan_pkl as pra', 'pra.id', '=', 'pa.perusahaan_id')
            ->join('perusahaan_pkl as prt', 'prt.id', '=', 'pt.perusahaan_id')
            ->select([
                'pp.id',
                'pp.urutan',
                'pp.tanggal_pindah',
                'pp.alasan',
                'pp.disetujui_oleh',
                's.nama_lengkap as siswa_nama',
                'pra.nama as perusahaan_asal',
                'prt.nama as perusahaan_tujuan',
            ])
            ->orderByDesc('pp.tanggal_pindah')
            ->get()
            ->map(static fn (object $row): array => (array) $row)
            ->values()
            ->all();

        $penempatanAktif = DB::table('penempatan_pkl as pk')
            ->join('siswa as s', 's.id', '=', 'pk.siswa_id')
            ->join('perusahaan_pkl as pr', 'pr.id', '=', 'pk.perusahaan_id')
            ->where('pk.status', 'aktif')
            ->select(['pk.id', 'pk.siswa_id', 's.nama_lengkap as siswa_nama', 'pr.nama as perusahaan_nama'])
            ->orderBy('s.nama_lengkap')
            ->get()
            ->map(static fn (object $row): array => (array) $row)
            ->values()
            ->all();

        $perusahaan = DB::table('perusahaan_pkl')->select(['id', 'nama'])->orderBy('nama')->get()->map(static fn (object $r): array => (array) $r)->values()->all();

        return Inertia::render('Vokasi/Pkl/Perpindahan', [
            'riwayat' => $riwayat,
            'penempatanAktif' => $penempatanAktif,
            'perusahaan' => $perusahaan,
        ]);
    }

    public function storePerpindahan(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'penempatan_asal_id' => ['required', 'uuid', 'exists:penempatan_pkl,id'],
            'perusahaan_tujuan_id' => ['required', 'uuid', 'exists:perusahaan_pkl,id'],
            'tanggal_pindah' => ['required', 'date'],
            'alasan' => ['required', 'string'],
            'disetujui_oleh' => ['required', Rule::in(['vokasi', 'kepala-sekolah', 'orang-tua'])],
        ]);

        $asal = DB::table('penempatan_pkl')->where('id', $validated['penempatan_asal_id'])->first();
        if ($asal === null || $asal->status !== 'aktif') {
            return back()->with('error', 'Penempatan asal tidak aktif.');
        }

        /** @var User $actor */
        $actor = $request->user();

        DB::transaction(function () use ($validated, $asal, $actor): void {
            DB::table('penempatan_pkl')->where('id', $asal->id)->update(['status' => 'pindah']);

            $tujuanId = (string) Str::uuid();
            DB::table('penempatan_pkl')->insert([
                'id' => $tujuanId,
                'siswa_id' => $asal->siswa_id,
                'perusahaan_id' => $validated['perusahaan_tujuan_id'],
                'tahun_ajaran_id' => $asal->tahun_ajaran_id,
                'tanggal_mulai' => $validated['tanggal_pindah'],
                'status' => 'aktif',
            ]);

            $maxUrutan = DB::table('perpindahan_pkl')->where('penempatan_asal_id', $asal->id)->max('urutan');
            $urutan = (is_numeric($maxUrutan) ? (int) $maxUrutan : 0) + 1;

            DB::table('perpindahan_pkl')->insert([
                'id' => (string) Str::uuid(),
                'penempatan_asal_id' => $asal->id,
                'penempatan_tujuan_id' => $tujuanId,
                'urutan' => $urutan,
                'tanggal_pindah' => $validated['tanggal_pindah'],
                'alasan' => $validated['alasan'],
                'disetujui_oleh' => $validated['disetujui_oleh'],
                'dicatat_oleh' => $actor->id,
                'dicatat_pada' => now(),
            ]);
        });

        return back()->with('sukses', 'Perpindahan PKL permanen berhasil dicatat.');
    }
}
