<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Support\SharedUser;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

final class ApiBkController extends Controller
{
    public function siswa(Request $request): JsonResponse
    {
        if ($deny = $this->hanyaBk($request)) {
            return $deny;
        }

        $cari = trim($request->string('cari')->value());
        $rows = DB::table('siswa')
            ->when($cari !== '', static fn ($q) => $q->where('nama_lengkap', 'ilike', "%{$cari}%"))
            ->select(['id', 'nisn', 'nama_lengkap'])
            ->orderBy('nama_lengkap')
            ->limit(50)
            ->get();

        return response()->json(['success' => true, 'message' => 'Daftar siswa', 'data' => $rows]);
    }

    public function daftarPemanggilan(Request $request): JsonResponse
    {
        if ($deny = $this->hanyaBk($request)) {
            return $deny;
        }

        $rows = DB::table('pemanggilan_ortu')->orderByDesc('tanggal_panggilan')->get();

        return response()->json(['success' => true, 'message' => 'Daftar pemanggilan', 'data' => $rows]);
    }

    public function detailPemanggilan(Request $request, string $id): JsonResponse
    {
        if ($deny = $this->hanyaBk($request)) {
            return $deny;
        }

        $row = Str::isUuid($id) ? DB::table('pemanggilan_ortu')->where('id', $id)->first() : null;
        if ($row === null) {
            return response()->json(['success' => false, 'message' => 'Pemanggilan tidak ditemukan'], 404);
        }

        return response()->json(['success' => true, 'message' => 'Detail pemanggilan', 'data' => $row]);
    }

    public function storePemanggilan(Request $request): JsonResponse
    {
        $user = $request->user();
        if (! $user instanceof User || ! $this->punyaPeran($user, 'bk')) {
            $msg = $user instanceof User && $this->punyaPeran($user, 'kepala-sekolah')
                ? 'Kepala Sekolah hanya dapat memutuskan pengajuan pengembalian'
                : 'Data BK hanya dapat diakses oleh Guru BK';

            return response()->json(['success' => false, 'message' => $msg], 403);
        }

        $kategori = $request->string('kategori')->value();
        $sah = ['akademik', 'kedisiplinan', 'kehadiran', 'perilaku', 'lainnya'];
        if (! in_array($kategori, $sah, true)) {
            return response()->json([
                'success' => false,
                'message' => 'kategori harus salah satu dari '.implode(', ', $sah),
            ], 400);
        }

        $siswaId = $request->string('siswa_id')->value();
        $tanggal = $request->string('tanggal_panggilan')->value();
        $alasan = trim($request->string('alasan')->value());
        if (! Str::isUuid($siswaId) || $tanggal === '' || $alasan === '') {
            return response()->json(['success' => false, 'message' => 'siswa_id, tanggal_panggilan, dan alasan wajib diisi'], 400);
        }

        $id = (string) Str::uuid();
        DB::table('pemanggilan_ortu')->insert([
            'id' => $id,
            'siswa_id' => $siswaId,
            'nomor_surat' => $request->string('nomor_surat')->value() ?: 'BK-'.Str::upper(Str::random(5)),
            'tanggal_surat' => now()->toDateString(),
            'tanggal_panggilan' => $tanggal,
            'kategori' => $kategori,
            'alasan' => $alasan,
            'status' => 'dijadwalkan',
            'dibuat_oleh' => $user->id,
        ]);

        return response()->json(['success' => true, 'message' => 'Pemanggilan dicatat', 'data' => ['id' => $id]], 201);
    }

    public function updatePemanggilan(Request $request, string $id): JsonResponse
    {
        if ($deny = $this->hanyaBk($request)) {
            return $deny;
        }

        $row = Str::isUuid($id) ? DB::table('pemanggilan_ortu')->where('id', $id)->first() : null;
        if ($row === null) {
            return response()->json(['success' => false, 'message' => 'Pemanggilan tidak ditemukan'], 404);
        }

        $statusBaru = $request->string('status')->value();
        $statusSekarang = is_string($row->status) ? $row->status : 'dijadwalkan';
        if ($statusSekarang === 'dijadwalkan' && $statusBaru === 'selesai') {
            return response()->json([
                'success' => false,
                'message' => "Status tidak bisa berubah dari {$statusSekarang} ke {$statusBaru}",
            ], 409);
        }

        DB::table('pemanggilan_ortu')->where('id', $id)->update([
            'status' => $statusBaru !== '' ? $statusBaru : $statusSekarang,
        ]);

        return response()->json(['success' => true, 'message' => 'Pemanggilan diperbarui']);
    }

    public function daftarPendampingan(Request $request): JsonResponse
    {
        if ($deny = $this->hanyaBk($request)) {
            return $deny;
        }

        return response()->json(['success' => true, 'data' => DB::table('pendampingan_ortu')->get()]);
    }

