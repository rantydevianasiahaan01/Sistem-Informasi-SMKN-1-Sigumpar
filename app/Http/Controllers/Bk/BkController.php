<?php

namespace App\Http\Controllers\Bk;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

final class BkController extends Controller
{
    public function pemanggilan(): Response
    {
        return Inertia::render('Bk/Pemanggilan/Index');
    }

    public function riwayatPemanggilan(): Response
    {
        return Inertia::render('Bk/Pemanggilan/Riwayat');
    }

    public function storePemanggilan(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'siswa_id' => ['required', 'uuid', 'exists:siswa,id'],
            'orang_tua_id' => ['nullable', 'uuid', 'exists:orang_tua,id'],
            'nomor_surat' => ['nullable', 'string', 'max:60', 'unique:pemanggilan_ortu,nomor_surat'],
            'tanggal_panggilan' => ['required', 'date'],
            'kategori' => ['required', 'string', 'max:30'],
            'alasan' => ['required', 'string'],
        ]);

        /** @var User $actor */
        $actor = $request->user();

        DB::table('pemanggilan_ortu')->insert([
            'id' => (string) Str::uuid(),
            'siswa_id' => $validated['siswa_id'],
            'orang_tua_id' => $validated['orang_tua_id'] ?? null,
            'nomor_surat' => $validated['nomor_surat'] ?? null,
            'tanggal_surat' => now()->toDateString(),
            'tanggal_panggilan' => $validated['tanggal_panggilan'],
            'kategori' => $validated['kategori'],
            'alasan' => $validated['alasan'],
            'status' => 'dijadwalkan',
            'dibuat_oleh' => $actor->id,
        ]);

        return back()->with('sukses', 'Pemanggilan orang tua berhasil dijadwalkan.');
    }

    public function updatePemanggilan(Request $request, string $id): RedirectResponse
    {
        $row = DB::table('pemanggilan_ortu')->where('id', $id)->first();
        if ($row === null || $row->status === 'selesai') {
            return back()->with('error', 'Pemanggilan yang sudah selesai terkunci dan tidak dapat diubah.');
        }

        $validated = $request->validate([
            'status' => ['required', Rule::in(['dijadwalkan', 'selesai', 'dibatalkan'])],
            'hasil_pertemuan' => ['nullable', 'string'],
            'kesepakatan' => ['nullable', 'string'],
        ]);

        DB::table('pemanggilan_ortu')->where('id', $id)->update([
            'status' => $validated['status'],
            'hasil_pertemuan' => $validated['hasil_pertemuan'] ?? null,
            'kesepakatan' => $validated['kesepakatan'] ?? null,
        ]);

        return back()->with('sukses', 'Status pemanggilan berhasil diperbarui.');
    }

    public function pendampingan(): Response
    {
        return Inertia::render('Bk/Pendampingan/Index');
    }

    public function riwayatPendampingan(): Response
    {
        return Inertia::render('Bk/Pendampingan/Riwayat');
    }

    public function storePendampingan(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'siswa_id' => ['required', 'uuid', 'exists:siswa,id'],
            'jenis' => ['required', 'string', 'max:30'],
            'tanggal' => ['required', 'date'],
            'topik' => ['required', 'string', 'max:200'],
            'permasalahan' => ['nullable', 'string'],
            'hasil' => ['nullable', 'string'],
        ]);

        /** @var User $actor */
        $actor = $request->user();
        $maxSesi = DB::table('pendampingan_ortu')->where('siswa_id', $validated['siswa_id'])->max('sesi_ke');
        $sesiKe = (is_numeric($maxSesi) ? (int) $maxSesi : 0) + 1;

        DB::table('pendampingan_ortu')->insert([
            'id' => (string) Str::uuid(),
            'siswa_id' => $validated['siswa_id'],
            'jenis' => $validated['jenis'],
            'tanggal' => $validated['tanggal'],
            'sesi_ke' => $sesiKe,
            'topik' => $request->string('topik')->trim()->value(),
            'permasalahan' => $validated['permasalahan'] ?? null,
            'hasil' => $validated['hasil'] ?? null,
            'status' => 'masih_berjalan',
            'dibuat_oleh' => $actor->id,
        ]);

        return back()->with('sukses', 'Catatan pendampingan berhasil ditambahkan.');
    }

    public function selesaikanPendampingan(string $id): RedirectResponse
    {
        $row = DB::table('pendampingan_ortu')->where('id', $id)->first();
        if ($row === null || $row->status === 'selesai') {
            return back()->with('error', 'Pendampingan sudah berstatus selesai.');
        }

        DB::table('pendampingan_ortu')->where('id', $id)->update(['status' => 'selesai']);

        return back()->with('sukses', 'Pendampingan ditandai selesai.');
    }

    public function pengembalian(): Response
    {
        return Inertia::render('Bk/Pengembalian/Index');
    }

    public function riwayatPengembalian(): Response
    {
        return Inertia::render('Bk/Pengembalian/Riwayat');
    }

    public function storePengembalian(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'siswa_id' => ['required', 'uuid', 'exists:siswa,id'],
            'orang_tua_id' => ['nullable', 'uuid', 'exists:orang_tua,id'],
            'nomor_surat' => ['nullable', 'string', 'max:60', 'unique:pengembalian_siswa,nomor_surat'],
            'tanggal_pengajuan' => ['required', 'date'],
            'jenis' => ['required', 'string', 'max:30'],
            'alasan' => ['required', 'string'],
        ]);

        $aktif = DB::table('pengembalian_siswa')
            ->where('siswa_id', $validated['siswa_id'])
            ->whereIn('status', ['diajukan', 'disetujui'])
            ->exists();
        if ($aktif) {
            return back()->with('error', 'Siswa ini sudah memiliki pengajuan pengembalian aktif.');
        }

        /** @var User $actor */
        $actor = $request->user();

        DB::table('pengembalian_siswa')->insert([
            'id' => (string) Str::uuid(),
            'siswa_id' => $validated['siswa_id'],
            'orang_tua_id' => $validated['orang_tua_id'] ?? null,
            'nomor_surat' => $validated['nomor_surat'] ?? null,
            'tanggal_pengajuan' => $validated['tanggal_pengajuan'],
            'jenis' => $validated['jenis'],
            'alasan' => $validated['alasan'],
            'status' => 'diajukan',
            'diajukan_oleh' => $actor->id,
        ]);

        return back()->with('sukses', 'Pengajuan pengembalian siswa berhasil dikirim ke Kepala Sekolah.');
    }

    public function storeOrangTua(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'siswa_id' => ['required', 'uuid', 'exists:siswa,id'],
            'nama' => ['required', 'string', 'max:150'],
            'hubungan' => ['required', 'string', 'max:30'],
            'no_hp' => ['nullable', 'string', 'max:20'],
        ]);

        DB::table('orang_tua')->insert([
            'id' => (string) Str::uuid(),
            'siswa_id' => $validated['siswa_id'],
            'nama' => $request->string('nama')->trim()->value(),
            'hubungan' => $validated['hubungan'],
            'no_hp' => $validated['no_hp'] ?? null,
        ]);

        return back()->with('sukses', 'Data orang tua/wali berhasil ditambahkan.');
    }

    public function uploadLampiran(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'pemanggilan_id' => ['nullable', 'uuid', 'exists:pemanggilan_ortu,id'],
            'pendampingan_id' => ['nullable', 'uuid', 'exists:pendampingan_ortu,id'],
            'pengembalian_id' => ['nullable', 'uuid', 'exists:pengembalian_siswa,id'],
            'file' => ['required', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:5120'],
        ]);

        $indukTerisi = count(array_filter([
            $validated['pemanggilan_id'] ?? null,
            $validated['pendampingan_id'] ?? null,
            $validated['pengembalian_id'] ?? null,
        ]));

        if ($indukTerisi !== 1) {
            return back()->with('error', 'Lampiran harus terhubung ke tepat satu catatan BK.');
        }

        /** @var UploadedFile $file */
        $file = $request->file('file');
        $ext = $file->guessExtension() ?? 'pdf';
        $path = $file->storeAs('bk-lampiran', Str::uuid().'.'.$ext, 'public');

        /** @var User $actor */
        $actor = $request->user();

        DB::table('lampiran_bk')->insert([
            'id' => (string) Str::uuid(),
            'pemanggilan_id' => $validated['pemanggilan_id'] ?? null,
            'pendampingan_id' => $validated['pendampingan_id'] ?? null,
            'pengembalian_id' => $validated['pengembalian_id'] ?? null,
            'file_path' => '/storage/'.$path,
            'file_mime' => $file->getMimeType(),
            'diunggah_oleh' => $actor->id,
            'diunggah_pada' => now(),
        ]);

        return back()->with('sukses', 'Lampiran BK berhasil diunggah.');
    }
}
