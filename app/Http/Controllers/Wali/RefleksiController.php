<?php

namespace App\Http\Controllers\Wali;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

final class RefleksiController extends Controller
{
    public function __construct(private readonly WaliKelasHelper $helper) {}

    /** Halaman saja; data dimuat lewat API JSON (lihat routes/web.php). */
    public function index(): Response
    {
        return Inertia::render('Wali/Refleksi/Index');
    }

    public function store(Request $request): RedirectResponse
    {
        /** @var User $user */
        $user = $request->user();
        $rombel = $this->helper->rombelAktif($user);
        if ($rombel === null) {
            return back()->with('error', 'Anda belum memiliki rombel aktif sebagai wali kelas.');
        }

        $validated = $request->validate([
            'tanggal' => ['required', 'date'],
            'capaian' => ['required', 'string'],
            'tantangan' => ['nullable', 'string'],
            'rencana' => ['nullable', 'string'],
        ]);

        DB::table('refleksi_wali_kelas')->insert([
            'id' => (string) Str::uuid(),
            'kelas_tahun_ajaran_id' => $rombel['id'],
            'tanggal' => $validated['tanggal'],
            'capaian' => $validated['capaian'],
            'tantangan' => $validated['tantangan'] ?? null,
            'rencana' => $validated['rencana'] ?? null,
            'dibuat_oleh' => $user->id,
        ]);

        return back()->with('sukses', 'Refleksi wali kelas berhasil disimpan.');
    }

    public function destroy(string $id): RedirectResponse
    {
        DB::table('refleksi_wali_kelas')->where('id', $id)->delete();

        return back()->with('sukses', 'Refleksi wali kelas berhasil dihapus.');
    }
}
