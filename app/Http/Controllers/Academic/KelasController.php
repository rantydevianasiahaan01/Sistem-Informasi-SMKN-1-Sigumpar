<?php

namespace App\Http\Controllers\Academic;

use App\Http\Controllers\Controller;
use Inertia\Inertia;
use Inertia\Response;

/** Halaman data master TU; datanya dimuat lewat `/academic/api` (lihat `Academic\Api\KelasApiController`). */
final class KelasController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('Academic/Kelas/Index');
    }
}
