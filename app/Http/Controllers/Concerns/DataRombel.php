<?php

namespace App\Http\Controllers\Concerns;

use Closure;
use Illuminate\Database\Query\Builder;
use Illuminate\Database\Query\JoinClause;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use stdClass;

/**
 * Bantuan bersama modul yang bekerja per rombel (kelas pada satu tahun ajaran):
 * daftar kelas, siswa aktif, dan kelas tempat seorang siswa terdaftar.
 *
 * `kelas_id` di API selalu berarti `kelas_tahun_ajaran.id` (rombel), sehingga
 * tahun ajaran sebuah data ikut terbawa dari rombelnya.
 *
 * Dipakai bersama trait {@see ApiJson}.
 */
trait DataRombel
{
    /** GET .../kelas?tahun_ajaran_id= — rombel pada tahun ajaran terpilih (default aktif). */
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

    /** GET .../siswa?kelas_id= — siswa aktif rombel. */
    public function siswa(Request $request): JsonResponse
    {
        return $this->ok('Siswa kelas', $this->siswaAktif(self::teks($this->rombel($request->query('kelas_id'))->id)));
    }

    /** Rombel yang sah: {id, tahun_ajaran_id, nama_kelas}; 400 bila kosong, 404 bila tidak ada. */
    private function rombel(mixed $id): stdClass
    {
        if (! is_string($id) || $id === '') {
            $this->gagal(400, 'Kelas wajib dipilih');
        }
        $r = Str::isUuid($id)
            ? DB::table('kelas_tahun_ajaran as kta')
                ->join('kelas as k', 'k.id', '=', 'kta.kelas_id')
                ->where('kta.id', $id)
                ->first(['kta.id', 'kta.tahun_ajaran_id', 'k.nama_kelas'])
            : null;
        if ($r === null) {
            $this->gagal(404, 'Kelas tidak ditemukan');
        }

        return $r;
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

    /** Id siswa yang aktif di rombel; 400 bila kosong atau tidak terdaftar. */
    private function siswaDiRombel(string $rombel, mixed $siswaId, string $awalan = ''): string
    {
        $id = self::teks($siswaId);
        if ($id === '') {
            $this->gagal(400, $awalan.'Siswa wajib dipilih');
        }
        $ada = Str::isUuid($id) && DB::table('siswa_kelas_tahun_ajaran')
            ->where('kelas_tahun_ajaran_id', $rombel)
            ->where('siswa_id', $id)
            ->where('status', 'aktif')
            ->exists();
        if (! $ada) {
            $this->gagal(400, $awalan.'Siswa tidak terdaftar aktif di kelas ini');
        }

        return $id;
    }

    /**
     * Satu rombel per siswa per tahun ajaran (`siswa_id`, `tahun_ajaran_id`, `kelas_id`, `nama_kelas`),
     * untuk di-join ke data yang hanya menyimpan siswa dan tahun ajaran.
     */
    private function kelasSiswa(): Builder
    {
        return DB::table('siswa_kelas_tahun_ajaran as skta')
            ->join('kelas_tahun_ajaran as kta', 'kta.id', '=', 'skta.kelas_tahun_ajaran_id')
            ->join('kelas as k', 'k.id', '=', 'kta.kelas_id')
            ->selectRaw('DISTINCT ON (skta.siswa_id, kta.tahun_ajaran_id) skta.siswa_id, kta.tahun_ajaran_id, kta.id AS kelas_id, k.nama_kelas')
            ->orderBy('skta.siswa_id')
            ->orderBy('kta.tahun_ajaran_id')
            ->orderByRaw("(skta.status = 'aktif') DESC")
            ->orderBy('k.nama_kelas');
    }

    /** Kondisi join `ks` ({@see kelasSiswa}) ke tabel beralias `$alias` yang punya `siswa_id` dan `tahun_ajaran_id`. */
    private static function padaKelas(string $alias): Closure
    {
        return static fn (JoinClause $j): JoinClause => $j->on('ks.siswa_id', '=', $alias.'.siswa_id')->on('ks.tahun_ajaran_id', '=', $alias.'.tahun_ajaran_id');
    }

    private function baris(string $tabel, string $id, string $pesan): stdClass
    {
        $r = Str::isUuid($id) ? DB::table($tabel)->where('id', $id)->first() : null;
        if ($r === null) {
            $this->gagal(404, $pesan);
        }

        return $r;
    }

    /** Teks wajib dengan batas panjang. */
    private function teksWajib(mixed $nilai, string $pesanKosong, int $maks, string $nama): string
    {
        $t = trim(self::teks($nilai));
        if ($t === '') {
            $this->gagal(400, $pesanKosong);
        }

        return $this->batasi($t, $maks, $nama);
    }

    /** Teks opsional (null bila kosong) dengan batas panjang. */
    private function teksOpsional(mixed $nilai, int $maks, string $nama): ?string
    {
        $t = self::teksAtauNull($nilai);

        return $t === null ? null : $this->batasi($t, $maks, $nama);
    }

    private function batasi(string $t, int $maks, string $nama): string
    {
        if (mb_strlen($t) > $maks) {
            $this->gagal(400, "{$nama} paling banyak {$maks} karakter");
        }

        return $t;
    }

    /** Link opsional: harus http:// atau https://. */
    private function link(mixed $nilai, string $nama): ?string
    {
        $t = $this->teksOpsional($nilai, 1000, $nama);
        if ($t !== null && preg_match('#^https?://\S+$#i', $t) !== 1) {
            $this->gagal(400, "{$nama} harus diawali http:// atau https://");
        }

        return $t;
    }

    /** Nilai 0–100 (boleh desimal). */
    private function nilai100(mixed $nilai, string $pesan): float
    {
        if (! is_numeric($nilai) || (float) $nilai < 0 || (float) $nilai > 100) {
            $this->gagal(400, $pesan);
        }

        return round((float) $nilai, 2);
    }

    private static function angka(mixed $nilai): ?float
    {
        return is_numeric($nilai) ? (float) $nilai : null;
    }
}
