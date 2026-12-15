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

final class UpacaraController extends Controller
{
    public function index(): Response
    {
        $upacara = DB::table('jadwal_upacara as ju')
            ->leftJoin('guru as g', 'g.id', '=', 'ju.petugas_guru_id')
            ->select([
                'ju.id',
                'ju.tanggal',
                'ju.petugas_guru_id',
                'ju.tugas',
                'ju.keterangan',
                'g.nama_lengkap as petugas_nama',
            ])
            ->orderByDesc('ju.tanggal')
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

        return Inertia::render('Academic/Upacara/Index', [
            'upacara' => $upacara,
            'guru' => $guru,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'tanggal' => ['required', 'date'],
            'petugas_guru_id' => ['nullable', 'uuid', 'exists:guru,id'],
            'tugas' => ['required', 'string', 'max:150'],
            'keterangan' => ['nullable', 'string'],
        ]);

        /** @var User $actor */
        $actor = $request->user();

        DB::table('jadwal_upacara')->insert([
            'id' => (string) Str::uuid(),
            'tanggal' => $validated['tanggal'],
            'petugas_guru_id' => $validated['petugas_guru_id'] ?? null,
            'tugas' => $request->string('tugas')->trim()->value(),
            'keterangan' => $validated['keterangan'] ?? null,
            'dibuat_oleh' => $actor->id,
        ]);

        return back()->with('sukses', 'Jadwal upacara berhasil ditambahkan.');
    }

    public function update(Request $request, string $id): RedirectResponse
    {
        $validated = $request->validate([
            'tanggal' => ['required', 'date'],
            'petugas_guru_id' => ['nullable', 'uuid', 'exists:guru,id'],
            'tugas' => ['required', 'string', 'max:150'],
            'keterangan' => ['nullable', 'string'],
        ]);

        DB::table('jadwal_upacara')->where('id', $id)->update([
            'tanggal' => $validated['tanggal'],
            'petugas_guru_id' => $validated['petugas_guru_id'] ?? null,
            'tugas' => $request->string('tugas')->trim()->value(),
            'keterangan' => $validated['keterangan'] ?? null,
        ]);

        return back()->with('sukses', 'Jadwal upacara berhasil diperbarui.');
    }

    public function destroy(string $id): RedirectResponse
    {
        DB::table('jadwal_upacara')->where('id', $id)->delete();

        return back()->with('sukses', 'Jadwal upacara berhasil dihapus.');
    }
}