    public function storePendampingan(Request $request): JsonResponse
    {
        $user = $request->user();
        if (! $user instanceof User || ! $this->punyaPeran($user, 'bk')) {
            return response()->json(['success' => false, 'message' => 'Data BK hanya dapat diakses oleh Guru BK'], 403);
        }

        $siswaId = $request->string('siswa_id')->value();
        $tanggal = $request->string('tanggal')->value();
        $topik = trim($request->string('topik')->value());
        if (! Str::isUuid($siswaId) || $tanggal === '' || $topik === '') {
            return response()->json(['success' => false, 'message' => 'siswa_id, tanggal, dan topik wajib diisi'], 400);
        }

        $id = (string) Str::uuid();
        $maxSesi = DB::table('pendampingan_ortu')->where('siswa_id', $siswaId)->max('sesi_ke');
        $sesiKe = (is_numeric($maxSesi) ? (int) $maxSesi : 0) + 1;
        DB::table('pendampingan_ortu')->insert([
            'id' => $id,
            'siswa_id' => $siswaId,
            'jenis' => $request->string('jenis')->value() ?: 'pembinaan',
            'tanggal' => $tanggal,
            'sesi_ke' => $sesiKe,
            'topik' => $topik,
            'status' => 'masih_berjalan',
            'dibuat_oleh' => $user->id,
        ]);

        return response()->json(['success' => true, 'data' => ['id' => $id]], 201);
    }

    public function updatePendampingan(Request $request, string $id): JsonResponse
    {
        if ($deny = $this->hanyaBk($request)) {
            return $deny;
        }

        $row = Str::isUuid($id) ? DB::table('pendampingan_ortu')->where('id', $id)->first() : null;
        if ($row === null) {
            return response()->json(['success' => false, 'message' => 'Pendampingan tidak ditemukan'], 404);
        }

        if ($row->status === 'selesai') {
            return response()->json([
                'success' => false,
                'message' => 'Pendampingan yang sudah selesai tidak dapat diubah',
            ], 409);
        }

        DB::table('pendampingan_ortu')->where('id', $id)->update([
            'topik' => $request->string('topik')->value() ?: $row->topik,
        ]);

        return response()->json(['success' => true, 'message' => 'Pendampingan diperbarui']);
    }

    public function daftarPengembalian(Request $request): JsonResponse
    {
        if ($deny = $this->hanyaBk($request)) {
            return $deny;
        }

        return response()->json(['success' => true, 'data' => DB::table('pengembalian_siswa')->get()]);
    }

    public function storePengembalian(Request $request): JsonResponse
    {
        $user = $request->user();
        if (! $user instanceof User || ! $this->punyaPeran($user, 'bk')) {
            $msg = $user instanceof User && $this->punyaPeran($user, 'kepala-sekolah')
                ? 'Hanya guru BK yang dapat mengajukan pengembalian siswa'
                : 'Data BK hanya dapat diakses oleh Guru BK';

            return response()->json(['success' => false, 'message' => $msg], 403);
        }

        $siswaId = $request->string('siswa_id')->value();
        $alasan = trim($request->string('alasan')->value());
        if (! Str::isUuid($siswaId) || $alasan === '') {
            return response()->json(['success' => false, 'message' => 'siswa_id dan alasan wajib diisi'], 400);
        }

        $id = (string) Str::uuid();
        DB::table('pengembalian_siswa')->insert([
            'id' => $id,
            'siswa_id' => $siswaId,
            'tanggal_pengajuan' => now()->toDateString(),
            'jenis' => $request->string('jenis')->value() ?: 'permanen',
            'alasan' => $alasan,
            'status' => 'diajukan',
            'diajukan_oleh' => $user->id,
        ]);

        return response()->json(['success' => true, 'data' => ['id' => $id]], 201);
    }

    public function keputusanPengembalian(Request $request, string $id): JsonResponse
    {
        $user = $request->user();
        if (! $user instanceof User || ! $this->punyaPeran($user, 'kepala-sekolah')) {
            $msg = $user instanceof User && $this->punyaPeran($user, 'bk')
                ? 'Hanya kepala sekolah yang dapat memutuskan pengembalian siswa'
                : 'Data BK hanya dapat diakses oleh Guru BK';

            return response()->json(['success' => false, 'message' => $msg], 403);
        }

        $row = Str::isUuid($id) ? DB::table('pengembalian_siswa')->where('id', $id)->first() : null;
        if ($row === null) {
            return response()->json(['success' => false, 'message' => 'Pengembalian tidak ditemukan'], 404);
        }

        $keputusan = $request->string('keputusan')->value();
        $catatan = trim($request->string('catatan_keputusan')->value());
        if ($keputusan === 'ditolak' && $catatan === '') {
            return response()->json(['success' => false, 'message' => 'catatan_keputusan wajib diisi'], 400);
        }

        if (in_array($row->status, ['disetujui', 'ditolak'], true)) {
            return response()->json(['success' => false, 'message' => 'Pengajuan ini sudah '.$row->status], 409);
        }

        DB::table('pengembalian_siswa')->where('id', $id)->update([
            'status' => $keputusan === 'ditolak' ? 'ditolak' : 'disetujui',
            'catatan_keputusan' => $catatan !== '' ? $catatan : null,
            'diputuskan_oleh' => $user->id,
        ]);

        return response()->json(['success' => true, 'message' => 'Keputusan pengembalian disimpan']);
    }

