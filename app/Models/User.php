<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

/**
 * Model Eloquent untuk tabel `users`.
 *
 * Peran utama ada di `users.role_id` (PDM v2). Peran tambahan (K-30: satu akun
 * boleh memegang banyak peran, misalnya guru yang juga wali kelas, atau akun
 * `admin` yang memegang semua peran) disimpan di tabel `user_roles`.
 *
 * Perbedaan tipe kolom yang dictated skema PDM v2:
 *
 * - `id`             → `uuid`
 * - `role_id`        → `integer` (menunjuk `roles.id`)
 * - `guru_id`        → `integer` (menunjuk `guru.id`)
 * - `dibuat_oleh`    → `uuid` (menunjuk `users.id`)
 *
 * @property string $id
 * @property string $username
 * @property string $nama_lengkap
 * @property string|null $email
 * @property string $password_hash
 * @property string $role_id
 * @property string|null $guru_id
 * @property string|null $dibuat_oleh
 * @property bool $is_aktif
 * @property bool $harus_ganti_password
 * @property string|null $foto_profil
 * @property int $gagal_login
 * @property Carbon|null $terkunci_sampai
 * @property Carbon|null $password_updated_at
 * @property-read Role|null $role
 */
class User extends Authenticatable
{
    use HasUuids, Notifiable;

    protected $table = 'users';

    public $incrementing = false;

    protected $keyType = 'string';

    /** @var list<string> */
    protected $fillable = [
        'username',
        'nama_lengkap',
        'email',
        'password_hash',
        'role_id',
        'guru_id',
        'dibuat_oleh',
        'is_aktif',
        'harus_ganti_password',
        'foto_profil',
    ];

    /** @var list<string> */
    protected $hidden = [
        'password_hash',
        'remember_token',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'id' => 'string',
            'role_id' => 'string',
            'guru_id' => 'string',
            'is_aktif' => 'boolean',
            'harus_ganti_password' => 'boolean',
            'gagal_login' => 'integer',
            'terkunci_sampai' => 'datetime',
            'password_updated_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<Role, $this>
     */
    public function role(): BelongsTo
    {
        return $this->belongsTo(Role::class, 'role_id');
    }

    /** Penanda cache: apakah tabel `user_roles` ada di database ini. */
    private static ?bool $adaTabelPeranTambahan = null;

    /**
     * Daftar nama peran pengguna untuk SharedUser & EnsureRole:
     * peran utama (`role_id`) lalu peran tambahan (`user_roles`), tanpa duplikat.
     *
     * @return list<string>
     */
    public function peran(): array
    {
        $daftar = [];

        if ($this->relationLoaded('role') || $this->getAttribute('role_id') !== null) {
            $role = $this->role;
            if ($role !== null) {
                $daftar[] = $role->nama;
            }
        }

        foreach ($this->peranTambahan() as $nama) {
            if (! in_array($nama, $daftar, true)) {
                $daftar[] = $nama;
            }
        }

        return $daftar;
    }

    /**
     * Nama peran dari tabel `user_roles`. Kosong bila akun belum tersimpan
     * di database atau tabelnya belum dibuat (database lama sebelum `npm run db:sync`).
     *
     * @return list<string>
     */
    public function peranTambahan(): array
    {
        // Hanya akun yang sudah tersimpan: objek User di memori (misalnya di tes
        // unit tanpa database) tidak punya peran tambahan.
        $id = $this->getKey();
        if (! $this->exists || ! is_string($id) || $id === '' || ! self::adaTabelPeranTambahan()) {
            return [];
        }

        /** @var list<string> $nama */
        $nama = DB::table('user_roles')
            ->join('roles', 'roles.id', '=', 'user_roles.role_id')
            ->where('user_roles.user_id', $id)
            ->orderBy('roles.nama')
            ->pluck('roles.nama')
            ->map(static fn (mixed $n): string => is_scalar($n) ? (string) $n : '')
            ->values()
            ->all();

        return $nama;
    }

    /**
     * Ganti seluruh peran akun: peran pertama menjadi peran utama (`role_id`),
     * sisanya disimpan di `user_roles`.
     *
     * @param  list<string>  $roleIds
     */
    public function aturPeran(array $roleIds): void
    {
        $roleIds = array_values(array_unique($roleIds));
        if ($roleIds === []) {
            return;
        }

        $utama = $roleIds[0];

        DB::transaction(function () use ($roleIds, $utama): void {
            $this->forceFill(['role_id' => $utama])->save();

            if (! self::adaTabelPeranTambahan()) {
                return;
            }

            DB::table('user_roles')->where('user_id', $this->getKey())->delete();
            foreach (array_slice($roleIds, 1) as $roleId) {
                DB::table('user_roles')->insert([
                    'id' => (string) Str::uuid(),
                    'user_id' => $this->getKey(),
                    'role_id' => $roleId,
                    'created_at' => now(),
                ]);
            }
        });

        $this->unsetRelation('role');
    }

    public static function adaTabelPeranTambahan(): bool
    {
        return self::$adaTabelPeranTambahan ??= Schema::hasTable('user_roles');
    }

    /** Dipakai tes untuk mengulang pemeriksaan tabel. */
    public static function lupakanCacheTabelPeran(): void
    {
        self::$adaTabelPeranTambahan = null;
    }

    public function getAuthPassword(): string
    {
        return $this->password_hash;
    }
}
