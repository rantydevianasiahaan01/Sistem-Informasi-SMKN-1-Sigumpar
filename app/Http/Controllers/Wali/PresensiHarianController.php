<?php

namespace App\Http\Controllers\Wali;

use App\Application\Academic\Services\ImportMasterService;
use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use PhpOffice\PhpSpreadsheet\Cell\Coordinate;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;

final class PresensiHarianController extends Controller
{
    public function __construct(private readonly WaliKelasHelper $helper) {}

    /** Halaman saja; data dimuat lewat API JSON (lihat routes/web.php). */
    public function index(): Response
    {
        return Inertia::render('Wali/AbsensiSiswa/Index');
    }

    public function simpan(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'tanggal' => ['required', 'date'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.siswa_id' => ['required', 'uuid', 'exists:siswa,id'],
            'items.*.status' => ['required', Rule::in(['hadir', 'izin', 'sakit', 'alpa', 'terlambat'])],
            'items.*.keterangan' => ['nullable', 'string', 'max:255'],
        ]);

        /** @var User $actor */
        $actor = $request->user();
        $tanggal = $request->string('tanggal')->value();

        /** @var array<int, array{siswa_id: string, status: string, keterangan?: string|null}> $items */
        $items = $validated['items'];

        foreach ($items as $item) {
            $this->upsertPresensi(
                $item['siswa_id'],
                $tanggal,
                $item['status'],
                $item['keterangan'] ?? null,
                $actor->id,
            );
        }

