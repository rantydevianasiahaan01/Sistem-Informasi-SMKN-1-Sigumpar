<?php

namespace App\Support;

use Illuminate\Contracts\Auth\Authenticatable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Collection;

/**
 * Bentuk data pengguna yang dikirim ke setiap halaman Inertia.
 *
 * User model akan berubah total saat Phase M2 (kolom `username`, `nama_lengkap`,
 * dan relasi peran mengikuti PDM v2). Kelas ini sengaja memeriksa keberadaan
 * kolom sebelum membacanya, sehingga halaman Inertia tetap bisa dirender
 * selama model belum lengkap.
 */
final class SharedUser
{
    /**
     * Bangun data pengguna dari objek yang sedang login.
     *
     * @return array<string, mixed>|null
     */
    public static function dari(mixed $user): ?array
    {
        if (! $user instanceof Authenticatable) {
            return null;
        }

        return [
            'id' => self::identifier($user),
            'username' => self::atribut($user, 'username'),
            'nama_lengkap' => self::atribut($user, 'nama_lengkap')
                ?? self::atribut($user, 'name'),
            'email' => self::atribut($user, 'email'),
            'foto_profil' => self::atribut($user, 'foto_profil'),
            'peran' => self::peran($user),
            'guru_id' => self::atribut($user, 'guru_id'),
        ];
    }

    /**
     * Daftar peran pengguna. Kosong bila model belum punya relasi peran.
     *
     * @return list<string>
     */
    private static function peran(Authenticatable $user): array
    {
        if (! method_exists($user, 'peran')) {
            return [];
        }

        /** @var callable(): mixed $callback */
        $callback = [$user, 'peran'];
        $peran = $callback();

        if ($peran instanceof Collection) {
            $peran = $peran->all();
        }

        if (! is_array($peran)) {
            return [];
        }

        return array_values(array_map(
            static function (mixed $item): string {
                if (is_object($item) && property_exists($item, 'nama')) {
                    $nama = $item->nama;

                    return is_scalar($nama) ? (string) $nama : '';
                }

                return is_scalar($item) ? (string) $item : '';
            },
            $peran,
        ));
    }

    /**
     * Ambil atribut model bila ada, tanpa error bila kolomnya belum ada.
     */
    private static function atribut(Authenticatable $user, string $atribut): mixed
    {
        if ($user instanceof Model) {
            // Atribut Eloquent hanya ada setelah diisi atau di-cast.
            return array_key_exists($atribut, $user->getAttributes())
                ? $user->getAttribute($atribut)
                : null;
        }

        return property_exists($user, $atribut) ? $user->{$atribut} : null;
    }

    /**
     * Identifier akun. Model yang belum siap pun tak boleh membuat halaman error.
     */
    private static function identifier(Authenticatable $user): mixed
    {
        return $user->getAuthIdentifier();
    }
}
