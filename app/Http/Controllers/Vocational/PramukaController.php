<?php

namespace App\Http\Controllers\Vocational;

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

final class PramukaController extends Controller
{
    /** Halaman saja; data dimuat lewat API JSON (lihat routes/web.php). */
    public function absensi(): Response
    {
        return Inertia::render('Pramuka/Absensi/Index');
    }

    public function simpanAbsensi(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'kelas_tahun_ajaran_id' => ['required', 'uuid', 'exists:kelas_tahun_ajaran,id'],
            'tanggal' => ['required', 'date'],
            'deskripsi' => ['nullable', 'string', 'max:255'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.siswa_id' => ['required', 'uuid', 'exists:siswa,id'],
            'items.*.status' => ['required', Rule::in(['hadir', 'izin', 'sakit', 'alpa'])],
            'items.*.keterangan' => ['nullable', 'string', 'max:255'],
        ]);

        /** @var User $actor */
        $actor = $request->user();

        $kegiatan = DB::table('kegiatan_pramuka')
            ->where('kelas_tahun_ajaran_id', $validated['kelas_tahun_ajaran_id'])
            ->where('tanggal', $validated['tanggal'])
            ->first();

        if ($kegiatan === null) {
            $kegiatanId = (string) Str::uuid();
            DB::table('kegiatan_pramuka')->insert([
                'id' => $kegiatanId,
                'kelas_tahun_ajaran_id' => $validated['kelas_tahun_ajaran_id'],
                'tanggal' => $validated['tanggal'],
                'deskripsi' => $validated['deskripsi'] ?? null,
                'dibuat_oleh' => $actor->id,
            ]);
        } else {
            $kegiatanId = is_string($kegiatan->id) ? $kegiatan->id : '';
            DB::table('kegiatan_pramuka')->where('id', $kegiatanId)->update([
                'deskripsi' => $validated['deskripsi'] ?? $kegiatan->deskripsi,
            ]);
        }

        /** @var array<int, array{siswa_id: string, status: string, keterangan?: string|null}> $items */
        $items = $validated['items'];
        foreach ($items as $item) {
            $existing = DB::table('absensi_pramuka')
                ->where('kegiatan_id', $kegiatanId)
                ->where('siswa_id', $item['siswa_id'])
                ->first();

            if ($existing === null) {
                DB::table('absensi_pramuka')->insert([
                    'id' => (string) Str::uuid(),
                    'kegiatan_id' => $kegiatanId,
                    'siswa_id' => $item['siswa_id'],
                    'status' => $item['status'],
                    'keterangan' => $item['keterangan'] ?? null,
                ]);
            } else {
                DB::table('absensi_pramuka')->where('id', $existing->id)->update([
                    'status' => $item['status'],
                    'keterangan' => $item['keterangan'] ?? null,
                ]);
            }
        }

        return back()->with('sukses', 'Absensi pramuka berhasil disimpan.');
    }

    /** Halaman saja; data dimuat lewat API JSON (lihat routes/web.php). */
    public function silabus(): Response
    {
        return Inertia::render('Pramuka/Silabus/Index');
    }

    public function storeSilabus(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'judul_kegiatan' => ['required', 'string', 'max:255'],
            'tanggal' => ['required', 'date'],
            'file' => ['nullable', 'file', 'mimes:pdf,doc,docx', 'max:10240'],
        ]);

        /** @var User $actor */
        $actor = $request->user();
        $fileData = $this->uploadDokumen($request, 'pramuka/silabus');

        DB::table('silabus_pramuka')->insert([
            'id' => (string) Str::uuid(),
            'judul_kegiatan' => $request->string('judul_kegiatan')->trim()->value(),
            'tanggal' => $validated['tanggal'],
            ...$fileData,
            'dibuat_oleh' => $actor->id,
        ]);

        return back()->with('sukses', 'Silabus pramuka berhasil ditambahkan.');
    }

    public function destroySilabus(string $id): RedirectResponse
    {
        DB::table('silabus_pramuka')->where('id', $id)->delete();

        return back()->with('sukses', 'Silabus pramuka berhasil dihapus.');
    }

    /** Halaman saja; data dimuat lewat API JSON (lihat routes/web.php). */
    public function laporan(): Response
    {
        return Inertia::render('Pramuka/Laporan/Index');
    }

    public function storeLaporan(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'judul' => ['required', 'string', 'max:255'],
            'deskripsi' => ['nullable', 'string'],
            'tanggal' => ['required', 'date'],
            'file' => ['nullable', 'file', 'mimes:pdf,doc,docx,jpg,jpeg,png', 'max:10240'],
        ]);

        /** @var User $actor */
        $actor = $request->user();
        $fileData = $this->uploadDokumen($request, 'pramuka/laporan');

        DB::table('laporan_pramuka')->insert([
            'id' => (string) Str::uuid(),
            'judul' => $request->string('judul')->trim()->value(),
            'deskripsi' => $validated['deskripsi'] ?? null,
            'tanggal' => $validated['tanggal'],
            ...$fileData,
            'dibuat_oleh' => $actor->id,
        ]);

        return back()->with('sukses', 'Laporan kegiatan pramuka berhasil ditambahkan.');
    }

    public function destroyLaporan(string $id): RedirectResponse
    {
        DB::table('laporan_pramuka')->where('id', $id)->delete();

        return back()->with('sukses', 'Laporan kegiatan pramuka berhasil dihapus.');
    }

    /**
     * @return array{file_path: string|null, file_nama: string|null, file_mime: string|null}
     */
    private function uploadDokumen(Request $request, string $folder): array
    {
        if (! $request->hasFile('file')) {
            return ['file_path' => null, 'file_nama' => null, 'file_mime' => null];
        }

        /** @var UploadedFile $file */
        $file = $request->file('file');
        $ext = $file->guessExtension() ?? 'pdf';
        $path = $file->storeAs($folder, Str::uuid().'.'.$ext, 'public');

        return [
            'file_path' => '/storage/'.$path,
            'file_nama' => $file->getClientOriginalName(),
            'file_mime' => $file->getMimeType(),
        ];
    }
}
