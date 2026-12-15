<?php

namespace App\Http\Controllers\Academic\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use RuntimeException;
use stdClass;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

/**
 * Pengumuman (port `pengumumanController.js`) dan arsip surat.
 *
 * Arsip surat read-only setelah tersimpan (keputusan tim): tidak ada ubah/hapus;
 * perbaikan diunggah sebagai arsip baru yang menggantikan arsip lama (`menggantikan_id`).
 * Arsip surat dari menu BK (`file_url` = `bk-surat/...`) hanya dibuka dari menu BK.
 */
final class PengumumanArsipApiController extends Controller
{
    use MasterTu;

    private const MAKS_ARSIP = 10 * 1024 * 1024;

    public function daftarPengumuman(): JsonResponse
    {
        $data = DB::table('pengumuman as p')
            ->leftJoin('users as u', 'u.id', '=', 'p.dibuat_oleh')
            ->orderByDesc('p.created_at')
            ->get(['p.id', 'p.judul', 'p.isi', 'p.tanggal_berakhir', 'p.created_at', 'u.nama_lengkap as pembuat_nama'])
            ->map(static fn (stdClass $p): array => [
                ...(array) $p,
                'tanggal_berakhir' => self::teksAtauNull($p->tanggal_berakhir) === null ? null : substr(self::teks($p->tanggal_berakhir), 0, 10),
            ]);

        return $this->ok('Daftar pengumuman', $data);
    }

    public function simpanPengumuman(Request $request): JsonResponse
    {
        $data = $this->isianPengumuman($request);
        /** @var User $user */
        $user = $request->user();
        $id = (string) Str::uuid();
        $waktu = self::sekarang();
        DB::table('pengumuman')->insert(['id' => $id, ...$data, 'dibuat_oleh' => $user->id, 'created_at' => $waktu, 'updated_at' => $waktu]);

        return $this->ok('Pengumuman berhasil dibuat', ['id' => $id, ...$data], 201);
    }

    public function ubahPengumuman(Request $request, string $id): JsonResponse
    {
        $this->cari('pengumuman', $id, 'Pengumuman tidak ditemukan');
        $data = $this->isianPengumuman($request);
        DB::table('pengumuman')->where('id', $id)->update([...$data, 'updated_at' => self::sekarang()]);

        return $this->ok('Pengumuman berhasil diperbarui', ['id' => $id, ...$data]);
    }

    public function hapusPengumuman(string $id): JsonResponse
    {
        $this->cari('pengumuman', $id, 'Pengumuman tidak ditemukan');
        DB::table('pengumuman')->where('id', $id)->delete();

        return $this->ok('Pengumuman berhasil dihapus', null);
    }

    public function daftarArsip(): JsonResponse
    {
        $data = DB::table('arsip_surat as a')
            ->leftJoin('arsip_surat as lama', 'lama.id', '=', 'a.menggantikan_id')
            ->leftJoin('users as u', 'u.id', '=', 'a.diunggah_oleh')
            ->orderByDesc('a.tanggal_surat')->orderByDesc('a.created_at')
            ->get([
                'a.id', 'a.nomor_surat', 'a.judul', 'a.kategori', 'a.tanggal_surat', 'a.file_url', 'a.file_name', 'a.file_mime',
                'a.menggantikan_id', 'lama.nomor_surat as menggantikan_nomor', 'u.nama_lengkap as pengunggah_nama', 'a.created_at',
            ]);
        $diganti = DB::table('arsip_surat')->whereNotNull('menggantikan_id')->pluck('menggantikan_id')->map(static fn (mixed $v): string => self::teks($v))->all();
        $data = $data->map(static function (stdClass $a) use ($diganti): array {
            $baris = (array) $a;
            unset($baris['file_url']);

            return [
                ...$baris,
                'dari_bk' => str_starts_with(self::teks($a->file_url), 'bk-surat/'),
                'sudah_diganti' => in_array(self::teks($a->id), $diganti, true),
            ];
        });

        return $this->ok('Daftar arsip surat', $data);
    }

