<?php

namespace App\Http\Controllers\Academic;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

final class PiketController extends Controller
{
    public function index(): Response
    {
        $tahunAktif = DB::table('tahun_ajaran')->where('is_active', true)->first();
        $tahunAktifId = $tahunAktif?->id;

        $piket = DB::table('jadwal_piket as jp')
            ->join('guru as g', 'g.id', '=', 'jp.guru_id')
            ->when(
                $tahunAktifId !== null,
                static fn ($q) => $q->where('jp.tahun_ajaran_id', $tahunAktifId)
            )
            ->select([
                'jp.id',
                'jp.tanggal',
                'jp.guru_id',
                'jp.keterangan',
                'g.nama_lengkap as guru_nama',
            ])
            ->orderByDesc('jp.tanggal')
            ->get()
            ->map(static fn (object $row): array => (array) $row)
            ->values()
            ->all();

        $guru = DB::table('guru')
            ->select(['id', 'nama_lengkap'])
            ->orderBy('nama_lengkap')
            ->get()
            ->map(static fn (object $row): array => (array) $row)
            ->values()
            ->all();

        return Inertia::render('Academic/Piket/Index', [
            'piket' => $piket,
            'guru' => $guru,
            'tahunAktif' => $tahunAktif !== null ? (array) $tahunAktif : null,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $tahunAktifId = DB::table('tahun_ajaran')->where('is_active', true)->value('id');
        if ($tahunAktifId === null) {
            return back()->with('error', 'Aktifkan tahun ajaran terlebih dahulu.');
        }

        $validated = $request->validate([
            'tanggal' => ['required', 'date'],
            'guru_id' => ['required', 'uuid', 'exists:guru,id'],
            'keterangan' => ['nullable', 'string'],
        ]);

        /** @var User $actor */
        $actor = $request->user();

        DB::table('jadwal_piket')->insert([
            'id' => (string) Str::uuid(),
            'tahun_ajaran_id' => $tahunAktifId,
            'tanggal' => $validated['tanggal'],
            'guru_id' => $validated['guru_id'],
            'keterangan' => $validated['keterangan'] ?? null,
            'dibuat_oleh' => $actor->id,
        ]);

        return back()->with('sukses', 'Jadwal piket berhasil ditambahkan.');
    }

    public function update(Request $request, string $id): RedirectResponse
    {
        $validated = $request->validate([
            'tanggal' => ['required', 'date'],
            'guru_id' => ['required', 'uuid', 'exists:guru,id'],
            'keterangan' => ['nullable', 'string'],
        ]);

        DB::table('jadwal_piket')->where('id', $id)->update([
            'tanggal' => $validated['tanggal'],
            'guru_id' => $validated['guru_id'],
            'keterangan' => $validated['keterangan'] ?? null,
        ]);

        return back()->with('sukses', 'Jadwal piket berhasil diperbarui.');
    }

    public function destroy(string $id): RedirectResponse
    {
        DB::table('jadwal_piket')->where('id', $id)->delete();

        return back()->with('sukses', 'Jadwal piket berhasil dihapus.');
    }
}
