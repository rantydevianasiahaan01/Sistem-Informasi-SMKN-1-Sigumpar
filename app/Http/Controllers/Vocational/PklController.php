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
    /** Halaman saja; data dimuat lewat API JSON `/vokasi/api/*`. */
    public function lokasi(): Response
    {
        return Inertia::render('Vokasi/Pkl/Lokasi');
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

    /** Halaman saja; data dimuat lewat API JSON `/vokasi/api/*`. */
    public function progres(): Response
    {
        return Inertia::render('Vokasi/Pkl/Progres');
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

    /** Halaman saja; data dimuat lewat API JSON `/vokasi/api/*`. */
    public function nilai(): Response
    {
        return Inertia::render('Vokasi/Pkl/Nilai');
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

    /** Halaman saja; data dimuat lewat API JSON `/vokasi/api/*`. */
    public function perpindahan(): Response
    {
        return Inertia::render('Vokasi/Pkl/Perpindahan');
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
