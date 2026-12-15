<?php

namespace App\Http\Controllers\Academic;

use App\Http\Controllers\Controller;
use App\Http\Requests\Academic\StoreTahunAjaranRequest;
use App\Http\Requests\Academic\UpdateTahunAjaranRequest;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

final class TahunAjaranController extends Controller
{
    public function index(): Response
    {
        $items = DB::table('tahun_ajaran')
            ->select(['id', 'label', 'tanggal_mulai', 'tanggal_selesai', 'is_active'])
            ->orderByDesc('is_active')
            ->orderByDesc('label')
            ->get()
            ->map(static fn (object $row): array => [
                'id' => $row->id,
                'label' => $row->label,
                'tanggal_mulai' => $row->tanggal_mulai,
                'tanggal_selesai' => $row->tanggal_selesai,
                'is_active' => (bool) $row->is_active,
            ])
            ->values()
            ->all();

        return Inertia::render('Academic/TahunAjaran/Index', [
            'tahunAjaran' => $items,
        ]);
    }

    public function store(StoreTahunAjaranRequest $request): RedirectResponse
    {
        $isActive = $request->boolean('is_active');

        DB::transaction(function () use ($request, $isActive): void {
            if ($isActive) {
                DB::table('tahun_ajaran')->update(['is_active' => false]);
            }

            DB::table('tahun_ajaran')->insert([
                'id' => (string) Str::uuid(),
                'label' => trim((string) $request->string('label')),
                'tanggal_mulai' => $request->input('tanggal_mulai'),
                'tanggal_selesai' => $request->input('tanggal_selesai'),
                'is_active' => $isActive,
            ]);
        });

        return back()->with('sukses', 'Tahun ajaran berhasil ditambahkan.');
    }

    public function update(UpdateTahunAjaranRequest $request, string $id): RedirectResponse
    {
        $isActive = $request->boolean('is_active');

        DB::transaction(function () use ($request, $id, $isActive): void {
            if ($isActive) {
                DB::table('tahun_ajaran')->where('id', '!=', $id)->update(['is_active' => false]);
            }

            DB::table('tahun_ajaran')
                ->where('id', $id)
                ->update([
                    'label' => trim((string) $request->string('label')),
                    'tanggal_mulai' => $request->input('tanggal_mulai'),
                    'tanggal_selesai' => $request->input('tanggal_selesai'),
                    'is_active' => $isActive,
                ]);
        });

        return back()->with('sukses', 'Tahun ajaran berhasil diperbarui.');
    }

    public function activate(string $id): RedirectResponse
    {
        DB::transaction(function () use ($id): void {
            DB::table('tahun_ajaran')->update(['is_active' => false]);
            DB::table('tahun_ajaran')->where('id', $id)->update(['is_active' => true]);
        });

        return back()->with('sukses', 'Tahun ajaran diaktifkan.');
    }

    public function destroy(string $id): RedirectResponse
    {
        $row = DB::table('tahun_ajaran')->where('id', $id)->first();
        if ($row === null) {
            return back()->with('error', 'Tahun ajaran tidak ditemukan.');
        }

        if ((bool) $row->is_active) {
            return back()->with('error', 'Tahun ajaran aktif tidak dapat dihapus.');
        }

        if (DB::table('kelas_tahun_ajaran')->where('tahun_ajaran_id', $id)->exists()) {
            return back()->with('error', 'Tahun ajaran masih digunakan oleh data rombel.');
        }

        DB::table('tahun_ajaran')->where('id', $id)->delete();

        return back()->with('sukses', 'Tahun ajaran berhasil dihapus.');
    }
}
