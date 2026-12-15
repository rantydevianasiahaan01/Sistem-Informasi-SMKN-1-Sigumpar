<?php

namespace App\Http\Controllers\Guru;

use App\Http\Controllers\Controller;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\Query\Builder;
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
 * API JSON Perangkat Pembelajaran guru mapel — aturan sama dengan
 * `/api/learning/perangkat` sistem lama, dipasang di `/guru/perangkat/*`.
 *
 * - Guru mengunggah RPP/Silabus/Modul; status review = review terakhir di `review_perangkat`
 *   (kepala sekolah atau waka), "menunggu" bila belum ada.
 * - Revisi diunggah sebagai baris baru: parent_id = dokumen pertama (akar), versi = versi terbesar + 1.
 * - Berkas disimpan di disk privat dan hanya bisa dibuka pemiliknya lewat `/guru/perangkat/{id}/berkas`.
 */
final class PerangkatApiController extends Controller
{
    public const JENIS = ['RPP', 'Silabus', 'Modul'];

    private const ZONA = 'Asia/Jakarta';

    private const MAKS_BERKAS = 20 * 1024 * 1024;

    private const FORMAT = [
        'application/pdf' => 'pdf',
        'application/msword' => 'doc',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document' => 'docx',
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
    ];

    /** GET /guru/perangkat/data?tahun_ajaran_id= — dokumen milik guru yang login. */
    public function daftar(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        if ($user->guru_id === null) {
            return $this->ok('Perangkat pembelajaran', []);
        }

        $q = $this->query()->where('pp.guru_id', $user->guru_id);

        $taId = $request->query('tahun_ajaran_id');
        if (is_string($taId) && $taId !== '') {
            $ta = Str::isUuid($taId) ? DB::table('tahun_ajaran')->where('id', $taId)->first() : null;
            if ($ta === null) {
                $this->gagal(404, 'Tahun ajaran tidak ditemukan');
            }
            // Waktu unggah disimpan dalam UTC; batas tahun ajaran dihitung per hari WIB.
            if ($ta->tanggal_mulai !== null) {
                $q->where('pp.tanggal_upload', '>=', self::batasHari(self::teks($ta->tanggal_mulai), false));
            }
            if ($ta->tanggal_selesai !== null) {
                $q->where('pp.tanggal_upload', '<=', self::batasHari(self::teks($ta->tanggal_selesai), true));
            }
        }

        $data = $q->orderByDesc('pp.tanggal_upload')->orderByDesc('pp.versi')->get()
            ->map(fn (stdClass $r): array => $this->bentuk($r))
            ->values()->all();

        return $this->ok('Perangkat pembelajaran', $data);
    }

    /** POST /guru/perangkat/data (multipart: nama_dokumen, jenis_dokumen, file, parent_id?). */
    public function unggah(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        if ($user->guru_id === null) {
            $this->gagal(400, 'Akun ini belum terhubung ke data guru.');
        }

        $nama = trim(self::teks($request->input('nama_dokumen')));
        $jenis = self::teks($request->input('jenis_dokumen'));
        if ($nama === '' || $jenis === '') {
            $this->gagal(400, 'Nama dokumen dan jenis dokumen wajib diisi');
        }
        if (mb_strlen($nama) > 200) {
            $this->gagal(400, 'Nama dokumen paling banyak 200 karakter');
        }
        if (! in_array($jenis, self::JENIS, true)) {
            $this->gagal(400, 'Jenis dokumen harus RPP, Silabus, atau Modul');
        }

        $file = $request->file('file');
        if (! $file instanceof UploadedFile) {
            $this->gagal(400, 'File wajib diunggah');
        }
        $mime = $file->isValid() ? $file->getMimeType() : null;
        if (! is_string($mime) || ! isset(self::FORMAT[$mime]) || $file->getSize() > self::MAKS_BERKAS) {
            $this->gagal(400, 'File harus PDF, DOC, DOCX, JPG, atau PNG maksimal 20 MB');
        }

        // Revisi: rantai versi menempel ke dokumen akar milik guru yang sama.
        $akar = null;
        $versi = 1;
        $parentId = $request->input('parent_id');
        if ($parentId !== null && $parentId !== '') {
            $induk = is_string($parentId) && Str::isUuid($parentId)
                ? DB::table('perangkat_pembelajaran')->where('id', $parentId)->where('guru_id', $user->guru_id)->first()
                : null;
            if ($induk === null) {
                $this->gagal(404, 'Dokumen asal tidak ditemukan');
            }
            $akar = self::teks($induk->parent_id ?? $induk->id);
            $maks = DB::table('perangkat_pembelajaran')
                ->where(static fn (Builder $q): Builder => $q->where('id', $akar)->orWhere('parent_id', $akar))
                ->max('versi');
            $versi = (is_numeric($maks) ? (int) $maks : 1) + 1;
        }

        $path = $file->storeAs('perangkat-pembelajaran', Str::uuid().'.'.self::FORMAT[$mime], 'local');
        $id = (string) Str::uuid();
        DB::table('perangkat_pembelajaran')->insert([
            'id' => $id,
            'guru_id' => $user->guru_id,
            'nama_dokumen' => $nama,
            'jenis_dokumen' => $jenis,
            'file_name' => mb_substr($file->getClientOriginalName(), 0, 255),
            'file_path' => is_string($path) ? $path : throw new RuntimeException('Berkas gagal disimpan'),
            'file_mime' => $mime,
            'versi' => $versi,
            'parent_id' => $akar,
            // ISO 8601 dengan offset: benar untuk kolom timestamptz maupun timestamp (offset diabaikan = jam UTC).
            'tanggal_upload' => CarbonImmutable::now()->utc()->toIso8601String(),
        ]);

        $baris = $this->query()->where('pp.id', $id)->first();
        $pesan = $akar === null ? 'Perangkat pembelajaran berhasil diupload' : 'Revisi berhasil diunggah. Menunggu review ulang kepala sekolah.';

        return $this->ok($pesan, $baris === null ? null : $this->bentuk($baris), 201);
    }

