<?php

namespace Tests\Support;

use Illuminate\Contracts\Auth\Authenticatable;

/**
 * Objek autentikasi non-Eloquent untuk menguji kode yang tak bergantung pada
 * Eloquent. Menghemat pengulangan method wajib dari kontrak `Authenticatable`.
 *
 * Atribut disimpan sebagai property publik supaya bisa dibaca lewat
 * `property_exists()` + akses langsung, seperti model Eloquent dibaca lewat
 * `getAttributes()`.
 */
class AuthentifiableStub implements Authenticatable
{
    public mixed $id = 1;

    public ?string $username = null;

    public ?string $nama_lengkap = null;

    public ?string $name = null;

    public ?string $email = null;

    public ?string $foto_profil = null;

    public ?int $guru_id = null;

    /**
     * @param  array<string, mixed>  $atribut
     */
    public function __construct(array $atribut = [])
    {
        foreach ($atribut as $nama => $nilai) {
            $this->{$nama} = $nilai;
        }
    }

    public function getAuthIdentifierName(): string
    {
        return 'id';
    }

    public function getAuthIdentifier(): mixed
    {
        return $this->id;
    }

    public function getAuthPassword(): string
    {
        return '';
    }

    public function getAuthPasswordName(): string
    {
        return 'password';
    }

    public function getRememberToken(): ?string
    {
        return null;
    }

    public function setRememberToken($value): void
    {
        // Tak dipakai dalam uji.
    }

    public function getRememberTokenName(): string
    {
        return '';
    }

    public function setRememberTokenName($value): void
    {
        // Tak dipakai dalam uji.
    }
}
