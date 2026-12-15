<?php

namespace App\Http\Controllers\Guru;

use App\Http\Controllers\Controller;
use App\Models\User;
use DateTimeImmutable;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use stdClass;

/**
 * API JSON Absensi Siswa guru mapel — aturan sama dengan `/api/student/absensi-mapel/*`
 * sistem lama, dipasang di `/guru/absensi-siswa/*` dengan sesi Laravel.
 *
 * - Absensi dicatat per jadwal mengajar dan tanggal; tanggal wajib jatuh pada hari jadwal.
 * - Hanya siswa berstatus aktif di rombel jadwal yang boleh diabsen (K-16).
 * - Simpan ulang di tanggal yang sama memperbarui baris lama (unik siswa+tanggal+jadwal).
 * - Kepemilikan lewat `pengampu.guru_id`. Akun tanpa data guru (admin) melihat semua.
 */
final class AbsensiSiswaApiController extends Controller
{
    public const STATUS = ['hadir', 'izin', 'sakit', 'alpa', 'terlambat'];

    private const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

    private const MAKS_BARIS = 200;

    /** GET /guru/absensi-siswa/jadwal — jadwal mengajar milik guru pada tahun ajaran terpilih. */
    public function daftarJadwal(Request $request): JsonResponse
    {
        $taId = $this->tahunAjaranId($request->query('tahun_ajaran_id'));
        $baris = $this->queryJadwal($request)->where('kta.tahun_ajaran_id', $taId)->get()
            ->map(fn (stdClass $r): array => $this->bentukJadwal($r))
            ->all();

        usort($baris, static fn (array $a, array $b): int => [self::urutanHari($a['hari']), $a['waktu_mulai'], $a['nama_kelas']]
            <=> [self::urutanHari($b['hari']), $b['waktu_mulai'], $b['nama_kelas']]);

        return $this->ok('Jadwal absensi mapel', $baris);
    }

    /** GET /guru/absensi-siswa/pengampu — pasangan kelas/mapel milik guru (untuk Rekap). */
    public function daftarPengampu(Request $request): JsonResponse
    {
        $taId = $this->tahunAjaranId($request->query('tahun_ajaran_id'));
        $data = $this->queryPengampu($request)->where('kta.tahun_ajaran_id', $taId)
            ->orderBy('k.nama_kelas')->orderBy('m.nama_mapel')->get()
            ->map(fn (stdClass $r): array => $this->bentukPengampu($r))
            ->values()->all();

        return $this->ok('Kelas dan mapel yang diampu', $data);
    }

    /** GET /guru/absensi-siswa/siswa?jadwal_id= — siswa aktif kelas jadwal. */
    public function daftarSiswa(Request $request): JsonResponse
    {
        $jadwal = $this->jadwal($request, $request->query('jadwal_id'));

        return $this->ok('Siswa kelas jadwal', [
            'jadwal' => $jadwal,
            'siswa' => $this->siswaAktif($jadwal['kelas_tahun_ajaran_id']),
        ]);
    }

    /** GET /guru/absensi-siswa/data?jadwal_id=&tanggal=&tanggal_mulai=&tanggal_akhir= — absensi tercatat (riwayat). */
    public function daftarAbsensi(Request $request): JsonResponse
    {
        $jadwal = $this->jadwal($request, $request->query('jadwal_id'));

        $q = DB::table('absensi_siswa as a')
            ->join('siswa as s', 's.id', '=', 'a.siswa_id')
            ->where('a.jadwal_id', $jadwal['id'])
            ->select(['a.id', 'a.siswa_id', 'a.tanggal', 'a.status', 'a.keterangan', 's.nisn', 's.nama_lengkap']);

        foreach (['tanggal' => '=', 'tanggal_mulai' => '>=', 'tanggal_akhir' => '<='] as $param => $op) {
            $nilai = $request->query($param);
            if ($nilai !== null && $nilai !== '') {
                $q->where('a.tanggal', $op, $this->tanggal($nilai, $param));
            }
        }

        // Membaca catatan lama tetap menampilkan siswa yang sudah dikembalikan.
        $data = $q->orderByDesc('a.tanggal')->orderBy('s.nama_lengkap')->get()
            ->map(static fn (stdClass $r): array => [
                'id' => self::teks($r->id),
                'siswa_id' => self::teks($r->siswa_id),
                'tanggal' => substr(self::teks($r->tanggal), 0, 10),
                'status' => self::teks($r->status),
                'keterangan' => $r->keterangan === null ? null : self::teks($r->keterangan),
                'nisn' => $r->nisn === null ? null : self::teks($r->nisn),
                'nama_lengkap' => self::teks($r->nama_lengkap),
                'nama_kelas' => $jadwal['nama_kelas'],
                'nama_mapel' => $jadwal['nama_mapel'],
            ])
            ->values()->all();

        return $this->ok('Riwayat absensi mapel', $data);
    }

