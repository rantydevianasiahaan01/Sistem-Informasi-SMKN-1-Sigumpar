<?php

namespace Tests\Unit\Infrastructure\Auth;

use App\Infrastructure\Auth\ScryptHasher;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class ScryptHasherTest extends TestCase
{
    public function test_memverifikasi_hash_scrypt_legacy_dan_menandai_perlu_rehash(): void
    {
        $hasher = new ScryptHasher;
        $legacyHash = 'scrypt$16384$8$1$MasV1+wmdA9b99JVKzN3Xg==$6B4V73X/9yJECrbJkNTwQJhhvarGQc2DAAWpJhHNAyI=';

        $this->assertTrue($hasher->needsRehash($legacyHash));
        $this->assertTrue($hasher->verify('Sigumpar#2026', $legacyHash));
        $this->assertFalse($hasher->verify('Salah#2026', $legacyHash));
    }

    public function test_menolak_format_scrypt_tidak_valid(): void
    {
        $hasher = new ScryptHasher;

        $this->assertFalse($hasher->verify('abc', 'scrypt$tidak$lengkap'));
        $this->assertFalse($hasher->verify('abc', 'scrypt$x$8$1$salt$key'));
    }

    public function test_memverifikasi_hash_bcrypt_dan_tidak_perlu_rehash(): void
    {
        $hasher = new ScryptHasher;
        $bcrypt = Hash::make('Rahasia#123');

        $this->assertFalse($hasher->needsRehash($bcrypt));
        $this->assertTrue($hasher->verify('Rahasia#123', $bcrypt));
        $this->assertFalse($hasher->verify('Salah', $bcrypt));
    }
}
