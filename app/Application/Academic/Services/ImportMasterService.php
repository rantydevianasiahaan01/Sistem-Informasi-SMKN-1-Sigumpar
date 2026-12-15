<?php

namespace App\Application\Academic\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use PhpOffice\PhpSpreadsheet\Cell\Coordinate;
use PhpOffice\PhpSpreadsheet\IOFactory;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;

final class ImportMasterService
{
    /** @var array<string, array{kolom: list<string>, contoh: array<string, string|int>}> */
    private const SKEMA = [
        'siswa' => [
            'kolom' => ['nisn', 'nama_lengkap', 'jenis_kelamin', 'nama_kelas'],
            'contoh' => [
                'nisn' => '0091234567',
                'nama_lengkap' => 'Budi Santoso',
                'jenis_kelamin' => 'L',
                'nama_kelas' => 'X TKJ 1',
            ],
        ],
        'guru' => [
            'kolom' => ['nip', 'nama_lengkap', 'email', 'no_telepon', 'jabatan'],
            'contoh' => [
                'nip' => '198501012010011001',
                'nama_lengkap' => 'Siti Aminah, S.Pd',
                'email' => 'siti@smkn1sigumpar.sch.id',
                'no_telepon' => '081234567890',
                'jabatan' => 'Guru Produktif',
            ],
        ],
        'mapel' => [
            'kolom' => ['kode', 'nama_mapel', 'kkm'],
            'contoh' => [
                'kode' => 'INF-10',
                'nama_mapel' => 'Informatika',
                'kkm' => 75,
            ],
        ],
        'kelas' => [
            'kolom' => ['nama_kelas', 'tingkat', 'jurusan'],
            'contoh' => [
                'nama_kelas' => 'X TKJ 1',
                'tingkat' => 'X',
                'jurusan' => 'Teknik Komputer dan Jaringan',
            ],
        ],
        'pengampu' => [
            'kolom' => ['nama_kelas', 'nama_mapel', 'nama_guru'],
            'contoh' => [
                'nama_kelas' => 'X TKJ 1',
                'nama_mapel' => 'Informatika',
                'nama_guru' => 'Hotman Pardede',
            ],
        ],
        'jadwal' => [
            'kolom' => ['nama_kelas', 'nama_mapel', 'hari', 'jam_ke', 'waktu_mulai', 'waktu_berakhir', 'ruang'],
            'contoh' => [
                'nama_kelas' => 'X TKJ 1',
                'nama_mapel' => 'Informatika',
                'hari' => 'Senin',
                'jam_ke' => 1,
                'waktu_mulai' => '07:30',
                'waktu_berakhir' => '09:00',
                'ruang' => 'Lab 1',
            ],
        ],
        'piket' => [
            'kolom' => ['tanggal', 'nama_guru', 'keterangan'],
            'contoh' => [
                'tanggal' => '2026-12-15',
                'nama_guru' => 'Hotman Pardede',
                'keterangan' => 'Gerbang Utama',
            ],
        ],
        'evaluasi-kinerja' => [
            'kolom' => ['nama_guru', 'semester', 'perencanaan', 'pelaksanaan', 'penilaian', 'pengembangan', 'kedisiplinan', 'catatan'],
            'contoh' => [
                'nama_guru' => 'Hotman Pardede',
                'semester' => 'ganjil',
                'perencanaan' => 85,
                'pelaksanaan' => 88,
                'penilaian' => 85,
                'pengembangan' => 82,
                'kedisiplinan' => 90,
                'catatan' => 'Kinerja baik',
            ],
        ],
    ];

    public function buatTemplateXlsx(string $entitas): string
    {
        $skema = self::SKEMA[$entitas];
        $spreadsheet = new Spreadsheet;
        $sheet = $spreadsheet->getActiveSheet();
        $sheet->setTitle(ucfirst($entitas));

        foreach ($skema['kolom'] as $idx => $kolom) {
            $colLetter = Coordinate::stringFromColumnIndex($idx + 1);
            $sheet->setCellValue($colLetter.'1', $kolom);
            $sheet->setCellValue($colLetter.'2', $skema['contoh'][$kolom] ?? '');
            $sheet->getStyle($colLetter.'1')->getFont()->setBold(true);
            $sheet->getColumnDimension($colLetter)->setAutoSize(true);
        }

        $writer = new Xlsx($spreadsheet);
        ob_start();
        $writer->save('php://output');
        $content = ob_get_clean();

        return is_string($content) ? $content : '';
    }