    /** GET /guru/perangkat/{id}/berkas?unduh=1 — buka (inline) atau unduh berkas dokumen milik sendiri. */
    public function berkas(Request $request, string $id): StreamedResponse
    {
        $r = $this->milik($request, $id);
        $path = self::teks($r->file_path);
        [$disk, $path] = str_starts_with($path, '/storage/') ? ['public', substr($path, 9)] : ['local', $path];
        if ($path === '' || ! Storage::disk($disk)->exists($path)) {
            $this->gagal(404, 'Berkas dokumen tidak ditemukan');
        }

        $nama = self::teks($r->file_name) !== '' ? self::teks($r->file_name) : 'perangkat';
        $header = ['Content-Type' => self::teks($r->file_mime) !== '' ? self::teks($r->file_mime) : 'application/octet-stream'];

        return $request->boolean('unduh')
            ? Storage::disk($disk)->download($path, $nama, $header)
            : Storage::disk($disk)->response($path, $nama, $header);
    }

    /** DELETE /guru/perangkat/{id} — hapus dokumen milik sendiri beserta berkas dan riwayat reviewnya. */
    public function hapus(Request $request, string $id): JsonResponse
    {
        $r = $this->milik($request, $id);

        DB::transaction(static function () use ($r): void {
            DB::table('review_perangkat')->where('perangkat_id', $r->id)->delete();
            // Revisi yang menunjuk dokumen ini dilepas supaya foreign key tidak menolak penghapusan.
            DB::table('perangkat_pembelajaran')->where('parent_id', $r->id)->update(['parent_id' => null]);
            DB::table('perangkat_pembelajaran')->where('id', $r->id)->delete();
        });

        $path = self::teks($r->file_path);
        if ($path !== '' && ! str_starts_with($path, '/storage/')) {
            Storage::disk('local')->delete($path);
        }

        return $this->ok('Dokumen berhasil dihapus', null);
    }

    // ─── Bantuan ──────────────────────────────────────────────────────

    private function query(): Builder
    {
        // Status review = review terakhir (kepala sekolah atau waka).
        return DB::table('perangkat_pembelajaran as pp')->select([
            'pp.id', 'pp.nama_dokumen', 'pp.jenis_dokumen', 'pp.file_name', 'pp.file_mime', 'pp.versi', 'pp.parent_id',
            'pp.tanggal_upload',
            DB::raw("COALESCE((SELECT rp.status FROM review_perangkat rp WHERE rp.perangkat_id = pp.id ORDER BY rp.created_at DESC LIMIT 1), 'menunggu') as status_review"),
            DB::raw('(SELECT rp.komentar FROM review_perangkat rp WHERE rp.perangkat_id = pp.id ORDER BY rp.created_at DESC LIMIT 1) as catatan_review'),
            DB::raw('(SELECT rp.peran_reviewer FROM review_perangkat rp WHERE rp.perangkat_id = pp.id ORDER BY rp.created_at DESC LIMIT 1) as peran_reviewer'),
        ]);
    }

    /**
     * @return array{id: string, nama_dokumen: string, jenis_dokumen: string, file_name: string, file_mime: string|null, versi: int, parent_id: string|null, tanggal_upload: string, status_review: string, catatan_review: string|null, peran_reviewer: string|null}
     */
    private function bentuk(stdClass $r): array
    {
        return [
            'id' => self::teks($r->id),
            'nama_dokumen' => self::teks($r->nama_dokumen),
            'jenis_dokumen' => self::teks($r->jenis_dokumen),
            'file_name' => self::teks($r->file_name),
            'file_mime' => $r->file_mime === null ? null : self::teks($r->file_mime),
            'versi' => is_numeric($r->versi) ? (int) $r->versi : 1,
            'parent_id' => $r->parent_id === null ? null : self::teks($r->parent_id),
            'tanggal_upload' => CarbonImmutable::parse(self::teks($r->tanggal_upload), 'UTC')->setTimezone(self::ZONA)->format('Y-m-d H:i'),
            'status_review' => self::teks($r->status_review),
            'catatan_review' => $r->catatan_review === null ? null : self::teks($r->catatan_review),
            'peran_reviewer' => $r->peran_reviewer === null ? null : self::teks($r->peran_reviewer),
        ];
    }

    /** Dokumen milik guru yang login (akun tanpa data guru = admin, boleh semua). Lainnya 404. */
    private function milik(Request $request, string $id): stdClass
    {
        /** @var User $user */
        $user = $request->user();
        $r = Str::isUuid($id)
            ? DB::table('perangkat_pembelajaran')
                ->where('id', $id)
                ->when($user->guru_id !== null, static fn (Builder $q): Builder => $q->where('guru_id', $user->guru_id))
                ->first()
            : null;
        if ($r === null) {
            $this->gagal(404, 'Dokumen tidak ditemukan');
        }

        return $r;
    }

    /** Awal/akhir hari WIB sebagai waktu UTC (ISO 8601), cocok untuk kolom timestamp maupun timestamptz. */
    private static function batasHari(string $tanggal, bool $akhir): string
    {
        $hari = CarbonImmutable::parse(substr($tanggal, 0, 10), self::ZONA);

        return ($akhir ? $hari->endOfDay() : $hari->startOfDay())->utc()->toIso8601String();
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
