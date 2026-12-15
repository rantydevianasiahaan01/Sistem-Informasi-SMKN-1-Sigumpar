<?php

namespace App\Http\Controllers\Academic\Api;

use App\Http\Controllers\Controller;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use stdClass;

/**
 * Jadwal mengajar (port `jadwalController.js`). Satu jadwal menunjuk satu pengampu
 * (mapel + kelas + guru) tahun ajaran aktif. Bentrok guru, kelas, atau ruang di hari
 * dan jam yang sama ditolak 409 dengan pesan yang menyebut jadwal lawannya.
 */
final class JadwalApiController extends Controller
{
    use MasterTu;

    public const HARI = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

    public function index(): JsonResponse
    {
        $data = $this->kueri()
            ->where('kta.tahun_ajaran_id', $this->tahunAktifId())
            ->orderByRaw("CASE j.hari WHEN 'Senin' THEN 1 WHEN 'Selasa' THEN 2 WHEN 'Rabu' THEN 3 WHEN 'Kamis' THEN 4 WHEN 'Jumat' THEN 5 WHEN 'Sabtu' THEN 6 ELSE 7 END")
            ->orderByRaw('j.jam_ke ASC NULLS LAST')
            ->orderBy('j.waktu_mulai')
            ->get()
            ->map(self::rapikan(...));

        return $this->ok('Daftar jadwal mengajar', $data);
    }

    /** Mapel & kelas yang diajar seorang guru di tahun aktif (pilihan kedua di form). */
    public function pengampu(Request $request): JsonResponse
    {
        $guru = $this->cari('guru', $request->query('guru_id'), 'Guru tidak ditemukan');
        $data = DB::table('pengampu as p')
            ->join('mata_pelajaran as m', 'm.id', '=', 'p.mapel_id')
            ->join('kelas_tahun_ajaran as kta', 'kta.id', '=', 'p.kelas_tahun_ajaran_id')
            ->join('kelas as k', 'k.id', '=', 'kta.kelas_id')
            ->where('p.guru_id', $guru->id)
            ->where('kta.tahun_ajaran_id', $this->tahunAktifId())
            ->orderBy('m.nama_mapel')->orderBy('k.nama_kelas')
            ->get(['p.id', 'm.nama_mapel', 'k.id as kelas_id', 'k.nama_kelas']);

        return $this->ok('Daftar mapel dan kelas guru', $data);
    }

    public function simpan(Request $request): JsonResponse
    {
        $data = $this->isian($request);
        $this->pastikanTidakBentrok($data, null);
        $id = (string) Str::uuid();
        DB::table('jadwal_mengajar')->insert(['id' => $id, ...$data]);

        return $this->ok('Jadwal mengajar berhasil disimpan', ['id' => $id, ...$data], 201);
    }

    public function ubah(Request $request, string $id): JsonResponse
    {
        $this->cari('jadwal_mengajar', $id, 'Jadwal tidak ditemukan');
        $data = $this->isian($request);
        $this->pastikanTidakBentrok($data, $id);
        DB::table('jadwal_mengajar')->where('id', $id)->update($data);

        return $this->ok('Jadwal mengajar berhasil diperbarui', ['id' => $id, ...$data]);
    }

    public function hapus(string $id): JsonResponse
    {
        $this->cari('jadwal_mengajar', $id, 'Jadwal tidak ditemukan');
        $this->pastikanTidakDipakai('jadwal_mengajar', [$id], 'Jadwal sudah dipakai untuk absensi siswa sehingga tidak bisa dihapus');
        DB::table('jadwal_mengajar')->where('id', $id)->delete();

        return $this->ok('Jadwal mengajar berhasil dihapus', null);
    }

    private function kueri(): Builder
    {
        return DB::table('jadwal_mengajar as j')
            ->join('pengampu as p', 'p.id', '=', 'j.pengampu_id')
            ->join('mata_pelajaran as m', 'm.id', '=', 'p.mapel_id')
            ->join('kelas_tahun_ajaran as kta', 'kta.id', '=', 'p.kelas_tahun_ajaran_id')
            ->join('kelas as k', 'k.id', '=', 'kta.kelas_id')
            ->join('guru as g', 'g.id', '=', 'p.guru_id')
            ->select([
                'j.id', 'j.pengampu_id', 'j.hari', 'j.jam_ke', 'j.ruang', 'j.waktu_mulai', 'j.waktu_berakhir',
                'm.nama_mapel as mata_pelajaran', 'k.id as kelas_id', 'k.nama_kelas', 'g.id as guru_id', 'g.nama_lengkap as nama_guru',
            ]);
    }

