<?php

namespace App\Http\Controllers\Kepsek;

use App\Application\Academic\Services\ImportMasterService;
use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Http\UploadedFile;
use Inertia\Inertia;
use Inertia\Response;

final class KepsekController extends Controller
{
    /** Halaman Rekap Absensi Guru; data dari `/pimpinan/api/absensi-guru`. */
    public function absensiGuru(): Response
    {
        return Inertia::render('Kepsek/AbsensiGuru');
    }

    /** Halaman Rekap Absensi Siswa; data dari `/pimpinan/api` (rekap per kelas & mapel). */
    public function absensiSiswa(): Response
    {
        return Inertia::render('Kepsek/AbsensiSiswa');
    }

    /** Pemeriksaan Perangkat Ajar; data & keputusan lewat `/kepsek/api/perangkat*`. */
    public function perangkatAjar(): Response
    {
        return Inertia::render('Kepsek/PerangkatAjar');
    }

    /** Evaluasi Kinerja Guru; data & simpan lewat `/kepsek/api/evaluasi*`. Template/impor tetap di bawah. */
    public function evaluasiKinerja(): Response
    {
        return Inertia::render('Kepsek/EvaluasiKinerja');
    }

    public function templateEvaluasi(Request $request, ImportMasterService $service): HttpResponse
    {
        $format = $request->string('format')->lower()->value();
        if ($format === 'json') {
            return response($service->buatTemplateJson('evaluasi-kinerja'), 200, [
                'Content-Type' => 'application/json; charset=UTF-8',
                'Content-Disposition' => 'attachment; filename="template-evaluasi-kinerja.json"',
            ]);
        }

        return response($service->buatTemplateXlsx('evaluasi-kinerja'), 200, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition' => 'attachment; filename="template-evaluasi-kinerja.xlsx"',
        ]);
    }

    public function importEvaluasi(Request $request, ImportMasterService $service): RedirectResponse
    {
        $request->validate([
            'file' => ['required', 'file', 'max:5120'],
        ]);

        /** @var UploadedFile $file */
        $file = $request->file('file');
        $ext = mb_strtolower($file->getClientOriginalExtension());
        if (! in_array($ext, ['json', 'xlsx', 'xls', 'csv'], true)) {
            return back()->with('error', 'Format berkas harus JSON, XLSX, XLS, atau CSV.');
        }

        $baris = $service->bacaBarisDariFile($file);
        if ($baris === []) {
            return back()->with('error', 'Berkas kosong atau format kolom tidak valid.');
        }

        /** @var User $actor */
        $actor = $request->user();
        $jumlah = $service->impor('evaluasi-kinerja', $baris, $actor->id);

        return back()->with('sukses', "Berhasil mengimpor {$jumlah} data evaluasi kinerja guru.");
    }

    /** Monitoring PKL (baca saja); data dari `/pimpinan/api/vokasi/*`. */
    public function pkl(): Response
    {
        return Inertia::render('Kepsek/Pkl');
    }

    /** Monitoring UKK (baca saja); data dari `/pimpinan/api/vokasi/*`. */
    public function ukk(): Response
    {
        return Inertia::render('Kepsek/Ukk');
    }

    /** Daftar pengajuan pengembalian siswa; data dan keputusan lewat API BK (`/bk/api/pengembalian`). */
    public function persetujuanPengembalian(): Response
    {
        return Inertia::render('Kepsek/PersetujuanPengembalian');
    }

    /** Tinjau satu pengajuan lalu setujui/tolak (route lama `/kepsek/persetujuan-pengembalian/:id`). */
    public function tinjauPengembalian(string $id): Response
    {
        return Inertia::render('Kepsek/TinjauPengembalian', ['id' => $id]);
    }

    /** Rekap nilai final semua kelas; data dari `/pimpinan/api/rekap-nilai`. */
    public function rekapNilaiFinal(): Response
    {
        return Inertia::render('Kepsek/RekapNilaiFinal');
    }
}
