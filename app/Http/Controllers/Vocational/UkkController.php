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
    public function soal(): Response
    {
        $tahunAktifId = DB::table('tahun_ajaran')->where('is_active', true)->value('id');

        $soal = DB::table('soal_ukk as su')
            ->join('kelas_tahun_ajaran as kta', 'kta.id', '=', 'su.kelas_tahun_ajaran_id')
            ->join('kelas as k', 'k.id', '=', 'kta.kelas_id')
            ->when($tahunAktifId !== null, static fn ($q) => $q->where('kta.tahun_ajaran_id', $tahunAktifId))
            ->select(['su.id', 'su.judul_tugas', 'su.instruksi', 'su.file_path', 'su.file_nama', 'k.nama_kelas'])
            ->orderBy('k.nama_kelas')
            ->get()
            ->map(static fn (object $row): array => (array) $row)
            ->values()
            ->all();

        $rombel = DB::table('kelas_tahun_ajaran as kta')
            ->join('kelas as k', 'k.id', '=', 'kta.kelas_id')
            ->when($tahunAktifId !== null, static fn ($q) => $q->where('kta.tahun_ajaran_id', $tahunAktifId))
            ->select(['kta.id', 'k.nama_kelas'])
            ->orderBy('k.nama_kelas')
            ->get()
            ->map(static fn (object $row): array => (array) $row)
            ->values()
            ->all();

        return Inertia::render('Vokasi/Ukk/Soal', [
            'soal' => $soal,
            'rombel' => $rombel,
        ]);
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

    public function progres(): Response
    {
        $progres = DB::table('progres_ukk as pu')
            ->join('siswa as s', 's.id', '=', 'pu.siswa_id')
            ->join('soal_ukk as su', 'su.id', '=', 'pu.soal_id')
            ->select(['pu.id', 'pu.tahap', 'pu.deskripsi', 'pu.tanggal', 's.nama_lengkap as siswa_nama', 'su.judul_tugas'])
            ->orderByDesc('pu.tanggal')
            ->get()
            ->map(static fn (object $row): array => (array) $row)
            ->values()
            ->all();

        $siswa = DB::table('siswa')->select(['id', 'nama_lengkap'])->orderBy('nama_lengkap')->get()->map(static fn (object $r): array => (array) $r)->values()->all();
        $soal = DB::table('soal_ukk')->select(['id', 'judul_tugas'])->orderBy('judul_tugas')->get()->map(static fn (object $r): array => (array) $r)->values()->all();

        return Inertia::render('Vokasi/Ukk/Progres', [
            'progres' => $progres,
            'siswa' => $siswa,
            'soal' => $soal,
        ]);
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

    public function nilai(): Response
    {
        $nilai = DB::table('nilai_ukk as nu')
            ->join('siswa as s', 's.id', '=', 'nu.siswa_id')
            ->join('soal_ukk as su', 'su.id', '=', 'nu.soal_id')
            ->select(['nu.*', 's.nisn', 's.nama_lengkap as siswa_nama', 'su.judul_tugas'])
            ->orderBy('s.nama_lengkap')
            ->get()
            ->map(static function (object $row): array {
                $praktik = is_numeric($row->nilai_praktik) ? (float) $row->nilai_praktik : 0.0;
                $sikap = is_numeric($row->nilai_sikap) ? (float) $row->nilai_sikap : 0.0;

                return [
                    'id' => $row->id,
                    'nisn' => $row->nisn,
                    'siswa_nama' => $row->siswa_nama,
                    'judul_tugas' => $row->judul_tugas,
                    'nilai_praktik' => $row->nilai_praktik,
                    'nilai_sikap' => $row->nilai_sikap,
                    'nilai_akhir' => round(($praktik * 70.0 + $sikap * 30.0) / 100.0, 2),
                ];
            })
            ->values()
            ->all();

        $siswa = DB::table('siswa')->select(['id', 'nama_lengkap'])->orderBy('nama_lengkap')->get()->map(static fn (object $r): array => (array) $r)->values()->all();
        $soal = DB::table('soal_ukk')->select(['id', 'judul_tugas'])->orderBy('judul_tugas')->get()->map(static fn (object $r): array => (array) $r)->values()->all();

        return Inertia::render('Vokasi/Ukk/Nilai', [
            'nilai' => $nilai,
            'siswa' => $siswa,
            'soal' => $soal,
        ]);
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

    public function sertifikat(): Response
    {
        $sertifikat = DB::table('sertifikat_ukk as sc')
            ->join('siswa as s', 's.id', '=', 'sc.siswa_id')
            ->select(['sc.*', 's.nisn', 's.nama_lengkap as siswa_nama'])
            ->orderByDesc('sc.tanggal_terbit')
            ->get()
            ->map(static fn (object $row): array => (array) $row)
            ->values()
            ->all();

        $siswa = DB::table('siswa')->select(['id', 'nama_lengkap'])->orderBy('nama_lengkap')->get()->map(static fn (object $r): array => (array) $r)->values()->all();

        return Inertia::render('Vokasi/Ukk/Sertifikat', [
            'sertifikat' => $sertifikat,
            'siswa' => $siswa,
        ]);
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
