<?php

namespace App\Http\Controllers\Guru;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

final class PerangkatPembelajaranController extends Controller
{
    /** Halaman Perangkat Pembelajaran; data dimuat lewat API `/guru/perangkat/*` (PerangkatApiController). */
    public function index(): Response
    {
        return Inertia::render('Guru/PerangkatPembelajaran/Index');
    }

    public function store(Request $request): RedirectResponse
    {
        /** @var User $user */
        $user = $request->user();
        if ($user->guru_id === null) {
            return back()->with('error', 'Akun ini belum terhubung ke data guru.');
        }

        $validated = $request->validate([
            'nama_dokumen' => ['required', 'string', 'max:200'],
            'jenis_dokumen' => ['required', 'string', 'max:50'],
            'mapel_id' => ['nullable', 'uuid', 'exists:mata_pelajaran,id'],
            'parent_id' => ['nullable', 'uuid', 'exists:perangkat_pembelajaran,id'],
            'file' => ['required', 'file', 'mimes:pdf,doc,docx', 'max:10240'],
        ]);

        $versi = 1;
        if (! empty($validated['parent_id'])) {
            $parent = DB::table('perangkat_pembelajaran')->where('id', $validated['parent_id'])->first();
            if ($parent !== null && is_numeric($parent->versi)) {
                $versi = ((int) $parent->versi) + 1;
            }
        }

        /** @var UploadedFile $file */
        $file = $request->file('file');
        $ekstensi = $file->guessExtension() ?? 'pdf';
        $path = $file->storeAs('perangkat-pembelajaran', Str::uuid().'.'.$ekstensi, 'public');

        DB::table('perangkat_pembelajaran')->insert([
            'id' => (string) Str::uuid(),
            'guru_id' => $user->guru_id,
            'mapel_id' => $validated['mapel_id'] ?? null,
            'nama_dokumen' => $request->string('nama_dokumen')->trim()->value(),
            'jenis_dokumen' => $request->string('jenis_dokumen')->trim()->value(),
            'file_name' => $file->getClientOriginalName(),
            'file_path' => '/storage/'.$path,
            'file_mime' => $file->getMimeType(),
            'versi' => $versi,
            'parent_id' => $validated['parent_id'] ?? null,
            'tanggal_upload' => now(),
        ]);

        return back()->with('sukses', 'Perangkat pembelajaran berhasil diunggah.');
    }

    public function destroy(Request $request, string $id): RedirectResponse
    {
        /** @var User $user */
        $user = $request->user();
        DB::table('perangkat_pembelajaran')
            ->where('id', $id)
            ->where('guru_id', $user->guru_id)
            ->delete();

        return back()->with('sukses', 'Perangkat pembelajaran berhasil dihapus.');
    }
}
