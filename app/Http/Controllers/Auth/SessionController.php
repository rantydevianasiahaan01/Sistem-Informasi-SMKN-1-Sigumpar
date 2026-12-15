<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\GantiPasswordRequest;
use App\Http\Requests\Auth\LoginRequest;
use App\Infrastructure\Auth\ScryptHasher;
use App\Infrastructure\Persistence\AuditLogger;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Inertia\Inertia;
use Inertia\Response;

final class SessionController extends Controller
{
    private const MAKS_GAGAL = 5;

    private const MENIT_KUNCI = 15;

    public function __construct(
        private readonly ScryptHasher $hasher,
        private readonly AuditLogger $audit,
    ) {}

    public function create(): Response
    {
        return Inertia::render('Auth/Login');
    }

    public function store(LoginRequest $request): RedirectResponse
    {
        $username = mb_strtolower(trim((string) $request->string('username')));
        $password = (string) $request->string('password');

        $user = User::query()
            ->with('role')
            ->whereRaw('LOWER(username) = ?', [$username])
            ->first();

        if ($user === null || ! $user->is_aktif) {
            return back()->withErrors([
                'username' => 'Username atau password salah.',
            ]);
        }

        if ($user->terkunci_sampai !== null && $user->terkunci_sampai->isFuture()) {
            return back()->withErrors([
                'username' => 'Akun terkunci sementara karena terlalu banyak percobaan gagal.',
            ]);
        }

        if (! $this->hasher->verify($password, $user->password_hash)) {
            $gagal = (int) $user->gagal_login + 1;
            $user->forceFill([
                'gagal_login' => $gagal,
                'terkunci_sampai' => $gagal >= self::MAKS_GAGAL
                    ? now()->addMinutes(self::MENIT_KUNCI)
                    : null,
            ])->save();

            return back()->withErrors([
                'username' => 'Username atau password salah.',
            ]);
        }

        $updates = [
            'gagal_login' => 0,
            'terkunci_sampai' => null,
        ];

        if ($this->hasher->needsRehash($user->password_hash)) {
            $updates['password_hash'] = Hash::make($password);
            $updates['password_updated_at'] = now();
        }

        $user->forceFill($updates)->save();

        Auth::login($user);
        $request->session()->regenerate();

        $this->audit->catat(
            actor: $user,
            service: 'auth',
            aksi: 'LOGIN',
            entitas: 'users',
            entitasId: $user->id,
            ip: $request->ip(),
        );

        if ($user->harus_ganti_password) {
            return redirect()->route('password.force');
        }

        return redirect()->intended(route('dashboard'));
    }

    public function showForceChangePassword(): Response
    {
        return Inertia::render('Auth/GantiPassword');
    }

    public function updatePassword(GantiPasswordRequest $request): RedirectResponse
    {
        /** @var User $user */
        $user = $request->user();

        if (! $this->hasher->verify((string) $request->string('password_lama'), $user->password_hash)) {
            return back()->withErrors([
                'password_lama' => 'Password lama tidak sesuai.',
            ]);
        }

        $user->forceFill([
            'password_hash' => Hash::make((string) $request->string('password_baru')),
            'harus_ganti_password' => false,
            'password_updated_at' => now(),
        ])->save();

        $this->audit->catat(
            actor: $user,
            service: 'auth',
            aksi: 'CHANGE_PASSWORD',
            entitas: 'users',
            entitasId: $user->id,
            ip: $request->ip(),
        );

        return redirect()->route('dashboard')->with('sukses', 'Password berhasil diperbarui.');
    }

    public function destroy(Request $request): RedirectResponse
    {
        $user = $request->user();

        if ($user instanceof User) {
            $this->audit->catat(
                actor: $user,
                service: 'auth',
                aksi: 'LOGOUT',
                entitas: 'users',
                entitasId: $user->id,
                ip: $request->ip(),
            );
        }

        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect()->route('login');
    }
}
