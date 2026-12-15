<?php

namespace App\Http\Controllers\Wali;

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

final class KebersihanKelasController extends Controller
{
    public function __construct(private readonly WaliKelasHelper $helper) {}

    /** Halaman saja; data dimuat lewat API JSON (lihat routes/web.php). */
    public function index(): Response
    {
        return Inertia::render('Wali/KebersihanKelas/Index');
    }

    public function store(Request $request): RedirectResponse
    {
        /** @var User $user */
        $user = $request->user();
        $rombel = $this->helper->rombelAktif($user);
        if ($rombel === null) {
            return back()->with('error', 'Anda belum memiliki rombel aktif sebagai wali kelas.');
        }

        $opsi = Rule::in(['bersih', 'cukup', 'kotor']);
        $validated = $request->validate([
            'tanggal' => ['required', 'date'],
            'meja_kursi' => ['required', $opsi],
            'lantai' => ['required', $opsi],
            'papan_tulis' => ['required', $opsi],
            'jendela_pintu' => ['required', $opsi],
            'sampah' => ['required', $opsi],
            'catatan' => ['nullable', 'string'],
            'foto' => ['nullable', 'image', 'max:5120'],
        ]);

        $fotoUrl = null;
        if ($request->hasFile('foto')) {
            /** @var UploadedFile $file */
            $file = $request->file('foto');
            $ext = $file->guessExtension() ?? 'jpg';
            $fotoUrl = '/storage/'.$file->storeAs('kebersihan', Str::uuid().'.'.$ext, 'public');
        }

        DB::table('kebersihan_kelas')->insert([
            'id' => (string) Str::uuid(),
            'kelas_tahun_ajaran_id' => $rombel['id'],
            'tanggal' => $validated['tanggal'],
            'meja_kursi' => $validated['meja_kursi'],
            'lantai' => $validated['lantai'],
            'papan_tulis' => $validated['papan_tulis'],
            'jendela_pintu' => $validated['jendela_pintu'],
            'sampah' => $validated['sampah'],
            'catatan' => $validated['catatan'] ?? null,
            'foto_url' => $fotoUrl,
            'dinilai_oleh' => $user->id,
        ]);

        return back()->with('sukses', 'Penilaian kebersihan kelas berhasil disimpan.');
    }

    public function destroy(string $id): RedirectResponse
    {
        DB::table('kebersihan_kelas')->where('id', $id)->delete();

        return back()->with('sukses', 'Data kebersihan kelas berhasil dihapus.');
    }
}