    /** POST /guru/absensi-siswa/data — simpan absensi satu jadwal pada satu tanggal. */
    public function simpan(Request $request): JsonResponse
    {
        $jadwalId = $request->input('jadwal_id');
        $tanggal = $request->input('tanggal');
        $daftar = $request->input('data_absensi');
        if (! is_string($jadwalId) || $jadwalId === '' || ! is_string($tanggal) || $tanggal === '' || ! is_array($daftar)) {
            $this->gagal(400, 'jadwal_id, tanggal, dan data_absensi wajib diisi');
        }

        $jadwal = $this->jadwal($request, $jadwalId);
        $tanggal = $this->tanggal($tanggal, 'tanggal');

        $hariTanggal = self::HARI[(int) (new DateTimeImmutable($tanggal))->format('w')];
        if (self::normalHari($hariTanggal) !== self::normalHari($jadwal['hari'])) {
            $this->gagal(400, "Tanggal {$tanggal} adalah hari {$hariTanggal}, bukan jadwal {$jadwal['hari']}");
        }

        if ($daftar === []) {
            $this->gagal(400, 'data_absensi tidak boleh kosong');
        }
        if (count($daftar) > self::MAKS_BARIS) {
            $this->gagal(400, 'Paling banyak '.self::MAKS_BARIS.' siswa per penyimpanan');
        }

        $aktif = array_column($this->siswaAktif($jadwal['kelas_tahun_ajaran_id']), 'id');
        /** @var User $user */
        $user = $request->user();

        $baris = [];
        foreach (array_values($daftar) as $i => $item) {
            $no = $i + 1;
            if (! is_array($item)) {
                $this->gagal(400, "Baris {$no}: format tidak valid");
            }
            $siswaId = self::teks($item['siswa_id'] ?? null);
            if ($siswaId === '') {
                $this->gagal(400, "Baris {$no}: siswa_id wajib diisi");
            }
            if (! in_array($siswaId, $aktif, true)) {
                $this->gagal(400, "Siswa ID {$siswaId} tidak terdaftar di kelas jadwal ini");
            }
            if (isset($baris[$siswaId])) {
                $this->gagal(400, "Siswa {$siswaId} dikirim lebih dari sekali");
            }
            $status = strtolower(self::teks($item['status'] ?? null));
            if (! in_array($status, self::STATUS, true)) {
                $this->gagal(400, "Baris {$no}: status harus salah satu dari ".implode(', ', self::STATUS));
            }
            $keterangan = trim(self::teks($item['keterangan'] ?? null));
            if (mb_strlen($keterangan) > 255) {
                $this->gagal(400, "Baris {$no}: keterangan paling banyak 255 karakter");
            }

            $baris[$siswaId] = [
                'id' => (string) Str::uuid(),
                'jadwal_id' => $jadwal['id'],
                'siswa_id' => $siswaId,
                'tanggal' => $tanggal,
                'status' => $status,
                'keterangan' => $keterangan === '' ? null : $keterangan,
                'dicatat_oleh' => $user->id,
            ];
        }

        DB::table('absensi_siswa')->upsert(
            array_values($baris),
            ['siswa_id', 'tanggal', 'jadwal_id'],
            ['status', 'keterangan', 'dicatat_oleh'],
        );

        return $this->ok('Absensi mapel berhasil disimpan', ['jadwal' => $jadwal, 'jumlah' => count($baris)], 201);
    }

