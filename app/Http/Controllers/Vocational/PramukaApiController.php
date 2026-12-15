<?php

namespace App\Http\Controllers\Vocational;

use App\Http\Controllers\Concerns\ApiJson;
use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use stdClass;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * API JSON modul Pramuka `/pramuka/api/*` — aturan sama dengan `/api/vocational/pramuka/*` sistem lama.
 *
 * - Absensi: satu kegiatan per kelas per tanggal (`kegiatan_pramuka`), status hadir/izin/sakit/alpa per siswa aktif.
 * - Silabus (per kelas) dan Laporan kegiatan dengan lampiran opsional di disk privat.
 * - Pembina pramuka mengelola semua kelas pada tahun ajaran terpilih.
 */
final class PramukaApiController extends Controller
{
    use ApiJson;

    public const STATUS = ['hadir', 'izin', 'sakit', 'alpa'];

    private const LAMPIRAN = [
        'application/pdf' => 'pdf',
        'application/msword' => 'doc',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document' => 'docx',
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
    ];

    private const MAKS_BERKAS = 20 * 1024 * 1024;

    private const MAKS_BARIS = 200;

    private const PESAN_LAMPIRAN = 'File harus PDF, DOC, DOCX, JPG, atau PNG maksimal 20 MB';

    // ─── Kelas & siswa ────────────────────────────────────────────────

    /** GET /pramuka/api/kelas?tahun_ajaran_id= — semua rombel pada tahun ajaran terpilih (default aktif). */
    public function kelas(Request $request): JsonResponse
    {
        $ta = $this->tahunAjaran($request->query('tahun_ajaran_id'));
        $data = DB::table('kelas_tahun_ajaran as kta')
            ->join('kelas as k', 'k.id', '=', 'kta.kelas_id')
            ->where('kta.tahun_ajaran_id', $ta->id)
            ->orderBy('k.nama_kelas')
            ->get(['kta.id', 'k.nama_kelas', 'k.tingkat'])
            ->map(static fn (stdClass $r): array => [
                'id' => self::teks($r->id),
                'nama_kelas' => self::teks($r->nama_kelas),
                'tingkat' => self::teks($r->tingkat),
            ])->values()->all();

        return $this->ok('Kelas', $data);
    }

    /** GET /pramuka/api/siswa?kelas_id= — siswa aktif kelas. */
    public function siswa(Request $request): JsonResponse
    {
        return $this->ok('Siswa kelas', $this->siswaAktif($this->rombel($request->query('kelas_id'))));
    }

    // ─── Absensi ──────────────────────────────────────────────────────

    /** GET /pramuka/api/absensi?kelas_id=&tanggal=&tahun_ajaran_id= — riwayat absensi pramuka. */
    public function absensi(Request $request): JsonResponse
    {
        $q = $this->queryAbsensi()->orderByDesc('kp.tanggal')->orderBy('s.nama_lengkap');
        $kelasId = $request->query('kelas_id');
        if (is_string($kelasId) && $kelasId !== '') {
            $q->where('kp.kelas_tahun_ajaran_id', $this->rombel($kelasId));
        } else {
            $q->where('kta.tahun_ajaran_id', $this->tahunAjaran($request->query('tahun_ajaran_id'))->id);
        }
        $tanggal = $this->tanggalOpsional($request, 'tanggal');
        if ($tanggal !== null) {
            $q->where('kp.tanggal', $tanggal);
        }

        return $this->ok('Riwayat absensi pramuka', $q->get()->map(static fn (stdClass $r): array => [
            'id' => self::teks($r->id),
            'kegiatan_id' => self::teks($r->kegiatan_id),
            'tanggal' => substr(self::teks($r->tanggal), 0, 10),
            'deskripsi' => self::teksAtauNull($r->deskripsi),
            'kelas_id' => self::teks($r->kelas_id),
            'nama_kelas' => self::teks($r->nama_kelas),
            'siswa_id' => self::teks($r->siswa_id),
            'nisn' => self::teksAtauNull($r->nisn),
            'nama_lengkap' => self::teks($r->nama_lengkap),
            'status' => self::teks($r->status),
            'keterangan' => self::teksAtauNull($r->keterangan),
        ])->values()->all());
    }

