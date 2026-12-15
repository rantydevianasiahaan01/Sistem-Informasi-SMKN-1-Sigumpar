<?php

namespace App\Http\Controllers\Academic;

use App\Http\Controllers\Controller;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

final class PengumumanController extends Controller
{
    /** Halaman kelola pengumuman TU; datanya dimuat lewat `/academic/api/pengumuman`. */
    public function index(): Response
    {
        return Inertia::render('Academic/Pengumuman/Index');
    }

    public function show(string $id): Response
    {
        $item = DB::table('pengumuman as p')
            ->leftJoin('users as u', 'u.id', '=', 'p.dibuat_oleh')
            ->select([
                'p.id',
                'p.judul',
                'p.isi',
                'p.tanggal_berakhir',
                'p.created_at',
                'u.nama_lengkap as pembuat_nama',
            ])
            ->where('p.id', $id)
            ->first();

        abort_if($item === null, 404);

        return Inertia::render('Academic/Pengumuman/Show', [
            'pengumuman' => (array) $item,
        ]);
    }
}