    /** GET /guru/absensi-siswa/rekap?pengampu_id=&tanggal_mulai=&tanggal_akhir= — jumlah status per siswa. */
    public function rekap(Request $request): JsonResponse
    {
        $id = $request->query('pengampu_id');
        if (! is_string($id) || $id === '') {
            $this->gagal(400, 'pengampu_id wajib diisi');
        }
        $r = Str::isUuid($id) ? $this->queryPengampu($request)->where('p.id', $id)->first() : null;
        if ($r === null) {
            $this->gagal(404, 'Kelas/mapel tidak ditemukan');
        }
        $pengampu = $this->bentukPengampu($r);

        $q = DB::table('absensi_siswa as a')
            ->join('jadwal_mengajar as j', 'j.id', '=', 'a.jadwal_id')
            ->where('j.pengampu_id', $pengampu['id'])
            ->groupBy('a.siswa_id')
            ->select(['a.siswa_id', DB::raw('COUNT(*) as total')]);
        foreach (self::STATUS as $status) {
            $q->addSelect(DB::raw("COUNT(*) FILTER (WHERE a.status = '{$status}') as {$status}"));
        }
        foreach (['tanggal_mulai' => '>=', 'tanggal_akhir' => '<='] as $param => $op) {
            $nilai = $request->query($param);
            if ($nilai !== null && $nilai !== '') {
                $q->where('a.tanggal', $op, $this->tanggal($nilai, $param));
            }
        }
        $hitung = $q->get()->keyBy('siswa_id');

        $siswa = array_map(static function (array $s) use ($hitung): array {
            $h = $hitung->get($s['id']);
            foreach ([...self::STATUS, 'total'] as $k) {
                $s[$k] = $h instanceof stdClass ? (int) self::teks($h->{$k}) : 0;
            }
            $s['persen_hadir'] = $s['total'] > 0 ? (int) round($s['hadir'] / $s['total'] * 100) : 0;

            return $s;
        }, $this->siswaAktif($pengampu['kelas_tahun_ajaran_id']));

        return $this->ok('Rekap absensi mapel', ['pengampu' => $pengampu, 'siswa' => $siswa]);
    }

    // ─── Konteks ──────────────────────────────────────────────────────

    private function tahunAjaranId(mixed $id): string
    {
        if (is_string($id) && $id !== '') {
            if (! Str::isUuid($id) || ! DB::table('tahun_ajaran')->where('id', $id)->exists()) {
                $this->gagal(404, 'Tahun ajaran tidak ditemukan');
            }

            return $id;
        }

        $aktif = DB::table('tahun_ajaran')->where('is_active', true)->value('id');
        if (! is_string($aktif)) {
            $this->gagal(400, 'Belum ada tahun ajaran aktif');
        }

        return $aktif;
    }

    private function queryPengampu(Request $request): Builder
    {
        /** @var User $user */
        $user = $request->user();

        return DB::table('pengampu as p')
            ->join('mata_pelajaran as m', 'm.id', '=', 'p.mapel_id')
            ->join('kelas_tahun_ajaran as kta', 'kta.id', '=', 'p.kelas_tahun_ajaran_id')
            ->join('kelas as k', 'k.id', '=', 'kta.kelas_id')
            ->when($user->guru_id !== null, static fn (Builder $q): Builder => $q->where('p.guru_id', $user->guru_id))
            ->select(['p.id', 'p.kelas_tahun_ajaran_id', 'm.id as mapel_id', 'm.nama_mapel', 'k.id as kelas_id', 'k.nama_kelas']);
    }

    /**
     * @return array{id: string, kelas_tahun_ajaran_id: string, mapel_id: string, nama_mapel: string, kelas_id: string, nama_kelas: string}
     */
    private function bentukPengampu(stdClass $r): array
    {
        return [
            'id' => self::teks($r->id),
            'kelas_tahun_ajaran_id' => self::teks($r->kelas_tahun_ajaran_id),
            'mapel_id' => self::teks($r->mapel_id),
            'nama_mapel' => self::teks($r->nama_mapel),
            'kelas_id' => self::teks($r->kelas_id),
            'nama_kelas' => self::teks($r->nama_kelas),
        ];
    }

    private function queryJadwal(Request $request): Builder
    {
        return $this->queryPengampu($request)
            ->join('jadwal_mengajar as j', 'j.pengampu_id', '=', 'p.id')
            ->addSelect(['j.id as jadwal_id', 'j.hari', 'j.jam_ke', 'j.ruang', 'j.waktu_mulai', 'j.waktu_berakhir']);
    }