    /** POST /pramuka/api/absensi {kelas_id, tanggal, deskripsi, data_absensi[]} */
    public function simpanAbsensi(Request $request): JsonResponse
    {
        $daftar = $request->input('data_absensi');
        if (self::teks($request->input('kelas_id')) === '' || self::teks($request->input('tanggal')) === '' || ! is_array($daftar) || $daftar === []) {
            $this->gagal(400, 'kelas_id, tanggal, dan data_absensi wajib diisi');
        }
        if (count($daftar) > self::MAKS_BARIS) {
            $this->gagal(400, 'Paling banyak '.self::MAKS_BARIS.' siswa per penyimpanan');
        }
        $rombel = $this->rombel($request->input('kelas_id'));
        $tanggal = $this->tanggal($request->input('tanggal'));
        $deskripsi = self::teksAtauNull($request->input('deskripsi'));
        if ($deskripsi !== null && mb_strlen($deskripsi) > 255) {
            $this->gagal(400, 'Deskripsi kegiatan paling banyak 255 karakter');
        }
        $aktif = array_column($this->siswaAktif($rombel), 'id');

        $baris = [];
        foreach (array_values($daftar) as $i => $item) {
            $siswaId = is_array($item) ? self::teks($item['siswa_id'] ?? null) : '';
            if (! in_array($siswaId, $aktif, true)) {
                $this->gagal(400, 'Baris '.($i + 1).': siswa tidak terdaftar aktif di kelas ini');
            }
            /** @var array<string, mixed> $item */
            $status = strtolower(self::teks($item['status'] ?? null));
            if (! in_array($status, self::STATUS, true)) {
                $this->gagal(400, 'Semua siswa harus diberi status absensi (hadir, izin, sakit, alpa)');
            }
            $baris[$siswaId] = ['siswa_id' => $siswaId, 'status' => $status, 'keterangan' => self::teksAtauNull($item['keterangan'] ?? null)];
        }

        /** @var User $user */
        $user = $request->user();
        $kegiatanId = DB::transaction(static function () use ($rombel, $tanggal, $deskripsi, $baris, $user): string {
            $ada = DB::table('kegiatan_pramuka')->where('kelas_tahun_ajaran_id', $rombel)->where('tanggal', $tanggal)->lockForUpdate()->value('id');
            $id = is_string($ada) ? $ada : (string) Str::uuid();
            if (is_string($ada)) {
                DB::table('kegiatan_pramuka')->where('id', $id)->update(['deskripsi' => $deskripsi ?? DB::raw('deskripsi')]);
            } else {
                DB::table('kegiatan_pramuka')->insert(['id' => $id, 'kelas_tahun_ajaran_id' => $rombel, 'tanggal' => $tanggal, 'deskripsi' => $deskripsi, 'dibuat_oleh' => $user->id]);
            }
            DB::table('absensi_pramuka')->upsert(
                array_map(static fn (array $b): array => ['id' => (string) Str::uuid(), 'kegiatan_id' => $id, ...$b], array_values($baris)),
                ['kegiatan_id', 'siswa_id'],
                ['status', 'keterangan'],
            );

            return $id;
        });

        return $this->ok('Absensi pramuka berhasil disimpan', ['kegiatan_id' => $kegiatanId, 'jumlah' => count($baris)], 201);
    }

    /** GET /pramuka/api/absensi/rekap?kelas_id=&tanggal_mulai=&tanggal_akhir= */
    public function rekap(Request $request): JsonResponse
    {
        $rombel = $this->rombel($request->query('kelas_id'));
        $q = DB::table('absensi_pramuka as ap')
            ->join('kegiatan_pramuka as kp', 'kp.id', '=', 'ap.kegiatan_id')
            ->where('kp.kelas_tahun_ajaran_id', $rombel)
            ->groupBy('ap.siswa_id')
            ->select(['ap.siswa_id'])
            ->selectRaw('COUNT(*) as total')
            ->selectRaw("COUNT(*) FILTER (WHERE ap.status = 'hadir') as hadir")
            ->selectRaw("COUNT(*) FILTER (WHERE ap.status = 'izin') as izin")
            ->selectRaw("COUNT(*) FILTER (WHERE ap.status = 'sakit') as sakit")
            ->selectRaw("COUNT(*) FILTER (WHERE ap.status = 'alpa') as alpa");
        foreach (['tanggal_mulai' => '>=', 'tanggal_akhir' => '<='] as $param => $op) {
            $tgl = $this->tanggalOpsional($request, $param);
            if ($tgl !== null) {
                $q->where('kp.tanggal', $op, $tgl);
            }
        }
        $hitung = $q->get()->keyBy('siswa_id');

        $data = array_map(static function (array $s) use ($hitung): array {
            $h = $hitung->get($s['id']);
            foreach ([...self::STATUS, 'total'] as $k) {
                $s[$k] = $h instanceof stdClass ? (int) self::teks($h->{$k}) : 0;
            }
            $s['persen_hadir'] = $s['total'] > 0 ? (int) round($s['hadir'] / $s['total'] * 100) : 0;

            return $s;
        }, $this->siswaAktif($rombel));

        return $this->ok('Rekap absensi pramuka', $data);
    }

    // ─── Silabus ──────────────────────────────────────────────────────

