<?php

namespace App\Http\Controllers\Guru;

use App\Application\Academic\Services\ImportMasterService;
use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Database\Query\JoinClause;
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

final class InputNilaiController extends Controller
{
    /**
     * Halaman Input & Kelola Nilai. Datanya dimuat halaman lewat API JSON
     * `/guru/nilai/*` (NilaiApiController), sama seperti sistem lama.
     */
    public function index(): Response
    {
        return Inertia::render('Guru/InputNilai/Index');
    }

    public function simpanBobot(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'pengampu_id' => ['required', 'uuid', 'exists:pengampu,id'],
            'semester' => ['required', Rule::in(['ganjil', 'genap'])],
            'bobot_harian' => ['required', 'numeric', 'min:0', 'max:100'],
            'bobot_tugas' => ['required', 'numeric', 'min:0', 'max:100'],
            'bobot_kuis' => ['required', 'numeric', 'min:0', 'max:100'],
            'bobot_uts' => ['required', 'numeric', 'min:0', 'max:100'],
            'bobot_uas' => ['required', 'numeric', 'min:0', 'max:100'],
            'bobot_praktik' => ['required', 'numeric', 'min:0', 'max:100'],
            'bobot_perilaku' => ['required', 'numeric', 'min:0', 'max:100'],
        ]);

        $total = $request->float('bobot_harian')
            + $request->float('bobot_tugas')
            + $request->float('bobot_kuis')
            + $request->float('bobot_uts')
            + $request->float('bobot_uas')
            + $request->float('bobot_praktik')
            + $request->float('bobot_perilaku');

        if (abs($total - 100.0) > 0.01) {
            return back()->with('error', 'Total ketujuh bobot nilai harus tepat 100%.');
        }

        $existing = DB::table('bobot_nilai')
            ->where('pengampu_id', $validated['pengampu_id'])
            ->where('semester', $validated['semester'])
            ->first();

        $data = [
            'bobot_harian' => $request->float('bobot_harian'),
            'bobot_tugas' => $request->float('bobot_tugas'),
            'bobot_kuis' => $request->float('bobot_kuis'),
            'bobot_uts' => $request->float('bobot_uts'),
            'bobot_uas' => $request->float('bobot_uas'),
            'bobot_praktik' => $request->float('bobot_praktik'),
            'bobot_perilaku' => $request->float('bobot_perilaku'),
        ];

        if ($existing === null) {
            DB::table('bobot_nilai')->insert([
                'id' => (string) Str::uuid(),
                'pengampu_id' => $validated['pengampu_id'],
                'semester' => $validated['semester'],
                ...$data,
            ]);
        } else {
            DB::table('bobot_nilai')->where('id', $existing->id)->update($data);
        }

        return back()->with('sukses', 'Bobot nilai berhasil disimpan.');
    }

    public function simpanKonversi(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'pengampu_id' => ['required', 'uuid', 'exists:pengampu,id'],
            'A' => ['required', 'numeric', 'min:0', 'max:100'],
            'B' => ['required', 'numeric', 'min:0', 'max:100'],
            'C' => ['required', 'numeric', 'min:0', 'max:100'],
            'D' => ['required', 'numeric', 'min:0', 'max:100'],
            'E' => ['required', 'numeric', 'min:0', 'max:100'],
        ]);

        foreach (['A', 'B', 'C', 'D', 'E'] as $predikat) {
            $nilaiAngka = $request->float($predikat);
            $existing = DB::table('konversi_perilaku')
                ->where('pengampu_id', $validated['pengampu_id'])
                ->where('predikat', $predikat)
                ->first();

            if ($existing === null) {
                DB::table('konversi_perilaku')->insert([
                    'id' => (string) Str::uuid(),
                    'pengampu_id' => $validated['pengampu_id'],
                    'predikat' => $predikat,
                    'nilai_angka' => $nilaiAngka,
                ]);
            } else {
                DB::table('konversi_perilaku')->where('id', $existing->id)->update([
                    'nilai_angka' => $nilaiAngka,
                ]);
            }
        }

        return back()->with('sukses', 'Konversi nilai perilaku berhasil disimpan.');
    }

    public function simpanNilai(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'pengampu_id' => ['required', 'uuid', 'exists:pengampu,id'],
            'semester' => ['required', Rule::in(['ganjil', 'genap'])],
            'siswa_id' => ['required', 'uuid', 'exists:siswa,id'],
            'tugas' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'kuis' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'uts' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'uas' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'praktik' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'predikat_perilaku' => ['nullable', Rule::in(['A', 'B', 'C', 'D', 'E'])],
        ]);

        /** @var User $actor */
        $actor = $request->user();
        $numOrNull = static fn (mixed $v): ?float => is_numeric($v) ? (float) $v : null;
        $predikat = is_string($validated['predikat_perilaku'] ?? null) ? $validated['predikat_perilaku'] : null;

        $this->simpanSatuNilai(
            $request->string('siswa_id')->value(),
            $request->string('pengampu_id')->value(),
            $request->string('semester')->value(),
            [
                'tugas' => $numOrNull($validated['tugas'] ?? null),
                'kuis' => $numOrNull($validated['kuis'] ?? null),
                'uts' => $numOrNull($validated['uts'] ?? null),
                'uas' => $numOrNull($validated['uas'] ?? null),
                'praktik' => $numOrNull($validated['praktik'] ?? null),
                'predikat_perilaku' => $predikat,
            ],
            $actor->id,
        );

        return back()->with('sukses', 'Nilai siswa berhasil disimpan.');
    }

    public function template(Request $request): HttpResponse
    {
        $pengampuId = $request->string('pengampu_id')->value();
        $semester = $request->string('semester')->value();
        if (! in_array($semester, ['ganjil', 'genap'], true)) {
            $semester = 'ganjil';
        }

        $kolom = ['nisn', 'nama_lengkap', 'tugas', 'kuis', 'uts', 'uas', 'praktik', 'predikat_perilaku'];
        $barisContoh = [];

        $rombelId = $pengampuId !== '' ? DB::table('pengampu')->where('id', $pengampuId)->value('kelas_tahun_ajaran_id') : null;
        if (is_string($rombelId)) {
            $siswaRows = DB::table('siswa_kelas_tahun_ajaran as skta')
                ->join('siswa as s', 's.id', '=', 'skta.siswa_id')
                ->leftJoin('nilai_siswa as n', static function (JoinClause $join) use ($pengampuId, $semester): void {
                    $join->on('n.siswa_id', '=', 's.id')
                        ->where('n.pengampu_id', '=', $pengampuId)
                        ->where('n.semester', '=', $semester);
                })
                ->where('skta.kelas_tahun_ajaran_id', $rombelId)
                ->where('skta.status', '!=', 'dikembalikan')
                ->select(['s.nisn', 's.nama_lengkap', 'n.tugas', 'n.kuis', 'n.uts', 'n.uas', 'n.praktik', 'n.predikat_perilaku'])
                ->orderBy('s.nama_lengkap')
                ->get();

            foreach ($siswaRows as $r) {
                $barisContoh[] = [
                    'nisn' => is_string($r->nisn) ? $r->nisn : '',
                    'nama_lengkap' => is_string($r->nama_lengkap) ? $r->nama_lengkap : '',
                    'tugas' => $r->tugas ?? '',
                    'kuis' => $r->kuis ?? '',
                    'uts' => $r->uts ?? '',
                    'uas' => $r->uas ?? '',
                    'praktik' => $r->praktik ?? '',
                    'predikat_perilaku' => is_string($r->predikat_perilaku) ? $r->predikat_perilaku : '',
                ];
            }
        }

        if ($barisContoh === []) {
            $barisContoh[] = [
                'nisn' => '0091234567',
                'nama_lengkap' => 'Budi Santoso',
                'tugas' => 85,
                'kuis' => 80,
                'uts' => 82,
                'uas' => 88,
                'praktik' => 90,
                'predikat_perilaku' => 'A',
            ];
        }

        return $this->buatResponseTemplate(
            $kolom,
            $barisContoh,
            'Nilai Siswa',
            'template-nilai-siswa',
            $request->string('format')->lower()->value(),
        );
    }

    public function templateHarian(Request $request): HttpResponse
    {
        $pengampuId = $request->string('pengampu_id')->value();
        $kolom = ['judul', 'jenis', 'tanggal', 'nisn', 'nama_lengkap', 'nilai'];
        $barisContoh = [];
        $hariIni = now()->format('Y-m-d');

        $rombelId = $pengampuId !== '' ? DB::table('pengampu')->where('id', $pengampuId)->value('kelas_tahun_ajaran_id') : null;
        if (is_string($rombelId)) {
            $siswaRows = DB::table('siswa_kelas_tahun_ajaran as skta')
                ->join('siswa as s', 's.id', '=', 'skta.siswa_id')
                ->where('skta.kelas_tahun_ajaran_id', $rombelId)
                ->where('skta.status', '!=', 'dikembalikan')
                ->select(['s.nisn', 's.nama_lengkap'])
                ->orderBy('s.nama_lengkap')
                ->get();

            foreach ($siswaRows as $r) {
                $barisContoh[] = [
                    'judul' => 'UH 1',
                    'jenis' => 'ulangan_harian',
                    'tanggal' => $hariIni,
                    'nisn' => is_string($r->nisn) ? $r->nisn : '',
                    'nama_lengkap' => is_string($r->nama_lengkap) ? $r->nama_lengkap : '',
                    'nilai' => '',
                ];
            }
        }

        if ($barisContoh === []) {
            $barisContoh[] = [
                'judul' => 'UH 1',
                'jenis' => 'ulangan_harian',
                'tanggal' => $hariIni,
                'nisn' => '0091234567',
                'nama_lengkap' => 'Budi Santoso',
                'nilai' => 85,
            ];
        }

        return $this->buatResponseTemplate(
            $kolom,
            $barisContoh,
            'Penilaian Harian',
            'template-penilaian-harian',
            $request->string('format')->lower()->value(),
        );
    }

    /**
     * @param  list<string>  $kolom
     * @param  list<array<string, mixed>>  $barisContoh
     */
    private function buatResponseTemplate(
        array $kolom,
        array $barisContoh,
        string $sheetTitle,
        string $filenamePrefix,
        string $format,
    ): HttpResponse {
        if ($format === 'json') {
            $json = json_encode($barisContoh, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);

            return response(is_string($json) ? $json : '[]', 200, [
                'Content-Type' => 'application/json; charset=UTF-8',
                'Content-Disposition' => "attachment; filename=\"{$filenamePrefix}.json\"",
            ]);
        }

        $spreadsheet = new Spreadsheet;
        $sheet = $spreadsheet->getActiveSheet();
        $sheet->setTitle($sheetTitle);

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
                $sheet->setCellValue($colLetter.$excelRow, $item[$namaKolom] ?? '');
            }
        }

        $writer = new Xlsx($spreadsheet);
        ob_start();
        $writer->save('php://output');
        $content = ob_get_clean();

        return response(is_string($content) ? $content : '', 200, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition' => "attachment; filename=\"{$filenamePrefix}.xlsx\"",
        ]);
    }

    public function import(Request $request, ImportMasterService $importService): RedirectResponse
    {
        $validated = $request->validate([
            'pengampu_id' => ['required', 'uuid', 'exists:pengampu,id'],
            'semester' => ['required', Rule::in(['ganjil', 'genap'])],
            'file' => ['required', 'file', 'max:5120'],
        ]);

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

        $pengampuId = $request->string('pengampu_id')->value();
        $semester = $request->string('semester')->value();
        $rombelId = DB::table('pengampu')->where('id', $pengampuId)->value('kelas_tahun_ajaran_id');

        $siswaMap = DB::table('siswa_kelas_tahun_ajaran as skta')
            ->join('siswa as s', 's.id', '=', 'skta.siswa_id')
            ->where('skta.kelas_tahun_ajaran_id', $rombelId)
            ->where('skta.status', '!=', 'dikembalikan')
            ->pluck('s.id', 's.nisn')
            ->all();

        /** @var User $actor */
        $actor = $request->user();
        $parseSkor = static fn (string $raw): ?float => $raw !== '' && is_numeric($raw)
            ? max(0.0, min(100.0, (float) $raw))
            : null;

        $jumlah = 0;
        DB::transaction(function () use ($baris, $siswaMap, $pengampuId, $semester, $actor, $parseSkor, &$jumlah): void {
            foreach ($baris as $row) {
                $siswaId = $siswaMap[$row['nisn'] ?? ''] ?? null;
                if (! is_string($siswaId)) {
                    continue;
                }

                $predikatRaw = mb_strtoupper(trim($row['predikat_perilaku'] ?? ''));
                $predikat = in_array($predikatRaw, ['A', 'B', 'C', 'D', 'E'], true) ? $predikatRaw : null;

                $this->simpanSatuNilai(
                    $siswaId,
                    $pengampuId,
                    $semester,
                    [
                        'tugas' => $parseSkor($row['tugas'] ?? ''),
                        'kuis' => $parseSkor($row['kuis'] ?? ''),
                        'uts' => $parseSkor($row['uts'] ?? ''),
                        'uas' => $parseSkor($row['uas'] ?? ''),
                        'praktik' => $parseSkor($row['praktik'] ?? ''),
                        'predikat_perilaku' => $predikat,
                    ],
                    $actor->id,
                );
                $jumlah++;
            }
        });

        return back()->with('sukses', "Berhasil mengimpor {$jumlah} data nilai siswa.");
    }

    /**
     * @param  array{tugas: float|int|string|null, kuis: float|int|string|null, uts: float|int|string|null, uas: float|int|string|null, praktik: float|int|string|null, predikat_perilaku: string|null}  $baru
     */
    private function simpanSatuNilai(string $siswaId, string $pengampuId, string $semester, array $baru, string $actorId): void
    {
        $existing = DB::table('nilai_siswa')
            ->where('siswa_id', $siswaId)
            ->where('pengampu_id', $pengampuId)
            ->where('semester', $semester)
            ->first();

        if ($existing === null) {
            DB::table('nilai_siswa')->insert([
                'id' => (string) Str::uuid(),
                'siswa_id' => $siswaId,
                'pengampu_id' => $pengampuId,
                'semester' => $semester,
                ...$baru,
                'updated_at' => now(),
            ]);

            return;
        }

        $existingArr = (array) $existing;
        foreach ($baru as $komponen => $nilaiBaru) {
            $nilaiLamaStr = $existingArr[$komponen] !== null && is_scalar($existingArr[$komponen])
                ? (string) $existingArr[$komponen]
                : null;
            $nilaiBaruStr = $nilaiBaru !== null && is_scalar($nilaiBaru)
                ? (string) $nilaiBaru
                : null;

            if ($nilaiLamaStr !== $nilaiBaruStr) {
                DB::table('riwayat_nilai')->insert([
                    'id' => (string) Str::uuid(),
                    'nilai_id' => $existing->id,
                    'komponen' => $komponen,
                    'nilai_lama' => $nilaiLamaStr,
                    'nilai_baru' => $nilaiBaruStr,
                    'diubah_oleh' => $actorId,
                    'diubah_pada' => now(),
                ]);
            }
        }

        DB::table('nilai_siswa')->where('id', $existing->id)->update([
            ...$baru,
            'updated_at' => now(),
        ]);
    }

    public function tambahHarian(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'pengampu_id' => ['required', 'uuid', 'exists:pengampu,id'],
            'semester' => ['required', Rule::in(['ganjil', 'genap'])],
            'judul' => ['required', 'string', 'max:150'],
            'jenis' => ['required', Rule::in(['ulangan_harian', 'kuis', 'tugas'])],
            'tanggal' => ['required', 'date'],
            'nilai' => ['required', 'array'],
            'nilai.*.siswa_id' => ['required', 'uuid', 'exists:siswa,id'],
            'nilai.*.nilai' => ['nullable', 'numeric', 'min:0', 'max:100'],
        ]);

        $maxUrutan = DB::table('penilaian_harian')
            ->where('pengampu_id', $validated['pengampu_id'])
            ->where('semester', $validated['semester'])
            ->max('urutan');
        $urutanBerikut = (is_numeric($maxUrutan) ? (int) $maxUrutan : 0) + 1;

        DB::transaction(function () use ($request, $validated, $urutanBerikut): void {
            $phId = (string) Str::uuid();
            DB::table('penilaian_harian')->insert([
                'id' => $phId,
                'pengampu_id' => $validated['pengampu_id'],
                'semester' => $validated['semester'],
                'urutan' => $urutanBerikut,
                'judul' => $request->string('judul')->trim()->value(),
                'jenis' => $validated['jenis'],
                'tanggal' => $validated['tanggal'],
            ]);

            /** @var array<int, array{siswa_id: string, nilai: float|int|string|null}> $items */
            $items = $validated['nilai'];
            foreach ($items as $item) {
                DB::table('nilai_harian')->insert([
                    'id' => (string) Str::uuid(),
                    'penilaian_harian_id' => $phId,
                    'siswa_id' => $item['siswa_id'],
                    'nilai' => $item['nilai'] ?? null,
                ]);
            }
        });

        return back()->with('sukses', 'Penilaian harian berhasil ditambahkan.');
    }

    public function importHarian(Request $request, ImportMasterService $importService): RedirectResponse
    {
        $request->validate([
            'pengampu_id' => ['required', 'uuid', 'exists:pengampu,id'],
            'semester' => ['required', Rule::in(['ganjil', 'genap'])],
            'file' => ['required', 'file', 'max:5120'],
        ]);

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

        $pengampuId = $request->string('pengampu_id')->value();
        $semester = $request->string('semester')->value();
        $rombelId = DB::table('pengampu')->where('id', $pengampuId)->value('kelas_tahun_ajaran_id');

        $siswaMap = is_string($rombelId)
            ? DB::table('siswa_kelas_tahun_ajaran as skta')
                ->join('siswa as s', 's.id', '=', 'skta.siswa_id')
                ->where('skta.kelas_tahun_ajaran_id', $rombelId)
                ->where('skta.status', '!=', 'dikembalikan')
                ->pluck('s.id', 's.nisn')
                ->all()
            : [];

        /** @var array<string, array{judul: string, jenis: string, tanggal: string, items: list<array{siswa_id: string, nilai: float|null}>}> $grup */
        $grup = [];
        foreach ($baris as $row) {
            $judul = trim($row['judul'] ?? '');
            $tanggal = trim($row['tanggal'] ?? '');
            if ($judul === '' || $tanggal === '') {
                continue;
            }

            $jenisRaw = mb_strtolower(trim($row['jenis'] ?? ''));
            $jenis = in_array($jenisRaw, ['ulangan_harian', 'kuis', 'tugas'], true) ? $jenisRaw : 'ulangan_harian';
            $key = $judul.'|'.$jenis.'|'.$tanggal;
            if (! isset($grup[$key])) {
                $grup[$key] = ['judul' => $judul, 'jenis' => $jenis, 'tanggal' => $tanggal, 'items' => []];
            }

            $siswaId = $siswaMap[$row['nisn'] ?? ''] ?? null;
            if (! is_string($siswaId)) {
                continue;
            }

            $nilaiRaw = trim($row['nilai'] ?? '');
            $nilai = $nilaiRaw !== '' && is_numeric($nilaiRaw) ? max(0.0, min(100.0, (float) $nilaiRaw)) : null;
            $grup[$key]['items'][] = ['siswa_id' => $siswaId, 'nilai' => $nilai];
        }

        $maxUrutan = DB::table('penilaian_harian')
            ->where('pengampu_id', $pengampuId)
            ->where('semester', $semester)
            ->max('urutan');
        $urutan = is_numeric($maxUrutan) ? (int) $maxUrutan : 0;
        $jumlahPh = 0;

        DB::transaction(function () use ($grup, $pengampuId, $semester, &$urutan, &$jumlahPh): void {
            foreach ($grup as $g) {
                $urutan++;
                $phId = (string) Str::uuid();
                DB::table('penilaian_harian')->insert([
                    'id' => $phId,
                    'pengampu_id' => $pengampuId,
                    'semester' => $semester,
                    'urutan' => $urutan,
                    'judul' => $g['judul'],
                    'jenis' => $g['jenis'],
                    'tanggal' => $g['tanggal'],
                ]);

                foreach ($g['items'] as $item) {
                    DB::table('nilai_harian')->insert([
                        'id' => (string) Str::uuid(),
                        'penilaian_harian_id' => $phId,
                        'siswa_id' => $item['siswa_id'],
                        'nilai' => $item['nilai'],
                    ]);
                }
                $jumlahPh++;
            }
        });

        return back()->with('sukses', "Berhasil mengimpor {$jumlahPh} penilaian harian.");
    }
}
