<?php

namespace App\Http\Controllers\Academic;

use App\Application\Academic\Services\ImportMasterService;
use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Http\UploadedFile;

final class ImportMasterController extends Controller
{
    public function __construct(private readonly ImportMasterService $service) {}

    public function template(Request $request, string $entitas): Response
    {
        $format = $request->string('format')->lower()->value();

        if ($format === 'json') {
            $konten = $this->service->buatTemplateJson($entitas);

            return response($konten, 200, [
                'Content-Type' => 'application/json; charset=UTF-8',
                'Content-Disposition' => "attachment; filename=\"template-{$entitas}.json\"",
            ]);
        }

        $konten = $this->service->buatTemplateXlsx($entitas);

        return response($konten, 200, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition' => "attachment; filename=\"template-{$entitas}.xlsx\"",
        ]);
    }

    public function import(Request $request, string $entitas): RedirectResponse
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

        $baris = $this->service->bacaBarisDariFile($file);
        if ($baris === []) {
            return back()->with('error', 'Berkas kosong atau format kolom tidak valid.');
        }

        $jumlah = $this->service->impor($entitas, $baris);

        return back()->with('sukses', "Berhasil mengimpor {$jumlah} data {$entitas}.");
    }
}