    public function simpanArsip(Request $request): JsonResponse
    {
        $nomor = $this->wajib($request, 'nomor_surat', 'Nomor surat wajib diisi', 100, 'Nomor surat maksimal 100 karakter');
        if (DB::table('arsip_surat')->where('nomor_surat', $nomor)->exists()) {
            $this->gagal(409, 'Nomor surat sudah dipakai');
        }
        $judul = $this->wajib($request, 'judul', 'Judul surat wajib diisi', 255, 'Judul surat maksimal 255 karakter');
        $kategori = $this->opsional($request, 'kategori', 100, 'Kategori maksimal 100 karakter');
        $tanggal = $this->tanggal(self::teksAtauNull($request->input('tanggal_surat')) ?? $this->gagal(400, 'Tanggal surat wajib diisi'), 'Tanggal surat');
        $lama = $this->idOpsional($request, 'menggantikan_id', 'arsip_surat', 'Arsip yang digantikan tidak ditemukan');
        $berkas = $request->file('file');
        if (! $berkas instanceof UploadedFile) {
            $this->gagal(400, 'Harap unggah file surat terlebih dahulu');
        }
        $jenis = self::jenisArsip($berkas);
        if ($jenis === null || $berkas->getSize() > self::MAKS_ARSIP) {
            $this->gagal(400, 'File surat harus PDF, JPG, atau PNG dan maksimal 10 MB');
        }

        $path = $berkas->storeAs('arsip-surat', Str::uuid().'.'.$jenis[1], 'local') ?: throw new RuntimeException('Berkas gagal disimpan');
        /** @var User $user */
        $user = $request->user();
        $id = (string) Str::uuid();
        try {
            $this->transaksi(static fn () => DB::table('arsip_surat')->insert([
                'id' => $id, 'nomor_surat' => $nomor, 'judul' => $judul, 'kategori' => $kategori, 'tanggal_surat' => $tanggal,
                'file_url' => $path, 'file_name' => $berkas->getClientOriginalName(), 'file_mime' => $jenis[0],
                'menggantikan_id' => $lama, 'diunggah_oleh' => $user->id, 'created_at' => self::sekarang(),
            ]), 'Nomor surat sudah dipakai');
        } catch (Throwable $e) {
            $this->hapusBerkas($path);
            throw $e;
        }

        return $this->ok('Arsip surat berhasil disimpan', ['id' => $id, 'nomor_surat' => $nomor], 201);
    }

    /** Buka (inline) atau unduh (?unduh=1) berkas arsip yang diunggah TU. */
    public function berkasArsip(Request $request, string $id): StreamedResponse
    {
        $a = $this->cari('arsip_surat', $id, 'Arsip surat tidak ditemukan');
        $path = self::teks($a->file_url);
        if (str_starts_with($path, 'bk-surat/')) {
            $this->gagal(400, 'Surat ini dibuat dari menu BK; buka dan cetak dari menu BK');
        }

        return $this->kirimBerkas($request, $path, self::teksAtauNull($a->file_name), self::teksAtauNull($a->file_mime));
    }

    /**
     * Jenis berkas dari isinya (magic bytes), bukan dari nama atau MIME kiriman browser.
     *
     * @return array{0: string, 1: string}|null MIME dan ekstensi
     */
    private static function jenisArsip(UploadedFile $berkas): ?array
    {
        $awal = (string) file_get_contents($berkas->getRealPath(), false, null, 0, 8);

        return match (true) {
            str_starts_with($awal, '%PDF-') => ['application/pdf', 'pdf'],
            str_starts_with($awal, "\x89PNG\r\n\x1a\n") => ['image/png', 'png'],
            str_starts_with($awal, "\xFF\xD8\xFF") => ['image/jpeg', 'jpg'],
            default => null,
        };
    }

    /** @return array{judul: string, isi: string, tanggal_berakhir: ?string} */
    private function isianPengumuman(Request $request): array
    {
        $berakhir = self::teksAtauNull($request->input('tanggal_berakhir'));

        return [
            'judul' => $this->wajib($request, 'judul', 'Judul pengumuman wajib diisi', 255, 'Judul pengumuman maksimal 255 karakter'),
            'isi' => self::teksAtauNull($request->input('isi')) ?? $this->gagal(400, 'Isi pengumuman wajib diisi'),
            'tanggal_berakhir' => $berakhir === null ? null : $this->tanggal($berakhir, 'Tanggal berakhir'),
        ];
    }
}
