<?php

namespace App\Http\Controllers\Concerns;

use DateTimeImmutable;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;
use stdClass;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Bantuan bersama API JSON yang meniru kontrak sistem lama:
 * `{success, message, data}`, pesan galat berbahasa Indonesia, dan berkas di disk privat.
 */
trait ApiJson
{
    private function ok(string $pesan, mixed $data, int $status = 200): JsonResponse
    {
        return response()->json(['success' => true, 'message' => $pesan, 'data' => $data], $status);
    }

    private function gagal(int $status, string $pesan): never
    {
        throw new HttpResponseException(response()->json(['success' => false, 'message' => $pesan, 'data' => null], $status));
    }

    private static function teks(mixed $nilai): string
    {
        return is_scalar($nilai) ? (string) $nilai : '';
    }

    private static function teksAtauNull(mixed $nilai): ?string
    {
        $t = trim(self::teks($nilai));

        return $t === '' ? null : $t;
    }

    /** Tanggal YYYY-MM-DD yang valid; selain itu 400 "{nama} harus berformat YYYY-MM-DD". */
    private function tanggal(mixed $nilai, string $nama = 'tanggal'): string
    {
        $teks = is_string($nilai) ? $nilai : '';
        $d = DateTimeImmutable::createFromFormat('!Y-m-d', $teks);
        if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $teks) !== 1 || $d === false || $d->format('Y-m-d') !== $teks) {
            $this->gagal(400, "{$nama} harus berformat YYYY-MM-DD");
        }

        return $teks;
    }

    /** Tanggal opsional dari query (kosong = null). */
    private function tanggalOpsional(Request $request, string $nama): ?string
    {
        $nilai = $request->query($nama);

        return $nilai === null || $nilai === '' ? null : $this->tanggal($nilai, $nama);
    }

    /** Tahun ajaran terpilih (id) atau tahun aktif bila kosong. */
    private function tahunAjaran(mixed $id): stdClass
    {
        $q = DB::table('tahun_ajaran')->select(['id', 'label', 'tanggal_mulai', 'tanggal_selesai']);
        if (is_string($id) && $id !== '') {
            $ta = Str::isUuid($id) ? $q->where('id', $id)->first() : null;
            if ($ta === null) {
                $this->gagal(404, 'Tahun ajaran tidak ditemukan');
            }

            return $ta;
        }

        $ta = $q->where('is_active', true)->first();
        if ($ta === null) {
            $this->gagal(400, 'Belum ada tahun ajaran aktif');
        }

        return $ta;
    }

    /**
     * Berkas unggahan yang sah (jenis MIME diizinkan, ukuran ≤ maks), atau null bila tidak dikirim.
     *
     * @param  array<string, string>  $format  MIME => ekstensi
     */
    private function berkasOpsional(Request $request, string $kunci, array $format, int $maksByte, string $pesan): ?UploadedFile
    {
        $berkas = $request->file($kunci);
        if (! $berkas instanceof UploadedFile) {
            return null;
        }
        $mime = $berkas->isValid() ? $berkas->getMimeType() : null;
        if (! is_string($mime) || ! isset($format[$mime]) || $berkas->getSize() > $maksByte) {
            $this->gagal(400, $pesan);
        }

        return $berkas;
    }

    /** @param  array<string, string>  $format */
    private function simpanBerkas(UploadedFile $berkas, string $folder, array $format): string
    {
        $path = $berkas->storeAs($folder, Str::uuid().'.'.$format[(string) $berkas->getMimeType()], 'local');

        return is_string($path) ? $path : throw new RuntimeException('Berkas gagal disimpan');
    }

    /** Kirim berkas privat (atau berkas lama `/storage/...` di disk publik). Inline kecuali ?unduh=1. */
    private function kirimBerkas(Request $request, ?string $path, ?string $nama, ?string $mime): StreamedResponse
    {
        $path = (string) $path;
        [$disk, $path] = str_starts_with($path, '/storage/') ? ['public', substr($path, 9)] : ['local', $path];
        if ($path === '' || ! Storage::disk($disk)->exists($path)) {
            $this->gagal(404, 'Berkas tidak ditemukan');
        }
        $nama = $nama !== null && $nama !== '' ? $nama : basename($path);
        $header = ['Content-Type' => $mime !== null && $mime !== '' ? $mime : 'application/octet-stream'];

        return $request->boolean('unduh')
            ? Storage::disk($disk)->download($path, $nama, $header)
            : Storage::disk($disk)->response($path, $nama, $header);
    }

    private function hapusBerkas(?string $path): void
    {
        if ($path !== null && $path !== '' && ! str_starts_with($path, '/storage/')) {
            Storage::disk('local')->delete($path);
        }
    }
}
