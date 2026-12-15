<?php

namespace App\Http\Controllers\Academic\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/** Tahun ajaran (port `tahunAjaranController.js`): hanya satu yang aktif. */
final class TahunAjaranApiController extends Controller
{
    use MasterTu;

    private const DUPLIKAT = 'Label tahun ajaran sudah dipakai';

    public function index(): JsonResponse
    {
        $data = DB::table('tahun_ajaran')
            ->select(['id', 'label', 'tanggal_mulai', 'tanggal_selesai', 'is_active'])
            ->orderByDesc('label')
            ->get();

        return $this->ok('Daftar tahun ajaran', $data);
    }

    public function simpan(Request $request): JsonResponse
    {
        $data = $this->isian($request);
        $id = (string) Str::uuid();
        $this->transaksi(function () use ($id, $data): void {
            if ($data['is_active']) {
                DB::table('tahun_ajaran')->where('is_active', true)->update(['is_active' => false]);
            }
            DB::table('tahun_ajaran')->insert(['id' => $id, ...$data]);
        }, self::DUPLIKAT);

        return $this->ok('Tahun ajaran berhasil ditambahkan', ['id' => $id, ...$data], 201);
    }

    public function ubah(Request $request, string $id): JsonResponse
    {
        $this->cari('tahun_ajaran', $id, 'Tahun ajaran tidak ditemukan');
        $data = $this->isian($request);
        $this->transaksi(function () use ($id, $data): void {
            if ($data['is_active']) {
                DB::table('tahun_ajaran')->where('is_active', true)->where('id', '!=', $id)->update(['is_active' => false]);
            }
            DB::table('tahun_ajaran')->where('id', $id)->update($data);
        }, self::DUPLIKAT);

        return $this->ok('Tahun ajaran berhasil diperbarui', ['id' => $id, ...$data]);
    }

    public function aktifkan(string $id): JsonResponse
    {
        $this->cari('tahun_ajaran', $id, 'Tahun ajaran tidak ditemukan');
        DB::transaction(static function () use ($id): void {
            DB::table('tahun_ajaran')->where('is_active', true)->update(['is_active' => false]);
            DB::table('tahun_ajaran')->where('id', $id)->update(['is_active' => true]);
        });

        return $this->ok('Tahun ajaran berhasil diaktifkan', ['id' => $id]);
    }

    public function hapus(string $id): JsonResponse
    {
        $this->cari('tahun_ajaran', $id, 'Tahun ajaran tidak ditemukan');
        $this->pastikanTidakDipakai('tahun_ajaran', [$id], 'Tahun ajaran masih dipakai kelas/rombel atau data lain sehingga tidak bisa dihapus');
        DB::table('tahun_ajaran')->where('id', $id)->delete();

        return $this->ok('Tahun ajaran berhasil dihapus', null);
    }

    /** @return array{label: string, tanggal_mulai: ?string, tanggal_selesai: ?string, is_active: bool} */
    private function isian(Request $request): array
    {
        $label = $this->wajib($request, 'label', 'Label tahun ajaran wajib diisi', 20, 'Label tahun ajaran maksimal 20 karakter');
        $mulai = self::teksAtauNull($request->input('tanggal_mulai'));
        $selesai = self::teksAtauNull($request->input('tanggal_selesai'));
        $mulai = $mulai === null ? null : $this->tanggal($mulai, 'Tanggal mulai');
        $selesai = $selesai === null ? null : $this->tanggal($selesai, 'Tanggal selesai');
        if ($mulai !== null && $selesai !== null && $selesai < $mulai) {
            $this->gagal(400, 'Tanggal selesai tidak boleh sebelum tanggal mulai');
        }

        return ['label' => $label, 'tanggal_mulai' => $mulai, 'tanggal_selesai' => $selesai, 'is_active' => $request->boolean('is_active')];
    }
}
