<?php

namespace App\Http\Controllers;

use App\Support\SharedUser;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

final class DashboardController extends Controller
{
    public function index(): Response
    {
        $pengguna = SharedUser::dari(request()->user());
        $hariIni = now()->toDateString();

        $pengumuman = DB::table('pengumuman')
            ->select(['id', 'judul', 'isi', 'created_at'])
            ->where(static function (Builder $query) use ($hariIni): void {
                $query->whereNull('tanggal_berakhir')
                    ->orWhereDate('tanggal_berakhir', '>=', $hariIni);
            })
            ->orderByDesc('created_at')
            ->get()
            ->map(static fn (object $row): array => [
                'id' => $row->id,
                'judul' => $row->judul,
                'isi' => $row->isi,
                'tanggal' => $row->created_at,
            ])
            ->values()
            ->all();

        return Inertia::render('Dashboard', [
            'nama' => config('app.name'),
            'namaPengguna' => $pengguna['nama_lengkap'] ?? null,
            'pengumuman' => $pengumuman,
        ]);
    }
}
