<?php

namespace App\Http\Controllers\Academic;

use App\Http\Controllers\Controller;
use Inertia\Inertia;
use Inertia\Response;

/** Halaman data master TU; datanya dimuat lewat `/academic/api` (lihat `Academic\Api\SiswaApiController`). */
final class SiswaController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('Academic/Siswa/Index');
    }
}
