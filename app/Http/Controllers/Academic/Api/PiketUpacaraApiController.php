<?php

namespace App\Http\Controllers\Academic\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Jadwal piket (per tahun ajaran) dan jadwal upacara (port `piketController.js` dan
 * `upacaraController.js`). Petugas dipilih dari data guru (PDM v2: `guru_id`).
 */
final class PiketUpacaraApiController extends Controller
{
    use MasterTu;

    public function daftarPiket(Request $request): JsonResponse
    {
        $data = DB::table('jadwal_piket as p')
            ->join('guru as g', 'g.id', '=', 'p.guru_id')
            ->where('p.tahun_ajaran_id', $this->tahunDipilih($request))
            ->orderByDesc('p.tanggal')->orderBy('g.nama_lengkap')
            ->get(['p.id', 'p.tanggal', 'p.guru_id', 'g.nama_lengkap as nama_guru', 'p.keterangan']);

        return $this->ok('Daftar jadwal piket', $data);
    }

    public function simpanPiket(Request $request): JsonResponse
    {
        $tahun = $this->tahunAktifId() ?? $this->gagal(400, 'Belum ada tahun ajaran aktif. Aktifkan tahun ajaran dahulu.');
        $data = $this->isianPiket($request);
        /** @var User $user */
        $user = $request->user();
        $id = (string) Str::uuid();
        DB::table('jadwal_piket')->insert(['id' => $id, 'tahun_ajaran_id' => $tahun, ...$data, 'dibuat_oleh' => $user->id]);

        return $this->ok('Jadwal piket berhasil disimpan', ['id' => $id, ...$data], 201);
    }

    public function ubahPiket(Request $request, string $id): JsonResponse
    {
        $this->cari('jadwal_piket', $id, 'Jadwal piket tidak ditemukan');
        $data = $this->isianPiket($request);
        DB::table('jadwal_piket')->where('id', $id)->update($data);

        return $this->ok('Jadwal piket berhasil diperbarui', ['id' => $id, ...$data]);
    }

    public function hapusPiket(string $id): JsonResponse
    {
        $this->cari('jadwal_piket', $id, 'Jadwal piket tidak ditemukan');
        DB::table('jadwal_piket')->where('id', $id)->delete();

        return $this->ok('Jadwal piket berhasil dihapus', null);
    }

    public function daftarUpacara(): JsonResponse
    {
        $data = DB::table('jadwal_upacara as u')
            ->leftJoin('guru as g', 'g.id', '=', 'u.petugas_guru_id')
            ->orderByDesc('u.tanggal')->orderBy('u.tugas')
            ->get(['u.id', 'u.tanggal', 'u.petugas_guru_id as guru_id', 'g.nama_lengkap as nama_guru', 'u.tugas', 'u.keterangan']);

        return $this->ok('Daftar jadwal upacara', $data);
    }

    public function simpanUpacara(Request $request): JsonResponse
    {
        $data = $this->isianUpacara($request);
        /** @var User $user */
        $user = $request->user();
        $id = (string) Str::uuid();
        DB::table('jadwal_upacara')->insert(['id' => $id, ...$data, 'dibuat_oleh' => $user->id]);

        return $this->ok('Jadwal upacara berhasil disimpan', ['id' => $id, ...$data], 201);
    }

    public function ubahUpacara(Request $request, string $id): JsonResponse
    {
        $this->cari('jadwal_upacara', $id, 'Jadwal upacara tidak ditemukan');
        $data = $this->isianUpacara($request);
        DB::table('jadwal_upacara')->where('id', $id)->update($data);

        return $this->ok('Jadwal upacara berhasil diperbarui', ['id' => $id, ...$data]);
    }

    public function hapusUpacara(string $id): JsonResponse
    {
        $this->cari('jadwal_upacara', $id, 'Jadwal upacara tidak ditemukan');
        DB::table('jadwal_upacara')->where('id', $id)->delete();

        return $this->ok('Jadwal upacara berhasil dihapus', null);
    }

    /** @return array{tanggal: string, guru_id: string, keterangan: ?string} */
    private function isianPiket(Request $request): array
    {
        return [
            'tanggal' => $this->tanggalWajib($request, 'Tanggal piket'),
            'guru_id' => $this->petugas($request, 'Pilih petugas piket'),
            'keterangan' => self::teksAtauNull($request->input('keterangan')),
        ];
    }

    /** @return array{tanggal: string, petugas_guru_id: string, tugas: string, keterangan: ?string} */
    private function isianUpacara(Request $request): array
    {
        return [
            'tanggal' => $this->tanggalWajib($request, 'Tanggal upacara'),
            'petugas_guru_id' => $this->petugas($request, 'Pilih petugas upacara'),
            'tugas' => $this->wajib($request, 'tugas', 'Tugas wajib diisi', 150, 'Tugas maksimal 150 karakter'),
            'keterangan' => self::teksAtauNull($request->input('keterangan')),
        ];
    }

    private function tanggalWajib(Request $request, string $nama): string
    {
        $nilai = self::teksAtauNull($request->input('tanggal')) ?? $this->gagal(400, "{$nama} wajib diisi");

        return $this->tanggal($nilai, $nama);
    }

    private function petugas(Request $request, string $pesan): string
    {
        return $this->idOpsional($request, 'guru_id', 'guru', 'Petugas tidak ditemukan') ?? $this->gagal(400, $pesan);
    }
}
