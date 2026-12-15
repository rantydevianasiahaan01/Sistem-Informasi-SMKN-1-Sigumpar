<?php

namespace App\Infrastructure\Persistence;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Pencatat audit_log (append-only, ID UUID).
 */
final class AuditLogger
{
    /**
     * @param  array<string, mixed>|null  $dataLama
     * @param  array<string, mixed>|null  $dataBaru
     */
    public function catat(
        ?User $actor,
        string $service,
        string $aksi,
        string $entitas,
        ?string $entitasId = null,
        ?array $dataLama = null,
        ?array $dataBaru = null,
        ?string $ip = null,
    ): void {
        DB::table('audit_log')->insert([
            'id' => (string) Str::uuid(),
            'actor_user_id' => $actor?->id,
            'actor_username' => $actor?->username,
            'service' => $service,
            'aksi' => $aksi,
            'entitas' => $entitas,
            'entitas_id' => $entitasId,
            'data_lama' => $dataLama !== null ? json_encode($dataLama, JSON_THROW_ON_ERROR) : null,
            'data_baru' => $dataBaru !== null ? json_encode($dataBaru, JSON_THROW_ON_ERROR) : null,
            'ip' => $ip,
            'created_at' => now(),
        ]);
    }
}
