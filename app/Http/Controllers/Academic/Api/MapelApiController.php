<?php

namespace App\Http\Controllers\Academic\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use stdClass;

/**
 * Mata pelajaran dengan tampilan lama (nama + kelas + guru mapel) di atas PDM v2.
 *
 * Satu baris tabel = satu `pengampu` di tahun ajaran aktif (id `p-…`), atau mata
 * pelajaran yang belum punya pengampu di tahun itu (id `m-…`). Nama mapel disimpan
 * sekali di `mata_pelajaran` dan dipakai bersama oleh semua kelas.
 */
final class MapelApiController extends Controller
{
    use MasterTu;

    private const SUDAH_ADA = 'Mata pelajaran ini sudah punya guru di kelas tersebut';

    private const MASIH_DIPAKAI = 'Mata pelajaran masih dipakai jadwal, nilai, atau data lain sehingga tidak bisa dihapus';

    public function index(): JsonResponse
    {
        $tahunId = $this->tahunAktifId();
        $pengampu = DB::table('pengampu')
            ->join('mata_pelajaran as m', 'm.id', '=', 'pengampu.mapel_id')
            ->join('kelas_tahun_ajaran as kta', 'kta.id', '=', 'pengampu.kelas_tahun_ajaran_id')
            ->join('kelas', 'kelas.id', '=', 'kta.kelas_id')
            ->join('guru', 'guru.id', '=', 'pengampu.guru_id')
            ->where('kta.tahun_ajaran_id', $tahunId)
            ->select(['pengampu.id', 'm.id as mapel_id', 'm.nama_mapel', 'kelas.id as kelas_id', 'kelas.nama_kelas', 'guru.id as guru_id', 'guru.nama_lengkap as nama_guru'])
            ->get()
            ->map(static fn (stdClass $r): array => [...(array) $r, 'id' => 'p-'.self::teks($r->id), 'pengampu_id' => $r->id]);
        $dipakai = $pengampu->pluck('mapel_id')->all();
        $tanpaPengampu = DB::table('mata_pelajaran')
            ->whereNotIn('id', $dipakai)
            ->select(['id', 'nama_mapel'])
            ->get()
            ->map(static fn (stdClass $r): array => [
                'id' => 'm-'.self::teks($r->id), 'mapel_id' => $r->id, 'nama_mapel' => $r->nama_mapel,
                'kelas_id' => null, 'nama_kelas' => null, 'guru_id' => null, 'nama_guru' => null, 'pengampu_id' => null,
            ]);
        $data = $pengampu->concat($tanpaPengampu)
            ->sortBy(static fn (array $r): string => mb_strtolower(self::teks($r['nama_mapel'])).'|'.self::teks($r['nama_kelas']))
            ->values();

        return $this->ok('Daftar mata pelajaran', $data);
    }

    public function simpan(Request $request): JsonResponse
    {
        [$nama, $kelas, $guru] = $this->isian($request);
        $hasil = $this->transaksi(function () use ($nama, $kelas, $guru): array {
            $mapel = $this->mapelBernama($nama);
            if ($mapel !== null && $kelas === null) {
                $this->gagal(409, 'Mata pelajaran sudah terdaftar');
            }
            $mapelId = $mapel !== null ? self::teks($mapel->id) : $this->buatMapel($nama);

            return ['mapel_id' => $mapelId, 'pengampu_id' => $kelas !== null ? $this->buatPengampu($mapelId, $kelas, (string) $guru) : null];
        }, self::SUDAH_ADA);

        return $this->ok('Mata pelajaran berhasil disimpan', $hasil, 201);
    }

    public function ubah(Request $request, string $id): JsonResponse
    {
        [$jenis, $baris] = $this->baris($id);
        [$nama, $kelas, $guru] = $this->isian($request);
        $this->transaksi(function () use ($jenis, $baris, $nama, $kelas, $guru): void {
            if ($jenis === 'p') {
                $this->ubahPengampu($baris, $nama, $kelas, $guru);

                return;
            }
            $lain = $this->mapelBernama($nama);
            if ($lain !== null && $lain->id !== $baris->id) {
                $this->gagal(409, 'Mata pelajaran dengan nama itu sudah ada');
            }
            DB::table('mata_pelajaran')->where('id', $baris->id)->update(['nama_mapel' => $nama]);
            if ($kelas !== null) {
                $this->buatPengampu(self::teks($baris->id), $kelas, (string) $guru);
            }
        }, self::SUDAH_ADA);

        return $this->ok('Mata pelajaran berhasil diperbarui', ['id' => $id]);
    }

    public function hapus(string $id): JsonResponse
    {
        [$jenis, $baris] = $this->baris($id);
        $tabel = $jenis === 'p' ? 'pengampu' : 'mata_pelajaran';
        $this->pastikanTidakDipakai($tabel, [self::teks($baris->id)], self::MASIH_DIPAKAI);
        DB::table($tabel)->where('id', $baris->id)->delete();

        return $this->ok('Mata pelajaran berhasil dihapus', null);
    }

