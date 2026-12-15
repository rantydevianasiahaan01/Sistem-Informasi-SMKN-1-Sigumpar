<?php

namespace App\Http\Controllers\Profile;

use App\Http\Controllers\Controller;
use App\Http\Requests\Profile\UploadFotoRequest;
use App\Infrastructure\Persistence\AuditLogger;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

final class ProfileController extends Controller
{
    /** @var array<string, string> */
    private const MIME_KE_EKSTENSI = [
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp',
        'image/gif' => 'gif',
    ];

    public function __construct(
        private readonly AuditLogger $audit,
    ) {}

    public function show(Request $request): Response
    {
        $user = $request->user();
        $guru = null;

        if ($user instanceof User && $user->guru_id !== null) {
            $guruRow = DB::table('guru')
                ->select(['id', 'nip', 'nama_lengkap', 'email', 'no_telepon', 'jabatan'])
                ->where('id', $user->guru_id)
                ->first();

            if ($guruRow !== null) {
                $guru = (array) $guruRow;
            }
        }

        return Inertia::render('Profile/Index', [
            'guru' => $guru,
        ]);
    }

    public function uploadFoto(UploadFotoRequest $request): RedirectResponse
    {
        /** @var User $user */
        $user = $request->user();
        /** @var UploadedFile $file */
        $file = $request->file('foto');

        $mime = $file->getMimeType() ?? 'image/jpeg';
        $ext = self::MIME_KE_EKSTENSI[$mime] ?? 'jpg';
        $namaFile = 'profil/'.Str::uuid().'.'.$ext;

        if ($user->foto_profil !== null) {
            $lama = str_replace('/storage/', '', $user->foto_profil);
            Storage::disk('public')->delete($lama);
        }

        Storage::disk('public')->putFileAs('profil', $file, basename($namaFile));

        $user->forceFill(['foto_profil' => '/storage/'.$namaFile])->save();

        $this->audit->catat(
            actor: $user,
            service: 'auth',
            aksi: 'UPDATE_FOTO',
            entitas: 'users',
            entitasId: $user->id,
            ip: $request->ip(),
        );

        return back()->with('sukses', 'Foto profil berhasil diperbarui.');
    }

    public function deleteFoto(Request $request): RedirectResponse
    {
        /** @var User $user */
        $user = $request->user();

        if ($user->foto_profil !== null) {
            $lama = str_replace('/storage/', '', $user->foto_profil);
            Storage::disk('public')->delete($lama);
        }

        $user->forceFill(['foto_profil' => null])->save();

        $this->audit->catat(
            actor: $user,
            service: 'auth',
            aksi: 'DELETE_FOTO',
            entitas: 'users',
            entitasId: $user->id,
            ip: $request->ip(),
        );

        return back()->with('sukses', 'Foto profil berhasil dihapus.');
    }
}
