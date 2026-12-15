<?php

namespace App\Http\Controllers\Vocational;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

final class UkkController extends Controller
{
    /** Halaman saja; data dimuat lewat API JSON `/vokasi/api/*`. */
    public function soal(): Response
    {
        return Inertia::render('Vokasi/Ukk/Soal');
    }

    public function storeSoal(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'kelas_tahun_ajaran_id' => ['required', 'uuid', 'exists:kelas_tahun_ajaran,id'],
            'judul_tugas' => ['required', 'string', 'max:255'],
            'instruksi' => ['required', 'string'],
            'file' => ['nullable', 'file', 'mimes:pdf,doc,docx', 'max:10240'],
        ]);

        $filePath = null;
        $fileNama = null;
        $fileMime = null;
        if ($request->hasFile('file')) {
            /** @var UploadedFile $file */
            $file = $request->file('file');
            $ext = $file->guessExtension() ?? 'pdf';
            $filePath = '/storage/'.$file->storeAs('ukk/soal', Str::uuid().'.'.$ext, 'public');
            $fileNama = $file->getClientOriginalName();
            $fileMime = $file->getMimeType();
        }

        DB::table('soal_ukk')->insert([
            'id' => (string) Str::uuid(),
            'kelas_tahun_ajaran_id' => $validated['kelas_tahun_ajaran_id'],
            'judul_tugas' => $request->string('judul_tugas')->trim()->value(),
            'instruksi' => $validated['instruksi'],
            'file_path' => $filePath,
            'file_nama' => $fileNama,
            'file_mime' => $fileMime,
        ]);

        return back()->with('sukses', 'Soal UKK berhasil ditambahkan.');
    }

    public function destroySoal(string $id): RedirectResponse
    {
        DB::table('soal_ukk')->where('id', $id)->delete();

        return back()->with('sukses', 'Soal UKK berhasil dihapus.');
    }

    /** Halaman saja; data dimuat lewat API JSON `/vokasi/api/*`. */
    public function progres(): Response
    {
        return Inertia::render('Vokasi/Ukk/Progres');
    }

    public function storeProgres(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'siswa_id' => ['required', 'uuid', 'exists:siswa,id'],
            'soal_id' => ['required', 'uuid', 'exists:soal_ukk,id'],
            'tahap' => ['required', 'string', 'max:255'],
            'deskripsi' => ['nullable', 'string'],
            'tanggal' => ['required', 'date'],
        ]);

        DB::table('progres_ukk')->insert([
            'id' => (string) Str::uuid(),
            'siswa_id' => $validated['siswa_id'],
            'soal_id' => $validated['soal_id'],
            'tahap' => $request->string('tahap')->trim()->value(),
            'deskripsi' => $validated['deskripsi'] ?? null,
            'tanggal' => $validated['tanggal'],
        ]);

        return back()->with('sukses', 'Progres UKK berhasil dicatat.');
    }

    /** Halaman saja; data dimuat lewat API JSON `/vokasi/api/*`. */
    public function nilai(): Response
    {
        return Inertia::render('Vokasi/Ukk/Nilai');
    }

    public function storeNilai(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'siswa_id' => ['required', 'uuid', 'exists:siswa,id'],
            'soal_id' => ['required', 'uuid', 'exists:soal_ukk,id'],
            'nilai_praktik' => ['required', 'numeric', 'min:0', 'max:100'],
            'nilai_sikap' => ['required', 'numeric', 'min:0', 'max:100'],
            'catatan_penguji' => ['nullable', 'string'],
        ]);

        /** @var User $actor */
        $actor = $request->user();

        $existing = DB::table('nilai_ukk')
            ->where('siswa_id', $validated['siswa_id'])
            ->where('soal_id', $validated['soal_id'])
            ->first();

        $data = [
            'nilai_praktik' => $validated['nilai_praktik'],
            'nilai_sikap' => $validated['nilai_sikap'],
            'catatan_penguji' => $validated['catatan_penguji'] ?? null,
            'dinilai_oleh' => $actor->id,
        ];

        if ($existing === null) {
            DB::table('nilai_ukk')->insert([
                'id' => (string) Str::uuid(),
                'siswa_id' => $validated['siswa_id'],
                'soal_id' => $validated['soal_id'],
                ...$data,
            ]);
        } else {
            DB::table('nilai_ukk')->where('id', $existing->id)->update($data);
        }

        return back()->with('sukses', 'Nilai UKK berhasil disimpan.');
    }

    /** Halaman saja; data dimuat lewat API JSON `/vokasi/api/*`. */
    public function sertifikat(): Response
    {
        return Inertia::render('Vokasi/Ukk/Sertifikat');
    }

    public function storeSertifikat(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'siswa_id' => ['required', 'uuid', 'exists:siswa,id'],
            'nomor_sertifikat' => ['required', 'string', 'max:100', 'unique:sertifikat_ukk,nomor_sertifikat'],
            'tanggal_terbit' => ['required', 'date'],
            'predikat' => ['required', 'string', 'max:50'],
            'file' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:10240'],
        ]);

        $filePath = null;
        $fileNama = null;
        $fileMime = null;
        if ($request->hasFile('file')) {
            /** @var UploadedFile $file */
            $file = $request->file('file');
            $ext = $file->guessExtension() ?? 'pdf';
            $filePath = '/storage/'.$file->storeAs('ukk/sertifikat', Str::uuid().'.'.$ext, 'public');
            $fileNama = $file->getClientOriginalName();
            $fileMime = $file->getMimeType();
        }

        DB::table('sertifikat_ukk')->insert([
            'id' => (string) Str::uuid(),
            'siswa_id' => $validated['siswa_id'],
            'nomor_sertifikat' => $request->string('nomor_sertifikat')->trim()->value(),
            'tanggal_terbit' => $validated['tanggal_terbit'],
            'predikat' => $validated['predikat'],
            'file_path' => $filePath,
            'file_nama' => $fileNama,
            'file_mime' => $fileMime,
        ]);

        return back()->with('sukses', 'Sertifikat UKK berhasil diterbitkan.');
    }
}
