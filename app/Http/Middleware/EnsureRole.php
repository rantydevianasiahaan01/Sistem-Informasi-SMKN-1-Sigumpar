<?php

namespace App\Http\Middleware;

use App\Support\SharedUser;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Membatasi akses route hanya untuk pengguna dengan salah satu peran yang diizinkan.
 *
 * Pemakaian di route: `->middleware('role:tata-usaha,kepala-sekolah')`.
 */
final class EnsureRole
{
    /**
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $userData = SharedUser::dari($request->user());

        if ($userData === null) {
            abort(403, 'Anda harus login terlebih dahulu.');
        }

        /** @var list<string> $userRoles */
        $userRoles = is_array($userData['peran'] ?? null) ? $userData['peran'] : [];

        if (array_intersect($roles, $userRoles) === []) {
            abort(403, 'Anda tidak memiliki hak akses untuk halaman ini.');
        }

        return $next($request);
    }
}