        return back()->with('sukses', 'Presensi harian kelas berhasil disimpan.');
    }

    public function template(Request $request): HttpResponse
    {
        /** @var User $user */
        $user = $request->user();
        $rombel = $this->helper->rombelAktif($user);
        $tanggal = $request->string('tanggal')->value();
        if ($tanggal === '') {
            $tanggal = now()->toDateString();
        }

        $kolom = ['tanggal', 'nisn', 'nama_lengkap', 'status', 'keterangan'];
        $barisContoh = [];

        if ($rombel !== null) {
            $siswaRows = DB::table('siswa_kelas_tahun_ajaran as skta')
                ->join('siswa as s', 's.id', '=', 'skta.siswa_id')
                ->where('skta.kelas_tahun_ajaran_id', $rombel['id'])
                ->where('skta.status', '!=', 'dikembalikan')
                ->select(['s.nisn', 's.nama_lengkap'])
                ->orderBy('s.nama_lengkap')
                ->get();

            foreach ($siswaRows as $r) {
                $barisContoh[] = [
                    'tanggal' => $tanggal,
                    'nisn' => is_string($r->nisn) ? $r->nisn : '',
                    'nama_lengkap' => is_string($r->nama_lengkap) ? $r->nama_lengkap : '',
                    'status' => 'hadir',
                    'keterangan' => '',
                ];
            }
        }

        if ($barisContoh === []) {
            $barisContoh[] = [
                'tanggal' => $tanggal,
                'nisn' => '0091234567',
                'nama_lengkap' => 'Budi Santoso',
                'status' => 'hadir',
                'keterangan' => '',
            ];
        }

        if ($request->string('format')->lower()->value() === 'json') {
            $json = json_encode($barisContoh, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);

            return response(is_string($json) ? $json : '[]', 200, [
                'Content-Type' => 'application/json; charset=UTF-8',
                'Content-Disposition' => 'attachment; filename="template-presensi-harian.json"',
            ]);
        }

        $spreadsheet = new Spreadsheet;
        $sheet = $spreadsheet->getActiveSheet();
        $sheet->setTitle('Presensi Harian');

        foreach ($kolom as $idx => $namaKolom) {
            $colLetter = Coordinate::stringFromColumnIndex($idx + 1);
            $sheet->setCellValue($colLetter.'1', $namaKolom);
            $sheet->getStyle($colLetter.'1')->getFont()->setBold(true);
            $sheet->getColumnDimension($colLetter)->setAutoSize(true);
        }

        foreach ($barisContoh as $rowIdx => $item) {
            $excelRow = $rowIdx + 2;
            foreach ($kolom as $colIdx => $namaKolom) {
                $colLetter = Coordinate::stringFromColumnIndex($colIdx + 1);
                $sheet->setCellValue($colLetter.$excelRow, $item[$namaKolom]);
            }
        }

        $writer = new Xlsx($spreadsheet);
        ob_start();
        $writer->save('php://output');
        $content = ob_get_clean();

        return response(is_string($content) ? $content : '', 200, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition' => 'attachment; filename="template-presensi-harian.xlsx"',
        ]);
    }

    public function import(Request $request, ImportMasterService $importService): RedirectResponse
    {
        $request->validate([
            'tanggal' => ['nullable', 'date'],
            'file' => ['required', 'file', 'max:5120'],
        ]);

        /** @var User $actor */
        $actor = $request->user();
        $rombel = $this->helper->rombelAktif($actor);
        if ($rombel === null) {
            return back()->with('error', 'Kelas perwalian belum ditetapkan.');
        }

        /** @var UploadedFile $file */
        $file = $request->file('file');
        $ext = mb_strtolower($file->getClientOriginalExtension());
        if (! in_array($ext, ['json', 'xlsx', 'xls', 'csv'], true)) {
            return back()->with('error', 'Format berkas harus JSON, XLSX, XLS, atau CSV.');
        }

        $baris = $importService->bacaBarisDariFile($file);
        if ($baris === []) {
            return back()->with('error', 'Berkas kosong atau format kolom tidak valid.');
        }

        $siswaMap = DB::table('siswa_kelas_tahun_ajaran as skta')
            ->join('siswa as s', 's.id', '=', 'skta.siswa_id')
            ->where('skta.kelas_tahun_ajaran_id', $rombel['id'])
            ->where('skta.status', '!=', 'dikembalikan')
            ->pluck('s.id', 's.nisn')
            ->all();

        $tanggalDefault = $request->string('tanggal')->value();
        if ($tanggalDefault === '') {
            $tanggalDefault = now()->toDateString();
        }

        $jumlah = 0;
        DB::transaction(function () use ($baris, $siswaMap, $tanggalDefault, $actor, &$jumlah): void {
            foreach ($baris as $row) {
                $siswaId = $siswaMap[$row['nisn'] ?? ''] ?? null;
                if (! is_string($siswaId)) {
                    continue;
                }

                $tanggalRow = trim($row['tanggal'] ?? '');
                $tanggal = $tanggalRow !== '' ? $tanggalRow : $tanggalDefault;

                $statusRaw = mb_strtolower(trim($row['status'] ?? ''));
                $status = in_array($statusRaw, ['hadir', 'izin', 'sakit', 'alpa', 'terlambat'], true) ? $statusRaw : 'hadir';
                $ket = ($row['keterangan'] ?? '') !== '' ? $row['keterangan'] : null;

                $this->upsertPresensi($siswaId, $tanggal, $status, $ket, $actor->id);
                $jumlah++;
            }
        });

        return back()->with('sukses', "Berhasil mengimpor {$jumlah} data presensi harian.");
    }

    private function upsertPresensi(string $siswaId, string $tanggal, string $status, ?string $keterangan, string $actorId): void
    {
        $existing = DB::table('presensi_harian')
            ->where('siswa_id', $siswaId)
            ->where('tanggal', $tanggal)
            ->first();

        if ($existing === null) {
            DB::table('presensi_harian')->insert([
                'id' => (string) Str::uuid(),
                'siswa_id' => $siswaId,
                'tanggal' => $tanggal,
                'status' => $status,
                'keterangan' => $keterangan,
                'dicatat_oleh' => $actorId,
            ]);

            return;
        }

        DB::table('presensi_harian')->where('id', $existing->id)->update([
            'status' => $status,
            'keterangan' => $keterangan,
            'dicatat_oleh' => $actorId,
        ]);
    }
}
