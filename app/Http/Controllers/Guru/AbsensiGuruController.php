<?php

namespace App\Http\Controllers\Guru;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

final class AbsensiGuruController extends Controller
{
    /** Halaman Absensi Guru; data dimuat lewat API `/guru/absensi-guru/*` (AbsensiGuruApiController). */
    public function index(): Response
    {
        return Inertia::render('Guru/AbsensiGuru/Index');
    }

    public function simpan(Request $request): RedirectResponse
    {
        /** @var User $user */
        $user = $request->user();
        if ($user->guru_id === null) {
            return back()->with('error', 'Akun ini belum terhubung ke data guru.');
        }

        $validated = $request->validate([
            'aksi' => ['required', Rule::in(['masuk', 'pulang', 'izin'])],
            'status' => ['nullable', Rule::in(['hadir', 'izin', 'sakit', 'alpa', 'terlambat'])],
            'keterangan' => ['nullable', 'string', 'max:500'],
            'foto' => ['nullable', 'image', 'max:5120'],
        ]);

        $hariIni = now()->toDateString();
        $existing = DB::table('absensi_guru')
            ->where('guru_id', $user->guru_id)
            ->where('tanggal', $hariIni)
            ->first();

        $fotoUrl = null;
        if ($request->hasFile('foto')) {
            /** @var UploadedFile $file */
            $file = $request->file('foto');
            $ekstensi = $file->guessExtension() ?? 'jpg';
            $path = $file->storeAs('absensi-guru', Str::uuid().'.'.$ekstensi, 'public');
            $fotoUrl = '/storage/'.$path;
        }

        if ($validated['aksi'] === 'pulang') {
            if ($existing === null) {
                return back()->with('error', 'Anda belum mencatat absen masuk hari ini.');
            }
            DB::table('absensi_guru')->where('id', $existing->id)->update([
                'jam_keluar' => now(),
                'foto_pulang' => $fotoUrl ?? $existing->foto_pulang,
            ]);

            return back()->with('sukses', 'Absen pulang berhasil dicatat.');
        }

        $status = $validated['aksi'] === 'izin'
            ? ($validated['status'] ?? 'izin')
            : ($validated['status'] ?? 'hadir');

        if ($existing === null) {
            DB::table('absensi_guru')->insert([
                'id' => (string) Str::uuid(),
                'guru_id' => $user->guru_id,
                'tanggal' => $hariIni,
                'jam_masuk' => $validated['aksi'] === 'masuk' ? now() : null,
                'foto' => $fotoUrl,
                'status' => $status,
                'keterangan' => $validated['keterangan'] ?? null,
            ]);
        } else {
            DB::table('absensi_guru')->where('id', $existing->id)->update([
                'jam_masuk' => $validated['aksi'] === 'masuk' ? ($existing->jam_masuk ?? now()) : $existing->jam_masuk,
                'foto' => $fotoUrl ?? $existing->foto,
                'status' => $status,
                'keterangan' => $validated['keterangan'] ?? $existing->keterangan,
            ]);
        }

        return back()->with('sukses', 'Absensi guru hari ini berhasil disimpan.');
    }
}
