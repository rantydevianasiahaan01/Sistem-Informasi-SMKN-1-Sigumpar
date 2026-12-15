<?php

namespace App\Http\Controllers\Wali;

use App\Models\User;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

final class WaliKelasHelper
{
    /**
     * @return array{id: string, nama_kelas: string, tingkat: string}|null
     */
    public function rombelAktif(User $user): ?array
    {
        $tahunAktifId = DB::table('tahun_ajaran')->where('is_active', true)->value('id');
        if ($tahunAktifId === null) {
            return null;
        }

        $row = DB::table('kelas_tahun_ajaran as kta')
            ->join('kelas as k', 'k.id', '=', 'kta.kelas_id')
            ->where('kta.tahun_ajaran_id', $tahunAktifId)
            ->when(
                $user->guru_id !== null,
                static fn (Builder $q): Builder => $q->where('kta.wali_kelas_guru_id', $user->guru_id)
            )
            ->select(['kta.id', 'k.nama_kelas', 'k.tingkat'])
            ->orderBy('k.nama_kelas')
            ->first();

        if ($row === null) {
            return null;
        }

        return [
            'id' => is_string($row->id) ? $row->id : '',
            'nama_kelas' => is_string($row->nama_kelas) ? $row->nama_kelas : '',
            'tingkat' => is_string($row->tingkat) ? $row->tingkat : '',
        ];
    }
}
