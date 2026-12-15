<?php

namespace App\Http\Controllers\Guru;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

final class AbsensiSiswaController extends Controller
{
    /** Halaman Absensi Siswa; data dimuat lewat API `/guru/absensi-siswa/*` (AbsensiSiswaApiController). */
    public function index(): Response
    {
        return Inertia::render('Guru/AbsensiSiswa/Index');
    }

    public function simpan(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'jadwal_id' => ['required', 'uuid', 'exists:jadwal_mengajar,id'],
            'tanggal' => ['required', 'date'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.siswa_id' => ['required', 'uuid', 'exists:siswa,id'],
            'items.*.status' => ['required', Rule::in(['hadir', 'izin', 'sakit', 'alpa', 'terlambat'])],
            'items.*.keterangan' => ['nullable', 'string', 'max:255'],
        ]);

        /** @var User $actor */
        $actor = $request->user();

        /** @var array<int, array{siswa_id: string, status: string, keterangan?: string|null}> $items */
        $items = $validated['items'];

        foreach ($items as $item) {
            $existing = DB::table('absensi_siswa')
                ->where('siswa_id', $item['siswa_id'])
                ->where('jadwal_id', $validated['jadwal_id'])
                ->where('tanggal', $validated['tanggal'])
                ->first();

            if ($existing === null) {
                DB::table('absensi_siswa')->insert([
                    'id' => (string) Str::uuid(),
                    'jadwal_id' => $validated['jadwal_id'],
                    'siswa_id' => $item['siswa_id'],
                    'tanggal' => $validated['tanggal'],
                    'status' => $item['status'],
                    'keterangan' => $item['keterangan'] ?? null,
                    'dicatat_oleh' => $actor->id,
                ]);
            } else {
                DB::table('absensi_siswa')->where('id', $existing->id)->update([
                    'status' => $item['status'],
                    'keterangan' => $item['keterangan'] ?? null,
                    'dicatat_oleh' => $actor->id,
                ]);
            }
        }

        return back()->with('sukses', 'Absensi siswa berhasil disimpan.');
    }
}
