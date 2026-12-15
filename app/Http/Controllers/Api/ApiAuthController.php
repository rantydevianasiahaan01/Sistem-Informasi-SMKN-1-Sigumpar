<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Infrastructure\Auth\ApiTokenService;
use App\Infrastructure\Auth\ScryptHasher;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class ApiAuthController extends Controller
{
    public function __construct(
        private readonly ApiTokenService $tokens,
        private readonly ScryptHasher $scrypt,
    ) {}

    public function login(Request $request): JsonResponse
    {
        $username = trim($request->string('username')->value());
        $password = $request->string('password')->value();

        if ($username === '' || $password === '') {
            return response()->json([
                'success' => false,
                'message' => 'Username atau password salah',
            ], 401);
        }

        $user = User::query()
            ->where('username', $username)
            ->where('is_aktif', true)
            ->first();

        if ($user === null || ! $this->scrypt->verify($password, $user->password_hash)) {
            return response()->json([
                'success' => false,
                'message' => 'Username atau password salah',
            ], 401);
        }

        return response()->json([
            'success' => true,
            'access_token' => $this->tokens->buatToken($user->id),
            'expires_in' => ApiTokenService::TTL_SECONDS,
            'harus_ganti_password' => (bool) $user->harus_ganti_password,
        ]);
    }
}