    public function buatTemplateJson(string $entitas): string
    {
        $json = json_encode([self::SKEMA[$entitas]['contoh']], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);

        return is_string($json) ? $json : '[]';
    }

    /**
     * @return list<array<string, string>>
     */
    public function bacaBarisDariFile(UploadedFile $file): array
    {
        $ext = mb_strtolower($file->getClientOriginalExtension());
        if ($ext === 'json') {
            $raw = file_get_contents($file->getRealPath());
            $decoded = is_string($raw) ? json_decode($raw, true) : null;
            if (! is_array($decoded)) {
                return [];
            }

            $hasil = [];
            foreach ($decoded as $item) {
                if (! is_array($item)) {
                    continue;
                }
                $baris = [];
                foreach ($item as $k => $v) {
                    if (is_string($k)) {
                        $baris[mb_strtolower(trim($k))] = is_scalar($v) ? trim((string) $v) : '';
                    }
                }
                if ($baris !== []) {
                    $hasil[] = $baris;
                }
            }

            return $hasil;
        }

        $spreadsheet = IOFactory::load($file->getRealPath());
        $sheet = $spreadsheet->getActiveSheet();
        $rows = $sheet->toArray(null, true, true, false);
        if (count($rows) < 2) {
            return [];
        }

        $headers = [];
        foreach ($rows[0] as $h) {
            $headers[] = is_scalar($h) ? mb_strtolower(trim((string) $h)) : '';
        }

        $hasil = [];
        foreach (array_slice($rows, 1) as $row) {
            $baris = [];
            $adaIsi = false;
            foreach ($headers as $idx => $header) {
                if ($header === '') {
                    continue;
                }
                $val = $row[$idx] ?? '';
                $str = is_scalar($val) ? trim((string) $val) : '';
                if ($str !== '') {
                    $adaIsi = true;
                }
                $baris[$header] = $str;
            }
            if ($adaIsi) {
                $hasil[] = $baris;
            }
        }

        return $hasil;
    }

    /**
     * @param  list<array<string, string>>  $baris
     */
    public function impor(string $entitas, array $baris, ?string $actorUserId = null): int
    {
        return DB::transaction(function () use ($entitas, $baris, $actorUserId): int {
            return match ($entitas) {
                'siswa' => $this->imporSiswa($baris),
                'guru' => $this->imporGuru($baris),
                'mapel' => $this->imporMapel($baris),
                'kelas' => $this->imporKelas($baris),
                'pengampu' => $this->imporPengampu($baris),
                'jadwal' => $this->imporJadwal($baris),
                'piket' => $this->imporPiket($baris),
                'evaluasi-kinerja' => $this->imporEvaluasiKinerja($baris, $actorUserId),
                default => 0,
            };
        });
    }