    /** GET /pramuka/api/silabus?tahun_ajaran_id= */
    public function silabus(Request $request): JsonResponse
    {
        $ta = $this->tahunAjaran($request->query('tahun_ajaran_id'));
        $data = DB::table('silabus_pramuka as sp')
            ->join('kelas_tahun_ajaran as kta', 'kta.id', '=', 'sp.kelas_tahun_ajaran_id')
            ->join('kelas as k', 'k.id', '=', 'kta.kelas_id')
            ->where('kta.tahun_ajaran_id', $ta->id)
            ->orderByDesc('sp.tanggal')
            ->get(['sp.id', 'sp.kelas_tahun_ajaran_id', 'k.nama_kelas', 'sp.judul_kegiatan', 'sp.tanggal', 'sp.file_nama', 'sp.file_mime', 'sp.file_path'])
            ->map(static fn (stdClass $r): array => [
                'id' => self::teks($r->id),
                'kelas_id' => self::teks($r->kelas_tahun_ajaran_id),
                'nama_kelas' => self::teks($r->nama_kelas),
                'judul_kegiatan' => self::teks($r->judul_kegiatan),
                'tanggal' => substr(self::teks($r->tanggal), 0, 10),
                'file_nama' => self::teksAtauNull($r->file_nama),
                'file_mime' => self::teksAtauNull($r->file_mime),
                'ada_file' => self::teks($r->file_path) !== '',
            ])->values()->all();

        return $this->ok('Silabus kegiatan pramuka', $data);
    }

    /** POST /pramuka/api/silabus (multipart: kelas_id, judul_kegiatan, tanggal, file?) */
    public function simpanSilabus(Request $request): JsonResponse
    {
        $rombel = $this->rombel($request->input('kelas_id'));
        $judul = $this->judul($request->input('judul_kegiatan'), 'Judul kegiatan wajib diisi');
        $tanggal = $this->tanggal($request->input('tanggal'));
        $file = $this->berkasOpsional($request, 'file', self::LAMPIRAN, self::MAKS_BERKAS, self::PESAN_LAMPIRAN);

        /** @var User $user */
        $user = $request->user();
        $id = (string) Str::uuid();
        DB::table('silabus_pramuka')->insert([
            'id' => $id,
            'kelas_tahun_ajaran_id' => $rombel,
            'judul_kegiatan' => $judul,
            'tanggal' => $tanggal,
            'file_path' => $file === null ? null : $this->simpanBerkas($file, 'pramuka/silabus', self::LAMPIRAN),
            'file_nama' => $file === null ? null : mb_substr($file->getClientOriginalName(), 0, 255),
            'file_mime' => $file?->getMimeType(),
            'dibuat_oleh' => $user->id,
        ]);

        return $this->ok('Silabus berhasil disimpan', ['id' => $id], 201);
    }

    /** GET /pramuka/api/silabus/{id}/berkas?unduh=1 */
    public function berkasSilabus(Request $request, string $id): StreamedResponse
    {
        $r = $this->baris('silabus_pramuka', $id, 'Silabus tidak ditemukan');

        return $this->kirimBerkas($request, self::teksAtauNull($r->file_path), self::teksAtauNull($r->file_nama), self::teksAtauNull($r->file_mime));
    }

    /** DELETE /pramuka/api/silabus/{id} */
    public function hapusSilabus(string $id): JsonResponse
    {
        $r = $this->baris('silabus_pramuka', $id, 'Silabus tidak ditemukan');
        DB::table('silabus_pramuka')->where('id', $r->id)->delete();
        $this->hapusBerkas(self::teksAtauNull($r->file_path));

        return $this->ok('Silabus berhasil dihapus', null);
    }

    // ─── Laporan kegiatan ─────────────────────────────────────────────

    /** GET /pramuka/api/laporan?tahun_ajaran_id= — laporan dengan tanggal dalam rentang tahun ajaran. */
    public function laporan(Request $request): JsonResponse
    {
        $ta = $this->tahunAjaran($request->query('tahun_ajaran_id'));
        $data = DB::table('laporan_pramuka')
            ->when($ta->tanggal_mulai !== null, static fn (Builder $q): Builder => $q->where('tanggal', '>=', $ta->tanggal_mulai))
            ->when($ta->tanggal_selesai !== null, static fn (Builder $q): Builder => $q->where('tanggal', '<=', $ta->tanggal_selesai))
            ->orderByDesc('tanggal')
            ->get()
            ->map(static fn (stdClass $r): array => [
                'id' => self::teks($r->id),
                'judul' => self::teks($r->judul),
                'deskripsi' => self::teksAtauNull($r->deskripsi),
                'tanggal' => substr(self::teks($r->tanggal), 0, 10),
                'file_nama' => self::teksAtauNull($r->file_nama),
                'file_mime' => self::teksAtauNull($r->file_mime),
                'ada_file' => self::teks($r->file_path) !== '',
            ])->values()->all();

        return $this->ok('Laporan kegiatan pramuka', $data);
    }