    /** @return array<array-key, mixed> waktu dipotong ke JJ:MM */
    private static function rapikan(stdClass $j): array
    {
        return [
            ...(array) $j,
            'waktu_mulai' => substr(self::teks($j->waktu_mulai), 0, 5),
            'waktu_berakhir' => substr(self::teks($j->waktu_berakhir), 0, 5),
        ];
    }

    /**
     * Dua jadwal beririsan bila harinya sama dan jamnya tumpang tindih atau jam ke-nya sama;
     * bentrok bila guru, kelas, atau ruangnya sama (hanya di tahun ajaran yang sama).
     *
     * @param  array{pengampu_id: string, hari: string, jam_ke: ?int, ruang: ?string, waktu_mulai: string, waktu_berakhir: string}  $data
     */
    private function pastikanTidakBentrok(array $data, ?string $kecuali): void
    {
        $p = DB::table('pengampu as p')->join('kelas_tahun_ajaran as kta', 'kta.id', '=', 'p.kelas_tahun_ajaran_id')
            ->where('p.id', $data['pengampu_id'])->first(['p.guru_id', 'kta.kelas_id', 'kta.tahun_ajaran_id']);
        if ($p === null) {
            $this->gagal(400, 'Mata pelajaran & kelas tidak ditemukan');
        }
        $lawan = $this->kueri()
            ->where('kta.tahun_ajaran_id', $p->tahun_ajaran_id)
            ->where('j.hari', $data['hari'])
            ->where('j.id', '!=', $kecuali ?? '00000000-0000-0000-0000-000000000000')
            ->where(static function (Builder $w) use ($data): void {
                $w->where(static fn (Builder $t) => $t->where('j.waktu_mulai', '<', $data['waktu_berakhir'])->where('j.waktu_berakhir', '>', $data['waktu_mulai']));
                if ($data['jam_ke'] !== null) {
                    $w->orWhere('j.jam_ke', $data['jam_ke']);
                }
            })
            ->where(static function (Builder $w) use ($p, $data): void {
                $w->where('p.guru_id', $p->guru_id)->orWhere('kta.kelas_id', $p->kelas_id);
                if ($data['ruang'] !== null) {
                    $w->orWhereRaw('LOWER(j.ruang) = LOWER(?)', [$data['ruang']]);
                }
            })
            ->orderBy('j.waktu_mulai')
            ->first();
        if ($lawan === null) {
            return;
        }
        $subjek = match (true) {
            $lawan->guru_id === $p->guru_id => 'Guru '.self::teks($lawan->nama_guru),
            $lawan->kelas_id === $p->kelas_id => 'Kelas '.self::teks($lawan->nama_kelas),
            default => 'Ruang '.self::teks($lawan->ruang),
        };
        $rentang = substr(self::teks($lawan->waktu_mulai), 0, 5).'–'.substr(self::teks($lawan->waktu_berakhir), 0, 5);
        $this->gagal(409, "{$subjek} sudah terpakai pada {$data['hari']} {$rentang} untuk ".self::teks($lawan->mata_pelajaran).'.');
    }

    /** @return array{pengampu_id: string, hari: string, jam_ke: ?int, ruang: ?string, waktu_mulai: string, waktu_berakhir: string} */
    private function isian(Request $request): array
    {
        $pengampu = self::teksAtauNull($request->input('pengampu_id'));
        if ($pengampu === null || ! Str::isUuid($pengampu)) {
            $this->gagal(400, 'Pilih guru serta mata pelajaran & kelas terlebih dahulu');
        }
        $hari = self::teks($request->input('hari'));
        if (! in_array($hari, self::HARI, true)) {
            $this->gagal(400, 'Hari harus Senin sampai Sabtu');
        }
        $jamKe = self::teksAtauNull($request->input('jam_ke'));
        if ($jamKe !== null && (! ctype_digit($jamKe) || (int) $jamKe < 1 || (int) $jamKe > 15)) {
            $this->gagal(400, 'Jam ke- harus angka 1 sampai 15');
        }
        $mulai = self::teks($request->input('waktu_mulai'));
        $selesai = self::teks($request->input('waktu_berakhir'));
        if ($mulai === '' || $selesai === '') {
            $this->gagal(400, 'Waktu mulai dan selesai wajib diisi');
        }
        if (preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', $mulai) !== 1 || preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', $selesai) !== 1) {
            $this->gagal(400, 'Waktu harus berformat JJ:MM');
        }
        if ($selesai <= $mulai) {
            $this->gagal(400, 'Waktu selesai harus lebih besar dari waktu mulai');
        }

        return [
            'pengampu_id' => $pengampu,
            'hari' => $hari,
            'jam_ke' => $jamKe === null ? null : (int) $jamKe,
            'ruang' => $this->opsional($request, 'ruang', 50, 'Ruang maksimal 50 karakter'),
            'waktu_mulai' => $mulai,
            'waktu_berakhir' => $selesai,
        ];
    }
}