    /**
     * @return array{id: string, pengampu_id: string, kelas_tahun_ajaran_id: string, mapel_id: string, nama_mapel: string, kelas_id: string, nama_kelas: string, hari: string, jam_ke: int|null, ruang: string|null, waktu_mulai: string, waktu_berakhir: string}
     */
    private function bentukJadwal(stdClass $r): array
    {
        $p = $this->bentukPengampu($r);

        return [
            'id' => self::teks($r->jadwal_id),
            'pengampu_id' => $p['id'],
            'kelas_tahun_ajaran_id' => $p['kelas_tahun_ajaran_id'],
            'mapel_id' => $p['mapel_id'],
            'nama_mapel' => $p['nama_mapel'],
            'kelas_id' => $p['kelas_id'],
            'nama_kelas' => $p['nama_kelas'],
            'hari' => self::teks($r->hari),
            'jam_ke' => is_numeric($r->jam_ke) ? (int) $r->jam_ke : null,
            'ruang' => $r->ruang === null ? null : self::teks($r->ruang),
            'waktu_mulai' => substr(self::teks($r->waktu_mulai), 0, 5),
            'waktu_berakhir' => substr(self::teks($r->waktu_berakhir), 0, 5),
        ];
    }

    /**
     * Jadwal milik guru yang login. Milik guru lain dijawab 404 supaya keberadaannya tidak bocor.
     *
     * @return array{id: string, pengampu_id: string, kelas_tahun_ajaran_id: string, mapel_id: string, nama_mapel: string, kelas_id: string, nama_kelas: string, hari: string, jam_ke: int|null, ruang: string|null, waktu_mulai: string, waktu_berakhir: string}
     */
    private function jadwal(Request $request, mixed $id): array
    {
        if (! is_string($id) || $id === '') {
            $this->gagal(400, 'jadwal_id wajib diisi');
        }
        $r = Str::isUuid($id) ? $this->queryJadwal($request)->where('j.id', $id)->first() : null;
        if ($r === null) {
            $this->gagal(404, 'Jadwal tidak ditemukan');
        }

        return $this->bentukJadwal($r);
    }

    /**
     * @return list<array{id: string, nisn: string|null, nama_lengkap: string}>
     */
    private function siswaAktif(string $rombelId): array
    {
        return array_values(DB::table('siswa_kelas_tahun_ajaran as skta')
            ->join('siswa as s', 's.id', '=', 'skta.siswa_id')
            ->where('skta.kelas_tahun_ajaran_id', $rombelId)
            ->where('skta.status', 'aktif')
            ->orderBy('s.nama_lengkap')
            ->get(['s.id', 's.nisn', 's.nama_lengkap'])
            ->map(static fn (stdClass $r): array => [
                'id' => self::teks($r->id),
                'nisn' => $r->nisn === null ? null : self::teks($r->nisn),
                'nama_lengkap' => self::teks($r->nama_lengkap),
            ])
            ->all());
    }

    // ─── Bantuan ──────────────────────────────────────────────────────

    private function tanggal(mixed $nilai, string $nama): string
    {
        $teks = is_string($nilai) ? $nilai : '';
        $d = DateTimeImmutable::createFromFormat('!Y-m-d', $teks);
        if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $teks) !== 1 || $d === false || $d->format('Y-m-d') !== $teks) {
            $this->gagal(400, "{$nama} harus berformat YYYY-MM-DD");
        }

        return $teks;
    }

    private static function normalHari(string $hari): string
    {
        return (string) preg_replace('/[^a-z]/', '', strtolower($hari));
    }

    private static function urutanHari(string $hari): int
    {
        $i = array_search(self::normalHari($hari), array_map(self::normalHari(...), self::HARI), true);

        // Minggu di akhir pekan sekolah; hari tak dikenal paling akhir.
        return $i === false ? 9 : ($i === 0 ? 7 : $i);
    }

    private static function teks(mixed $nilai): string
    {
        return is_scalar($nilai) ? (string) $nilai : '';
    }

    private function ok(string $pesan, mixed $data, int $status = 200): JsonResponse
    {
        return response()->json(['success' => true, 'message' => $pesan, 'data' => $data], $status);
    }

    private function gagal(int $status, string $pesan): never
    {
        throw new HttpResponseException(response()->json(['success' => false, 'message' => $pesan, 'data' => null], $status));
    }
}
