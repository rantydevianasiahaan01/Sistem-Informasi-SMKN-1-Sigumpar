<?php

namespace App\Infrastructure\Auth;

use Illuminate\Support\Facades\Hash;
use Symfony\Component\Process\Process;

/**
 * Bridge verifikasi password legacy (scrypt$N$r$p$salt$hash) ke bcrypt Laravel.
 */
final class ScryptHasher
{
    public function needsRehash(string $storedHash): bool
    {
        return str_starts_with($storedHash, 'scrypt$');
    }

    public function verify(string $plainPassword, string $storedHash): bool
    {
        if (! str_starts_with($storedHash, 'scrypt$')) {
            return Hash::check($plainPassword, $storedHash);
        }

        $parts = explode('$', $storedHash);
        if (count($parts) !== 6) {
            return false;
        }

        [, $n, $r, $p, $saltB64, $keyB64] = $parts;
        if (! is_numeric($n) || ! is_numeric($r) || ! is_numeric($p)) {
            return false;
        }

        return $this->verifyViaNode(
            $plainPassword,
            (int) $n,
            (int) $r,
            (int) $p,
            $saltB64,
            $keyB64,
        );
    }

    private function verifyViaNode(
        string $password,
        int $n,
        int $r,
        int $p,
        string $saltB64,
        string $keyB64,
    ): bool {
        $script = <<<'JS'
const crypto = require('crypto');
const input = JSON.parse(process.argv[1]);
const salt = Buffer.from(input.salt, 'base64');
const expected = Buffer.from(input.key, 'base64');
const derived = crypto.scryptSync(input.password, salt, expected.length, {
  N: input.n,
  r: input.r,
  p: input.p,
  maxmem: 64 * 1024 * 1024,
});
process.stdout.write(
  derived.length === expected.length && crypto.timingSafeEqual(derived, expected) ? '1' : '0'
);
JS;

        $payload = json_encode([
            'password' => $password,
            'n' => $n,
            'r' => $r,
            'p' => $p,
            'salt' => $saltB64,
            'key' => $keyB64,
        ], JSON_THROW_ON_ERROR);

        $process = new Process(['node', '-e', $script, $payload]);
        $process->run();

        return $process->isSuccessful() && $process->getOutput() === '1';
    }
}
