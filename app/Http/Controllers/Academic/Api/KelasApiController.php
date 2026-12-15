<?php

namespace App\Http\Controllers\Academic\Api;

use App\Http\Controllers\Controller;
use Illuminate\Database\Query\JoinClause;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Kelas (port `kelasController.js`). Wali kelas disimpan di rombel tahun ajaran aktif
 * (`kelas_tahun_ajaran.wali_kelas_guru_id`), sama seperti dialog lama membuka rombel aktif.
 */
final class KelasApiController extends Controller
{
    use MasterTu;

    private const TINGKAT = ['X', 'XI', 'XII'];

    public function index(Request $request): JsonResponse
    {
        $tahunId = $this->tahunDipilih($request);
        $data = DB::table('kelas')
            ->leftJoin('kelas_tahun_ajaran as kta', static function (JoinClause $j) use ($tahunId): void {
                $j->on('kta.kelas_id', '=', 'kelas.id')->where('kta.tahun_ajaran_id', '=', $tahunId);
            })
            ->leftJoin('guru', 'guru.id', '=', 'kta.wali_kelas_guru_id')
            ->select([
                'kelas.id', 'kelas.nama_kelas', 'kelas.tingkat', 'kelas.jurusan',
                'kta.id as kelas_tahun_ajaran_id', 'kta.wali_kelas_guru_id as wali_kelas_id', 'guru.nama_lengkap as wali_kelas_nama',
            ])
            ->orderByRaw("CASE kelas.tingkat WHEN 'X' THEN 1 WHEN 'XI' THEN 2 WHEN 'XII' THEN 3 ELSE 4 END")
            ->orderBy('kelas.nama_kelas')
            ->get();

        return $this->ok('Daftar kelas', $data);
    }

    /** Guru untuk pilihan di form; dengan `peran` hanya yang akunnya berhak akses itu (wali-kelas / guru-mapel). */
    public function opsiGuru(Request $request): JsonResponse
    {
        $peran = self::teksAtauNull($request->query('peran'));
        if ($peran !== null && ! in_array($peran, ['wali-kelas', 'guru-mapel'], true)) {
            $this->gagal(400, 'Peran harus wali-kelas atau guru-mapel');
        }
        $q = DB::table('guru');
        if ($peran !== null) {
            $q->whereExists(self::akunBerperan($peran));
        }
        $data = $q->select(['guru.id', 'guru.nama_lengkap', 'guru.nip'])
            ->orderBy('guru.nama_lengkap')
            ->get();

        return $this->ok('Daftar guru', $data);
    }

    public function simpan(Request $request): JsonResponse
    {
        $data = $this->isian($request);
        $wali = $this->idOpsional($request, 'wali_kelas_id', 'guru', 'Wali kelas tidak ditemukan');
        $id = (string) Str::uuid();
        DB::transaction(function () use ($id, $data, $wali): void {
            DB::table('kelas')->insert(['id' => $id, ...$data]);
            $this->aturWali($id, $wali);
        });

        return $this->ok('Kelas berhasil ditambahkan', ['id' => $id, ...$data], 201);
    }

    public function ubah(Request $request, string $id): JsonResponse
    {
        $this->cari('kelas', $id, 'Kelas tidak ditemukan');
        $data = $this->isian($request);
        $wali = $this->idOpsional($request, 'wali_kelas_id', 'guru', 'Wali kelas tidak ditemukan');
        DB::transaction(function () use ($id, $data, $wali): void {
            DB::table('kelas')->where('id', $id)->update($data);
            $this->aturWali($id, $wali);
        });

        return $this->ok('Kelas berhasil diperbarui', ['id' => $id, ...$data]);
    }

    /** Rombel kosong ikut dihapus; bila rombel masih dipakai (siswa, mapel, dll) kelas tidak bisa dihapus. */
    public function hapus(string $id): JsonResponse
    {
        $this->cari('kelas', $id, 'Kelas tidak ditemukan');
        $rombel = array_values(DB::table('kelas_tahun_ajaran')->where('kelas_id', $id)->pluck('id')->map(static fn (mixed $r): string => self::teks($r))->all());
        $this->pastikanTidakDipakai('kelas_tahun_ajaran', $rombel, 'Kelas masih dipakai siswa, mata pelajaran, atau data lain sehingga tidak bisa dihapus');
        DB::transaction(static function () use ($id): void {
            DB::table('kelas_tahun_ajaran')->where('kelas_id', $id)->delete();
            DB::table('kelas')->where('id', $id)->delete();
        });

        return $this->ok('Kelas berhasil dihapus', null);
    }

    /** Buka/perbarui rombel tahun aktif dengan wali kelas terpilih (tanpa tahun aktif: tidak ada rombel). */
    private function aturWali(string $kelasId, ?string $waliId): void
    {
        $tahunId = $this->tahunAktifId();
        if ($tahunId !== null) {
            $rombel = $this->pastikanRombel($kelasId, $tahunId);
            DB::table('kelas_tahun_ajaran')->where('id', $rombel)->update(['wali_kelas_guru_id' => $waliId]);
        }
    }

    /**
     * Nama kelas diawali tingkat ("X RPL 1"), seperti `buildNamaKelasDenganTingkat` lama.
     *
     * @return array{nama_kelas: string, tingkat: string}
     */
    private function isian(Request $request): array
    {
        $nama = (string) preg_replace('/\s+/', ' ', self::teks($request->input('nama_kelas')));
        $nama = trim($nama);
        $tingkat = strtoupper(trim(self::teks($request->input('tingkat'))));
        if ($nama === '') {
            $this->gagal(400, 'Nama kelas wajib diisi');
        }
        if ($tingkat === '') {
            $this->gagal(400, 'Tingkat kelas wajib diisi');
        }
        if (! in_array($tingkat, self::TINGKAT, true)) {
            $this->gagal(400, 'Tingkat kelas harus X, XI, atau XII');
        }
        $tanpaAwalan = trim((string) preg_replace('/^(XII|XI|X)\s+/i', '', $nama));
        $nama = trim("{$tingkat} {$tanpaAwalan}");
        if (mb_strlen($nama) > 50) {
            $this->gagal(400, 'Nama kelas maksimal 50 karakter');
        }

        return ['nama_kelas' => $nama, 'tingkat' => $tingkat];
    }
}