    public function selesaiPengembalian(Request $request, string $id): JsonResponse
    {
        if ($deny = $this->hanyaBk($request)) {
            return $deny;
        }

        $row = Str::isUuid($id) ? DB::table('pengembalian_siswa')->where('id', $id)->first() : null;
        if ($row === null) {
            return response()->json(['success' => false, 'message' => 'Pengembalian tidak ditemukan'], 404);
        }

        if ($row->status !== 'disetujui') {
            $statusSekarang = is_string($row->status) ? $row->status : '';

            return response()->json([
                'success' => false,
                'message' => "Hanya pengembalian yang disetujui yang bisa diselesaikan (sekarang {$statusSekarang})",
            ], 409);
        }

        DB::table('pengembalian_siswa')->where('id', $id)->update([
            'status' => 'selesai',
        ]);

        return response()->json(['success' => true, 'message' => 'Pengembalian ditandai selesai']);
    }

    public function lampiran(Request $request, string $id): JsonResponse
    {
        if ($deny = $this->hanyaBk($request)) {
            return $deny;
        }

        $row = Str::isUuid($id) ? DB::table('lampiran_bk')->where('id', $id)->first() : null;
        if ($row === null) {
            return response()->json(['success' => false, 'message' => 'Lampiran tidak ditemukan'], 404);
        }

        return response()->json(['success' => true, 'data' => $row]);
    }

    public function daftarSurat(Request $request): JsonResponse
    {
        if ($deny = $this->hanyaBk($request)) {
            return $deny;
        }

        return response()->json(['success' => true, 'data' => DB::table('arsip_surat')->get()]);
    }

    public function pratinjauSurat(Request $request): JsonResponse
    {
        $user = $request->user();
        if (! $user instanceof User || ! $this->punyaPeran($user, 'bk')) {
            return response()->json(['success' => false, 'message' => 'Surat BK hanya dapat dibuat oleh Guru BK'], 403);
        }

        return response()->json(['success' => true, 'message' => 'Pratinjau surat BK']);
    }

    public function storeSurat(Request $request): JsonResponse
    {
        $user = $request->user();
        if (! $user instanceof User || ! $this->punyaPeran($user, 'bk')) {
            return response()->json(['success' => false, 'message' => 'Surat BK hanya dapat dibuat oleh Guru BK'], 403);
        }

        $nomorSurat = $request->string('nomor_surat')->value();
        if (mb_strlen($nomorSurat) > 60) {
            return response()->json(['success' => false, 'message' => 'nomor_surat paling panjang 60 karakter'], 400);
        }

        $pengembalianId = $request->string('pengembalian_id')->value();
        $pengembalian = Str::isUuid($pengembalianId)
            ? DB::table('pengembalian_siswa')->where('id', $pengembalianId)->first()
            : null;
        if ($pengembalian !== null && ! in_array($pengembalian->status, ['disetujui', 'selesai'], true)) {
            return response()->json([
                'success' => false,
                'message' => 'Surat pengembalian baru bisa diterbitkan setelah disetujui kepala sekolah',
            ], 409);
        }

        $id = (string) Str::uuid();
        DB::table('arsip_surat')->insert([
            'id' => $id,
            'nomor_surat' => $nomorSurat ?: 'SURAT-'.Str::upper(Str::random(5)),
            'judul' => $request->string('judul')->value() ?: 'Surat Pengembalian Siswa',
            'kategori' => 'pengembalian_siswa',
            'tanggal_surat' => now()->toDateString(),
            'file_url' => '/storage/arsip-surat/'.$id.'.pdf',
            'file_name' => $id.'.pdf',
            'file_mime' => 'application/pdf',
            'diunggah_oleh' => $user->id,
            'created_at' => now(),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Surat diterbitkan dan diarsipkan',
            'data' => ['id' => $id, 'jenis_surat' => 'pengembalian_siswa'],
        ], 201);
    }

    private function hanyaBk(Request $request): ?JsonResponse
    {
        $user = $request->user();
        if (! $user instanceof User || ! $this->punyaPeran($user, 'bk')) {
            return response()->json(['success' => false, 'message' => 'Data BK hanya dapat diakses oleh Guru BK'], 403);
        }

        return null;
    }

    private function punyaPeran(User $user, string $peran): bool
    {
        $data = SharedUser::dari($user);

        return $data !== null && is_array($data['peran'] ?? null) && in_array($peran, $data['peran'], true);
    }
}
