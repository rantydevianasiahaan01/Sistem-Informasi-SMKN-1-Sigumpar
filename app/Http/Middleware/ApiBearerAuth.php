<?php

namespace App\Http\Middleware;

use App\Infrastructure\Auth\ApiTokenService;
use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

final class ApiBearerAuth
{
    public function __construct(private readonly ApiTokenService $tokens) {}

    /**
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $token = $request->bearerToken();
        if (! is_string($token) || $token === '') {
            return response()->json([
                'success' => false,
                'message' => 'Token tidak valid atau tidak ditemukan',
            ], 401);
        }

        $userId = $this->tokens->verifikasiUserId($token);
        if ($userId === null) {
            return response()->json([
                'success' => false,
                'message' => 'Token tidak valid atau tidak ditemukan',
            ], 401);
        }

        $user = User::query()->with('role')->where('id', $userId)->where('is_aktif', true)->first();
        if ($user === null) {
            return response()->json([
                'success' => false,
                'message' => 'Token tidak valid atau tidak ditemukan',
            ], 401);
        }

        $request->setUserResolver(static fn (): User => $user);

        return $next($request);
    }
}
