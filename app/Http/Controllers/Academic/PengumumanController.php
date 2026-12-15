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

final class PengumumanController extends Controller
{
    public function index(): Response
    {
        $pengumuman = DB::table('pengumuman as p')
            ->leftJoin('users as u', 'u.id', '=', 'p.dibuat_oleh')
            ->select([
                'p.id',
                'p.judul',
                'p.isi',
                'p.tanggal_berakhir',
                'p.created_at',
                'u.nama_lengkap as pembuat_nama',
            ])
            ->orderByDesc('p.created_at')
            ->get()
            ->map(static fn (object $row): array => (array) $row)
            ->values()
            ->all();

        return Inertia::render('Academic/Pengumuman/Index', [
            'pengumuman' => $pengumuman,
        ]);
    }

    public function show(string $id): Response
    {
        $item = DB::table('pengumuman as p')
            ->leftJoin('users as u', 'u.id', '=', 'p.dibuat_oleh')
            ->select([
                'p.id',
                'p.judul',
                'p.isi',
                'p.tanggal_berakhir',
                'p.created_at',
                'u.nama_lengkap as pembuat_nama',
            ])
            ->where('p.id', $id)
            ->first();

        abort_if($item === null, 404);

        return Inertia::render('Academic/Pengumuman/Show', [
            'pengumuman' => (array) $item,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'judul' => ['required', 'string', 'max:255'],
            'isi' => ['nullable', 'string'],
            'tanggal_berakhir' => ['nullable', 'date'],
        ]);

        /** @var User $actor */
        $actor = $request->user();

        DB::table('pengumuman')->insert([
            'id' => (string) Str::uuid(),
            'judul' => $request->string('judul')->trim()->value(),
            'isi' => $validated['isi'] ?? null,
            'tanggal_berakhir' => $validated['tanggal_berakhir'] ?? null,
            'dibuat_oleh' => $actor->id,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return back()->with('sukses', 'Pengumuman berhasil ditambahkan.');
    }

    public function update(Request $request, string $id): RedirectResponse
    {
        $validated = $request->validate([
            'judul' => ['required', 'string', 'max:255'],
            'isi' => ['nullable', 'string'],
            'tanggal_berakhir' => ['nullable', 'date'],
        ]);

        DB::table('pengumuman')->where('id', $id)->update([
            'judul' => $request->string('judul')->trim()->value(),
            'isi' => $validated['isi'] ?? null,
            'tanggal_berakhir' => $validated['tanggal_berakhir'] ?? null,
            'updated_at' => now(),
        ]);

        return back()->with('sukses', 'Pengumuman berhasil diperbarui.');
    }

    public function destroy(string $id): RedirectResponse
    {
        DB::table('pengumuman')->where('id', $id)->delete();

        return back()->with('sukses', 'Pengumuman berhasil dihapus.');
    }
}
