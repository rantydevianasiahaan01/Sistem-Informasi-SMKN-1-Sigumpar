<?php

namespace App\Infrastructure\Auth;

final class ApiTokenService
{
    public const TTL_SECONDS = 900;

    public function buatToken(string $userId): string
    {
        $header = $this->base64UrlEncode((string) json_encode(['alg' => 'HS256', 'typ' => 'JWT']));
        $now = time();
        $payload = $this->base64UrlEncode((string) json_encode([
            'sub' => $userId,
            'iat' => $now,
            'exp' => $now + self::TTL_SECONDS,
        ]));
        $signature = $this->base64UrlEncode(hash_hmac('sha256', $header.'.'.$payload, $this->kunci(), true));

        return $header.'.'.$payload.'.'.$signature;
    }

    public function verifikasiUserId(string $token): ?string
    {
        $parts = explode('.', $token);
        if (count($parts) !== 3) {
            return null;
        }

        [$header, $payload, $signature] = $parts;
        $expected = $this->base64UrlEncode(hash_hmac('sha256', $header.'.'.$payload, $this->kunci(), true));
        if (! hash_equals($expected, $signature)) {
            return null;
        }

        $decoded = json_decode($this->base64UrlDecode($payload), true);
        if (! is_array($decoded)) {
            return null;
        }

        $exp = $decoded['exp'] ?? null;
        $sub = $decoded['sub'] ?? null;
        if (! is_int($exp) || $exp < time() || ! is_string($sub) || $sub === '') {
            return null;
        }

        return $sub;
    }

    private function kunci(): string
    {
        $raw = config('app.key');

        return is_string($raw) && $raw !== '' ? $raw : 'smkn1-sigumpar-api-key';
    }

    private function base64UrlEncode(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }

    private function base64UrlDecode(string $data): string
    {
        return (string) base64_decode(strtr($data, '-_', '+/'), true);
    }
}