    /** POST /pramuka/api/laporan (multipart: judul, deskripsi, tanggal, file?) */
    public function simpanLaporan(Request $request): JsonResponse
    {
        $judul = $this->judul($request->input('judul'), 'Judul laporan wajib diisi');
        $tanggal = $this->tanggal($request->input('tanggal'));
        $file = $this->berkasOpsional($request, 'file', self::LAMPIRAN, self::MAKS_BERKAS, self::PESAN_LAMPIRAN);

        /** @var User $user */
        $user = $request->user();
        $id = (string) Str::uuid();
        DB::table('laporan_pramuka')->insert([
            'id' => $id,
            'judul' => $judul,
            'deskripsi' => self::teksAtauNull($request->input('deskripsi')),
            'tanggal' => $tanggal,
            'file_path' => $file === null ? null : $this->simpanBerkas($file, 'pramuka/laporan', self::LAMPIRAN),
            'file_nama' => $file === null ? null : mb_substr($file->getClientOriginalName(), 0, 255),
            'file_mime' => $file?->getMimeType(),
            'dibuat_oleh' => $user->id,
        ]);

        return $this->ok('Laporan berhasil disimpan', ['id' => $id], 201);
    }

    /** GET /pramuka/api/laporan/{id}/berkas?unduh=1 */
    public function berkasLaporan(Request $request, string $id): StreamedResponse
    {
        $r = $this->baris('laporan_pramuka', $id, 'Laporan tidak ditemukan');

        return $this->kirimBerkas($request, self::teksAtauNull($r->file_path), self::teksAtauNull($r->file_nama), self::teksAtauNull($r->file_mime));
    }

    /** DELETE /pramuka/api/laporan/{id} */
    public function hapusLaporan(string $id): JsonResponse
    {
        $r = $this->baris('laporan_pramuka', $id, 'Laporan tidak ditemukan');
        DB::table('laporan_pramuka')->where('id', $r->id)->delete();
        $this->hapusBerkas(self::teksAtauNull($r->file_path));

        return $this->ok('Laporan berhasil dihapus', null);
    }

    // ─── Bantuan ──────────────────────────────────────────────────────

    private function rombel(mixed $id): string
    {
        if (! is_string($id) || $id === '') {
            $this->gagal(400, 'kelas_id wajib diisi');
        }
        if (! Str::isUuid($id) || ! DB::table('kelas_tahun_ajaran')->where('id', $id)->exists()) {
            $this->gagal(404, 'Kelas tidak ditemukan');
        }

        return $id;
    }

    /** @return list<array{id: string, nisn: string|null, nama_lengkap: string}> */
    private function siswaAktif(string $rombel): array
    {
        return array_values(DB::table('siswa_kelas_tahun_ajaran as skta')
            ->join('siswa as s', 's.id', '=', 'skta.siswa_id')
            ->where('skta.kelas_tahun_ajaran_id', $rombel)
            ->where('skta.status', 'aktif')
            ->orderBy('s.nama_lengkap')
            ->get(['s.id', 's.nisn', 's.nama_lengkap'])
            ->map(static fn (stdClass $r): array => [
                'id' => self::teks($r->id),
                'nisn' => self::teksAtauNull($r->nisn),
                'nama_lengkap' => self::teks($r->nama_lengkap),
            ])->all());
    }

    private function queryAbsensi(): Builder
    {
        return DB::table('absensi_pramuka as ap')
            ->join('kegiatan_pramuka as kp', 'kp.id', '=', 'ap.kegiatan_id')
            ->join('kelas_tahun_ajaran as kta', 'kta.id', '=', 'kp.kelas_tahun_ajaran_id')
            ->join('kelas as k', 'k.id', '=', 'kta.kelas_id')
            ->join('siswa as s', 's.id', '=', 'ap.siswa_id')
            ->select([
                'ap.id', 'ap.kegiatan_id', 'kp.tanggal', 'kp.deskripsi', 'kp.kelas_tahun_ajaran_id as kelas_id', 'k.nama_kelas',
                'ap.siswa_id', 's.nisn', 's.nama_lengkap', 'ap.status', 'ap.keterangan',
            ]);
    }

    private function judul(mixed $nilai, string $pesanKosong): string
    {
        $judul = trim(self::teks($nilai));
        if ($judul === '') {
            $this->gagal(400, $pesanKosong);
        }
        if (mb_strlen($judul) > 255) {
            $this->gagal(400, 'Judul paling banyak 255 karakter');
        }

        return $judul;
    }

    private function baris(string $tabel, string $id, string $pesan): stdClass
    {
        $r = Str::isUuid($id) ? DB::table($tabel)->where('id', $id)->first() : null;
        if ($r === null) {
            $this->gagal(404, $pesan);
        }

        return $r;
    }
}