    /** Ganti nama/kelas/guru satu pengampu. Kelas & guru dikosongkan = pengampu dihapus, mapel tetap ada. */
    private function ubahPengampu(stdClass $p, string $nama, ?string $kelas, ?string $guru): void
    {
        $mapelLama = self::teks($p->mapel_id);
        $namaLama = self::teks(DB::table('mata_pelajaran')->where('id', $mapelLama)->value('nama_mapel'));
        $mapelId = $mapelLama;
        if (mb_strtolower($namaLama) !== mb_strtolower($nama)) {
            $lain = $this->mapelBernama($nama);
            if ($lain !== null) {
                $mapelId = self::teks($lain->id);
            } elseif (DB::table('pengampu')->where('mapel_id', $mapelLama)->count() > 1) {
                // Nama lama masih dipakai kelas lain: buat mapel baru khusus baris ini.
                $mapelId = $this->buatMapel($nama);
            }
        }
        if ($mapelId === $mapelLama) {
            DB::table('mata_pelajaran')->where('id', $mapelLama)->update(['nama_mapel' => $nama]);
        }
        if ($kelas === null) {
            $this->pastikanTidakDipakai('pengampu', [self::teks($p->id)], self::MASIH_DIPAKAI);
            DB::table('pengampu')->where('id', $p->id)->delete();

            return;
        }
        $rombel = $this->rombelAktif($kelas);
        $bentrok = DB::table('pengampu')->where('mapel_id', $mapelId)->where('kelas_tahun_ajaran_id', $rombel)->where('id', '!=', $p->id)->exists();
        if ($bentrok) {
            $this->gagal(409, self::SUDAH_ADA);
        }
        DB::table('pengampu')->where('id', $p->id)->update(['mapel_id' => $mapelId, 'kelas_tahun_ajaran_id' => $rombel, 'guru_id' => $guru]);
    }

    private function buatPengampu(string $mapelId, string $kelasId, string $guruId): string
    {
        $rombel = $this->rombelAktif($kelasId);
        if (DB::table('pengampu')->where('mapel_id', $mapelId)->where('kelas_tahun_ajaran_id', $rombel)->exists()) {
            $this->gagal(409, self::SUDAH_ADA);
        }
        $id = (string) Str::uuid();
        DB::table('pengampu')->insert(['id' => $id, 'mapel_id' => $mapelId, 'kelas_tahun_ajaran_id' => $rombel, 'guru_id' => $guruId]);

        return $id;
    }

    private function rombelAktif(string $kelasId): string
    {
        $tahunId = $this->tahunAktifId() ?? $this->gagal(400, 'Belum ada tahun ajaran aktif. Aktifkan tahun ajaran dahulu sebelum memilih kelas.');

        return $this->pastikanRombel($kelasId, $tahunId);
    }

    private function buatMapel(string $nama): string
    {
        $id = (string) Str::uuid();
        DB::table('mata_pelajaran')->insert(['id' => $id, 'nama_mapel' => $nama]);

        return $id;
    }

    private function mapelBernama(string $nama): ?stdClass
    {
        return DB::table('mata_pelajaran')->whereRaw('LOWER(TRIM(nama_mapel)) = ?', [mb_strtolower($nama)])->orderBy('id')->first();
    }

    /** @return array{0: 'p'|'m', 1: stdClass} */
    private function baris(string $id): array
    {
        $jenis = substr($id, 0, 2);
        if ($jenis === 'p-') {
            return ['p', $this->cari('pengampu', substr($id, 2), 'Mata pelajaran tidak ditemukan')];
        }
        if ($jenis !== 'm-') {
            $this->gagal(404, 'Mata pelajaran tidak ditemukan');
        }

        return ['m', $this->cari('mata_pelajaran', substr($id, 2), 'Mata pelajaran tidak ditemukan')];
    }

    /** @return array{0: string, 1: ?string, 2: ?string} nama, kelas_id, guru_id (kelas & guru diisi bersamaan atau kosong) */
    private function isian(Request $request): array
    {
        $nama = (string) preg_replace('/\s+/', ' ', $this->wajib($request, 'nama_mapel', 'Nama mata pelajaran wajib diisi', 100, 'Nama mata pelajaran maksimal 100 karakter'));
        $kelas = $this->idOpsional($request, 'kelas_id', 'kelas', 'Kelas tidak ditemukan');
        $guru = $this->idOpsional($request, 'guru_id', 'guru', 'Guru mapel tidak ditemukan');
        if (($kelas === null) !== ($guru === null)) {
            $this->gagal(400, 'Kelas dan guru mapel harus diisi bersamaan');
        }

        return [$nama, $kelas, $guru];
    }
}
