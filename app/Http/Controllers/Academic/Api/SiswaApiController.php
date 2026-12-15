<?php

namespace App\Http\Controllers\Academic\Api;

use App\Http\Controllers\Controller;
use Illuminate\Database\Query\JoinClause;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Siswa (port `siswaController.js`). Kelas siswa = penempatan aktif di rombel
 * (`siswa_kelas_tahun_ajaran`) tahun ajaran terpilih; tanpa penempatan tampil "Belum Ada Kelas".
 */
final class SiswaApiController extends Controller
{
    use MasterTu;

    private const NISN_DIPAKAI = 'NISN sudah terdaftar';

    public function index(Request $request): JsonResponse
    {
        $tahunId = $this->tahunDipilih($request);
        $penempatan = DB::table('siswa_kelas_tahun_ajaran as skta')
            ->join('kelas_tahun_ajaran as kta', 'kta.id', '=', 'skta.kelas_tahun_ajaran_id')
            ->join('kelas', 'kelas.id', '=', 'kta.kelas_id')
            ->where('kta.tahun_ajaran_id', $tahunId)
            ->where('skta.status', 'aktif')
            ->select(['skta.siswa_id', 'kelas.id as kelas_id', 'kelas.nama_kelas']);
        $data = DB::table('siswa')
            ->leftJoinSub($penempatan, 'p', static fn (JoinClause $j) => $j->on('p.siswa_id', '=', 'siswa.id'))
            ->select(['siswa.id', 'siswa.nisn', 'siswa.nama_lengkap', 'siswa.jenis_kelamin', 'p.kelas_id', 'p.nama_kelas'])
            ->orderBy('siswa.nama_lengkap')
            ->get();

        return $this->ok('Daftar siswa', $data);
    }

    public function simpan(Request $request): JsonResponse
    {
        $data = $this->isian($request);
        $kelas = $this->idOpsional($request, 'kelas_id', 'kelas', 'Kelas tidak ditemukan');
        $id = (string) Str::uuid();
        $this->transaksi(function () use ($id, $data, $kelas): void {
            $waktu = self::sekarang();
            DB::table('siswa')->insert(['id' => $id, ...$data, 'created_at' => $waktu, 'updated_at' => $waktu]);
            $this->tempatkanDiTahunAktif($id, $kelas);
        }, self::NISN_DIPAKAI);

        return $this->ok('Siswa berhasil ditambahkan', ['id' => $id, ...$data], 201);
    }

    public function ubah(Request $request, string $id): JsonResponse
    {
        $this->cari('siswa', $id, 'Siswa tidak ditemukan');
        $data = $this->isian($request);
        $kelas = $this->idOpsional($request, 'kelas_id', 'kelas', 'Kelas tidak ditemukan');
        $this->transaksi(function () use ($id, $data, $kelas): void {
            DB::table('siswa')->where('id', $id)->update([...$data, 'updated_at' => self::sekarang()]);
            $this->tempatkanDiTahunAktif($id, $kelas);
        }, self::NISN_DIPAKAI);

        return $this->ok('Data siswa berhasil diperbarui', ['id' => $id, ...$data]);
    }

    /** Naik kelas / pindah kelas ke rombel tahun ajaran mana pun (port `assignSiswaKelasTahunAjaran`). */
    public function pindahKelas(Request $request, string $id): JsonResponse
    {
        $this->cari('siswa', $id, 'Siswa tidak ditemukan');
        if (self::teksAtauNull($request->input('tahun_ajaran_id')) === null || self::teksAtauNull($request->input('kelas_id')) === null) {
            $this->gagal(400, 'Pilih tahun ajaran dan kelas tujuan terlebih dahulu');
        }
        $tahun = (string) $this->idOpsional($request, 'tahun_ajaran_id', 'tahun_ajaran', 'Tahun ajaran tidak ditemukan');
        $kelas = (string) $this->idOpsional($request, 'kelas_id', 'kelas', 'Kelas tidak ditemukan');
        DB::transaction(fn () => $this->tempatkan($id, $kelas, $tahun));

        return $this->ok('Siswa berhasil dipindahkan ke kelas baru', ['siswa_id' => $id, 'kelas_id' => $kelas, 'tahun_ajaran_id' => $tahun]);
    }

    /** Penempatan kelas ikut dihapus; data lain (nilai, absensi, BK, dll) membuat siswa tidak bisa dihapus. */
    public function hapus(string $id): JsonResponse
    {
        $this->cari('siswa', $id, 'Siswa tidak ditemukan');
        $this->pastikanTidakDipakai('siswa', [$id], 'Siswa masih memiliki data terkait (nilai, absensi, BK, dll) sehingga tidak bisa dihapus');
        DB::transaction(static function () use ($id): void {
            DB::table('siswa_kelas_tahun_ajaran')->where('siswa_id', $id)->delete();
            DB::table('siswa')->where('id', $id)->delete();
        });

        return $this->ok('Siswa berhasil dihapus', null);
    }

    private function tempatkanDiTahunAktif(string $siswaId, ?string $kelasId): void
    {
        $tahunId = $this->tahunAktifId();
        if ($kelasId !== null && $tahunId !== null) {
            $this->tempatkan($siswaId, $kelasId, $tahunId);
        }
    }

    /** Penempatan aktif lain di tahun yang sama menjadi `pindah`, lalu penempatan tujuan menjadi `aktif`. */
    private function tempatkan(string $siswaId, string $kelasId, string $tahunId): void
    {
        $rombel = $this->pastikanRombel($kelasId, $tahunId);
        DB::table('siswa_kelas_tahun_ajaran')
            ->where('siswa_id', $siswaId)
            ->where('status', 'aktif')
            ->where('kelas_tahun_ajaran_id', '!=', $rombel)
            ->whereIn('kelas_tahun_ajaran_id', DB::table('kelas_tahun_ajaran')->where('tahun_ajaran_id', $tahunId)->select('id'))
            ->update(['status' => 'pindah']);
        $ada = DB::table('siswa_kelas_tahun_ajaran')->where('siswa_id', $siswaId)->where('kelas_tahun_ajaran_id', $rombel);
        if ($ada->exists()) {
            $ada->update(['status' => 'aktif']);
        } else {
            DB::table('siswa_kelas_tahun_ajaran')->insert([
                'id' => (string) Str::uuid(), 'siswa_id' => $siswaId, 'kelas_tahun_ajaran_id' => $rombel, 'status' => 'aktif',
            ]);
        }
    }

    /** @return array{nisn: string, nama_lengkap: string} */
    private function isian(Request $request): array
    {
        return [
            'nisn' => $this->wajib($request, 'nisn', 'NISN wajib diisi', 20, 'NISN maksimal 20 karakter'),
            'nama_lengkap' => $this->wajib($request, 'nama_lengkap', 'Nama lengkap wajib diisi', 150, 'Nama lengkap maksimal 150 karakter'),
        ];
    }
}
