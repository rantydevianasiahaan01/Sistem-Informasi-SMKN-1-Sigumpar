<?php

namespace App\Http\Controllers\Academic;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

final class MapelController extends Controller
{
    public function index(): Response
    {
        $mapel = DB::table('mata_pelajaran')
            ->select(['id', 'kode', 'nama_mapel', 'kkm'])
            ->orderBy('nama_mapel')
            ->get()
            ->map(static fn (object $row): array => [
                'id' => $row->id,
                'kode' => $row->kode,
                'nama_mapel' => $row->nama_mapel,
                'kkm' => is_numeric($row->kkm) ? (int) $row->kkm : 75,
            ])
            ->values()
            ->all();

        return Inertia::render('Academic/Mapel/Index', [
            'mapel' => $mapel,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'kode' => ['nullable', 'string', 'max:20', 'unique:mata_pelajaran,kode'],
            'nama_mapel' => ['required', 'string', 'max:100'],
            'kkm' => ['required', 'integer', 'min:0', 'max:100'],
        ]);

        DB::table('mata_pelajaran')->insert([
            'id' => (string) Str::uuid(),
            'kode' => $validated['kode'] ?? null,
            'nama_mapel' => $request->string('nama_mapel')->trim()->value(),
            'kkm' => $request->integer('kkm'),
        ]);

        return back()->with('sukses', 'Mata pelajaran berhasil ditambahkan.');
    }

    public function update(Request $request, string $id): RedirectResponse
    {
        $validated = $request->validate([
            'kode' => ['nullable', 'string', 'max:20', Rule::unique('mata_pelajaran', 'kode')->ignore($id)],
            'nama_mapel' => ['required', 'string', 'max:100'],
            'kkm' => ['required', 'integer', 'min:0', 'max:100'],
        ]);

        DB::table('mata_pelajaran')->where('id', $id)->update([
            'kode' => $validated['kode'] ?? null,
            'nama_mapel' => $request->string('nama_mapel')->trim()->value(),
            'kkm' => $request->integer('kkm'),
        ]);

        return back()->with('sukses', 'Mata pelajaran berhasil diperbarui.');
    }

    public function destroy(string $id): RedirectResponse
    {
        if (DB::table('pengampu')->where('mapel_id', $id)->exists()) {
            return back()->with('error', 'Mata pelajaran masih dipakai pada data pengampu.');
        }

        DB::table('mata_pelajaran')->where('id', $id)->delete();

        return back()->with('sukses', 'Mata pelajaran berhasil dihapus.');
    }
}
