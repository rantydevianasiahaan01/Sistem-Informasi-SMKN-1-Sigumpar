<?php

namespace App\Http\Controllers\Wali;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

final class ParentingController extends Controller
{
    public function __construct(private readonly WaliKelasHelper $helper) {}

    /** Halaman saja; data dimuat lewat API JSON (lihat routes/web.php). */
    public function index(): Response
    {
        return Inertia::render('Wali/Parenting/Index');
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
            'kehadiran_ortu' => ['nullable', 'integer', 'min:0'],
            'agenda' => ['required', 'string', 'max:255'],
            'ringkasan' => ['nullable', 'string'],
            'foto' => ['nullable', 'image', 'max:5120'],
        ]);

        $fotoUrl = null;
        if ($request->hasFile('foto')) {
            /** @var UploadedFile $file */
            $file = $request->file('foto');
            $ext = $file->guessExtension() ?? 'jpg';
            $fotoUrl = '/storage/'.$file->storeAs('parenting', Str::uuid().'.'.$ext, 'public');
        }

        DB::table('catatan_parenting')->insert([
            'id' => (string) Str::uuid(),
            'kelas_tahun_ajaran_id' => $rombel['id'],
            'tanggal' => $validated['tanggal'],
            'kehadiran_ortu' => $validated['kehadiran_ortu'] ?? 0,
            'agenda' => $request->string('agenda')->trim()->value(),
            'ringkasan' => $validated['ringkasan'] ?? null,
            'dokumentasi_url' => $fotoUrl,
            'dibuat_oleh' => $user->id,
        ]);

        return back()->with('sukses', 'Catatan parenting berhasil ditambahkan.');
    }

    public function destroy(string $id): RedirectResponse
    {
        DB::table('catatan_parenting')->where('id', $id)->delete();

        return back()->with('sukses', 'Catatan parenting berhasil dihapus.');
    }
}
