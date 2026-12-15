<?php

namespace App\Http\Controllers\Academic;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

final class ArsipSuratController extends Controller
{
    public function index(): Response
    {
        $arsip = DB::table('arsip_surat as a')
            ->leftJoin('arsip_surat as prev', 'prev.id', '=', 'a.menggantikan_id')
            ->leftJoin('users as u', 'u.id', '=', 'a.diunggah_oleh')
            ->select([
                'a.id',
                'a.nomor_surat',
                'a.judul',
                'a.kategori',
                'a.tanggal_surat',
                'a.file_url',
                'a.file_name',
                'a.file_mime',
                'a.menggantikan_id',
                'prev.nomor_surat as menggantikan_nomor',
                'u.nama_lengkap as pengunggah_nama',
                'a.created_at',
            ])
            ->orderByDesc('a.tanggal_surat')
            ->orderByDesc('a.created_at')
            ->get()
            ->map(static fn (object $row): array => (array) $row)
            ->values()
            ->all();

        return Inertia::render('Academic/ArsipSurat/Index', [
            'arsip' => $arsip,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'nomor_surat' => ['required', 'string', 'max:100', 'unique:arsip_surat,nomor_surat'],
            'judul' => ['required', 'string', 'max:255'],
            'kategori' => ['nullable', 'string', 'max:100'],
            'tanggal_surat' => ['required', 'date'],
            'menggantikan_id' => ['nullable', 'uuid', 'exists:arsip_surat,id'],
            'file' => ['required', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:10240'],
        ]);

        /** @var UploadedFile $file */
        $file = $request->file('file');
        $ekstensi = $file->guessExtension() ?? 'pdf';
        $namaAcak = Str::uuid().'.'.$ekstensi;
        $path = $file->storeAs('arsip-surat', $namaAcak, 'public');

        /** @var User $actor */
        $actor = $request->user();

        DB::table('arsip_surat')->insert([
            'id' => (string) Str::uuid(),
            'nomor_surat' => $request->string('nomor_surat')->trim()->value(),
            'judul' => $request->string('judul')->trim()->value(),
            'kategori' => $validated['kategori'] ?? null,
            'tanggal_surat' => $validated['tanggal_surat'],
            'file_url' => '/storage/'.$path,
            'file_name' => $file->getClientOriginalName(),
            'file_mime' => $file->getMimeType(),
            'menggantikan_id' => $validated['menggantikan_id'] ?? null,
            'diunggah_oleh' => $actor->id,
            'created_at' => now(),
        ]);

        return back()->with('sukses', 'Arsip surat berhasil disimpan (bersifat permanen/read-only).');
    }
}