    /**
     * @param  list<array<string, string>>  $baris
     */
    private function imporSiswa(array $baris): int
    {
        $tahunAktifId = DB::table('tahun_ajaran')->where('is_active', true)->value('id');
        $rombelMap = $tahunAktifId !== null
            ? DB::table('kelas_tahun_ajaran as kta')
                ->join('kelas as k', 'k.id', '=', 'kta.kelas_id')
                ->where('kta.tahun_ajaran_id', $tahunAktifId)
                ->pluck('kta.id', 'k.nama_kelas')
                ->all()
            : [];

        $jumlah = 0;
        foreach ($baris as $row) {
            $nisn = $row['nisn'] ?? '';
            $nama = $row['nama_lengkap'] ?? '';
            if ($nisn === '' || $nama === '') {
                continue;
            }

            $jk = in_array($row['jenis_kelamin'] ?? '', ['L', 'P'], true) ? $row['jenis_kelamin'] : null;
            $existingId = DB::table('siswa')->where('nisn', $nisn)->value('id');

            if (is_string($existingId)) {
                DB::table('siswa')->where('id', $existingId)->update([
                    'nama_lengkap' => $nama,
                    'jenis_kelamin' => $jk,
                    'updated_at' => now(),
                ]);
                $siswaId = $existingId;
            } else {
                $siswaId = (string) Str::uuid();
                DB::table('siswa')->insert([
                    'id' => $siswaId,
                    'nisn' => $nisn,
                    'nama_lengkap' => $nama,
                    'jenis_kelamin' => $jk,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }

            $namaKelas = $row['nama_kelas'] ?? '';
            $rombelId = $namaKelas !== '' ? ($rombelMap[$namaKelas] ?? null) : null;
            if (is_string($rombelId)) {
                $sudahAda = DB::table('siswa_kelas_tahun_ajaran')
                    ->where('siswa_id', $siswaId)
                    ->where('kelas_tahun_ajaran_id', $rombelId)
                    ->exists();
                if (! $sudahAda) {
                    DB::table('siswa_kelas_tahun_ajaran')->insert([
                        'id' => (string) Str::uuid(),
                        'siswa_id' => $siswaId,
                        'kelas_tahun_ajaran_id' => $rombelId,
                        'status' => 'aktif',
                    ]);
                }
            }

            $jumlah++;
        }

        return $jumlah;
    }

    /**
     * @param  list<array<string, string>>  $baris
     */
    private function imporGuru(array $baris): int
    {
        $jumlah = 0;
        foreach ($baris as $row) {
            $nama = $row['nama_lengkap'] ?? '';
            if ($nama === '') {
                continue;
            }

            $nip = ($row['nip'] ?? '') !== '' ? $row['nip'] : null;
            $payload = [
                'nip' => $nip,
                'nama_lengkap' => $nama,
                'email' => ($row['email'] ?? '') !== '' ? $row['email'] : null,
                'no_telepon' => ($row['no_telepon'] ?? '') !== '' ? $row['no_telepon'] : null,
                'jabatan' => ($row['jabatan'] ?? '') !== '' ? $row['jabatan'] : null,
                'updated_at' => now(),
            ];

            $existingId = $nip !== null ? DB::table('guru')->where('nip', $nip)->value('id') : null;
            if (is_string($existingId)) {
                DB::table('guru')->where('id', $existingId)->update($payload);
            } else {
                DB::table('guru')->insert([
                    'id' => (string) Str::uuid(),
                    ...$payload,
                    'created_at' => now(),
                ]);
            }
            $jumlah++;
        }

        return $jumlah;
    }

    /**
     * @param  list<array<string, string>>  $baris
     */
    private function imporMapel(array $baris): int
    {
        $jumlah = 0;
        foreach ($baris as $row) {
            $nama = $row['nama_mapel'] ?? '';
            if ($nama === '') {
                continue;
            }

            $kode = ($row['kode'] ?? '') !== '' ? $row['kode'] : null;
            $kkmRaw = $row['kkm'] ?? '';
            $kkm = is_numeric($kkmRaw) ? max(0, min(100, (int) $kkmRaw)) : 75;

            $existingId = $kode !== null ? DB::table('mata_pelajaran')->where('kode', $kode)->value('id') : null;
            if (is_string($existingId)) {
                DB::table('mata_pelajaran')->where('id', $existingId)->update([
                    'nama_mapel' => $nama,
                    'kkm' => $kkm,
                ]);
            } else {
                DB::table('mata_pelajaran')->insert([
                    'id' => (string) Str::uuid(),
                    'kode' => $kode,
                    'nama_mapel' => $nama,
                    'kkm' => $kkm,
                ]);
            }
            $jumlah++;
        }

        return $jumlah;
    }

    /**
     * @param  list<array<string, string>>  $baris
     */
    private function imporKelas(array $baris): int
    {
        $tahunAktifId = DB::table('tahun_ajaran')->where('is_active', true)->value('id');
        $jumlah = 0;

        foreach ($baris as $row) {
            $namaKelas = $row['nama_kelas'] ?? '';
            $tingkat = $row['tingkat'] ?? '';
            if ($namaKelas === '' || $tingkat === '') {
                continue;
            }

            $jurusan = ($row['jurusan'] ?? '') !== '' ? $row['jurusan'] : null;
            $kelasId = DB::table('kelas')->where('nama_kelas', $namaKelas)->value('id');

            if (is_string($kelasId)) {
                DB::table('kelas')->where('id', $kelasId)->update([
                    'tingkat' => $tingkat,
                    'jurusan' => $jurusan,
                ]);
            } else {
                $kelasId = (string) Str::uuid();
                DB::table('kelas')->insert([
                    'id' => $kelasId,
                    'nama_kelas' => $namaKelas,
                    'tingkat' => $tingkat,
                    'jurusan' => $jurusan,
                ]);
            }

            if (is_string($tahunAktifId)) {
                $sudahAda = DB::table('kelas_tahun_ajaran')
                    ->where('kelas_id', $kelasId)
                    ->where('tahun_ajaran_id', $tahunAktifId)
                    ->exists();
                if (! $sudahAda) {
                    DB::table('kelas_tahun_ajaran')->insert([
                        'id' => (string) Str::uuid(),
                        'kelas_id' => $kelasId,
                        'tahun_ajaran_id' => $tahunAktifId,
                    ]);
                }
            }
            $jumlah++;
        }

        return $jumlah;
    }

    /**
     * @param  list<array<string, string>>  $baris
     */
    private function imporPengampu(array $baris): int
    {
        $tahunAktifId = DB::table('tahun_ajaran')->where('is_active', true)->value('id');
        if (! is_string($tahunAktifId)) {
            return 0;
        }

        $rombelMap = DB::table('kelas_tahun_ajaran as kta')
            ->join('kelas as k', 'k.id', '=', 'kta.kelas_id')
            ->where('kta.tahun_ajaran_id', $tahunAktifId)
            ->pluck('kta.id', 'k.nama_kelas')
            ->all();
        $mapelMap = DB::table('mata_pelajaran')->pluck('id', 'nama_mapel')->all();
        $guruMap = DB::table('guru')->pluck('id', 'nama_lengkap')->all();

        $jumlah = 0;
        foreach ($baris as $row) {
            $rombelId = $rombelMap[$row['nama_kelas'] ?? ''] ?? null;
            $mapelId = $mapelMap[$row['nama_mapel'] ?? ''] ?? null;
            $guruId = $guruMap[$row['nama_guru'] ?? ''] ?? null;

            if (! is_string($rombelId) || ! is_string($mapelId) || ! is_string($guruId)) {
                continue;
            }

            $existingId = DB::table('pengampu')
                ->where('mapel_id', $mapelId)
                ->where('kelas_tahun_ajaran_id', $rombelId)
                ->value('id');

            if (is_string($existingId)) {
                DB::table('pengampu')->where('id', $existingId)->update(['guru_id' => $guruId]);
            } else {
                DB::table('pengampu')->insert([
                    'id' => (string) Str::uuid(),
                    'mapel_id' => $mapelId,
                    'kelas_tahun_ajaran_id' => $rombelId,
                    'guru_id' => $guruId,
                ]);
            }
            $jumlah++;
        }

        return $jumlah;
    }

    /**
     * @param  list<array<string, string>>  $baris
     */
    private function imporJadwal(array $baris): int
    {
        $tahunAktifId = DB::table('tahun_ajaran')->where('is_active', true)->value('id');
        if (! is_string($tahunAktifId)) {
            return 0;
        }

        $pengampuMap = [];
        $rows = DB::table('pengampu as p')
            ->join('kelas_tahun_ajaran as kta', 'kta.id', '=', 'p.kelas_tahun_ajaran_id')
            ->join('kelas as k', 'k.id', '=', 'kta.kelas_id')
            ->join('mata_pelajaran as m', 'm.id', '=', 'p.mapel_id')
            ->where('kta.tahun_ajaran_id', $tahunAktifId)
            ->select(['p.id', 'k.nama_kelas', 'm.nama_mapel'])
            ->get();
        foreach ($rows as $r) {
            if (is_string($r->id) && is_string($r->nama_kelas) && is_string($r->nama_mapel)) {
                $pengampuMap[$r->nama_kelas.'|'.$r->nama_mapel] = $r->id;
            }
        }

        $hariValid = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
        $jumlah = 0;

        foreach ($baris as $row) {
            $pengampuId = $pengampuMap[($row['nama_kelas'] ?? '').'|'.($row['nama_mapel'] ?? '')] ?? null;
            $hari = $row['hari'] ?? '';
            $mulai = $row['waktu_mulai'] ?? '';
            $selesai = $row['waktu_berakhir'] ?? '';

            if (! is_string($pengampuId) || ! in_array($hari, $hariValid, true) || $mulai === '' || $selesai === '') {
                continue;
            }

            $jamKeRaw = $row['jam_ke'] ?? '';
            DB::table('jadwal_mengajar')->insert([
                'id' => (string) Str::uuid(),
                'pengampu_id' => $pengampuId,
                'hari' => $hari,
                'jam_ke' => is_numeric($jamKeRaw) ? (int) $jamKeRaw : null,
                'ruang' => ($row['ruang'] ?? '') !== '' ? $row['ruang'] : null,
                'waktu_mulai' => $mulai,
                'waktu_berakhir' => $selesai,
            ]);
            $jumlah++;
        }

        return $jumlah;
    }

    /**
     * @param  list<array<string, string>>  $baris
     */
    private function imporPiket(array $baris): int
    {
        $tahunAktifId = DB::table('tahun_ajaran')->where('is_active', true)->value('id');
        if (! is_string($tahunAktifId)) {
            return 0;
        }

        $guruMap = DB::table('guru')->pluck('id', 'nama_lengkap')->all();
        $jumlah = 0;

        foreach ($baris as $row) {
            $tanggal = $row['tanggal'] ?? '';
            $guruId = $guruMap[$row['nama_guru'] ?? ''] ?? null;

            if ($tanggal === '' || ! is_string($guruId)) {
                continue;
            }

            DB::table('jadwal_piket')->insert([
                'id' => (string) Str::uuid(),
                'tahun_ajaran_id' => $tahunAktifId,
                'tanggal' => $tanggal,
                'guru_id' => $guruId,
                'keterangan' => ($row['keterangan'] ?? '') !== '' ? $row['keterangan'] : null,
            ]);
            $jumlah++;
        }

        return $jumlah;
    }

    /**
     * @param  list<array<string, string>>  $baris
     */
    private function imporEvaluasiKinerja(array $baris, ?string $actorUserId): int
    {
        $tahunAktifId = DB::table('tahun_ajaran')->where('is_active', true)->value('id');
        if (! is_string($tahunAktifId) || ! is_string($actorUserId)) {
            return 0;
        }

        $evaluatorId = $actorUserId;

        /** @var array<string, string> $guruMap */
        $guruMap = [];
        foreach (DB::table('guru')->select(['id', 'nama_lengkap'])->get() as $g) {
            if (is_string($g->nama_lengkap) && is_string($g->id)) {
                $guruMap[mb_strtolower(trim($g->nama_lengkap))] = $g->id;
            }
        }

        $nilai = static fn (string $raw): float => is_numeric($raw) ? max(0.0, min(100.0, (float) $raw)) : 0.0;
        $jumlah = 0;

        foreach ($baris as $row) {
            $namaGuru = mb_strtolower(trim($row['nama_guru'] ?? ''));
            $guruId = $guruMap[$namaGuru] ?? null;
            if (! is_string($guruId)) {
                continue;
            }

            $semesterRaw = mb_strtolower(trim($row['semester'] ?? ''));
            $semester = in_array($semesterRaw, ['ganjil', 'genap'], true) ? $semesterRaw : 'ganjil';

            DB::table('evaluasi_guru')->insert([
                'id' => (string) Str::uuid(),
                'guru_id' => $guruId,
                'tahun_ajaran_id' => $tahunAktifId,
                'semester' => $semester,
                'evaluator_user_id' => $evaluatorId,
                'perencanaan' => $nilai($row['perencanaan'] ?? ''),
                'pelaksanaan' => $nilai($row['pelaksanaan'] ?? ''),
                'penilaian' => $nilai($row['penilaian'] ?? ''),
                'pengembangan' => $nilai($row['pengembangan'] ?? ''),
                'kedisiplinan' => $nilai($row['kedisiplinan'] ?? ''),
                'catatan' => ($row['catatan'] ?? '') !== '' ? $row['catatan'] : null,
                'created_at' => now(),
            ]);
            $jumlah++;
        }

        return $jumlah;
    }
}
