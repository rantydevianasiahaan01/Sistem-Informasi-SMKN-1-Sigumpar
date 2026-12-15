<?php

namespace App\Http\Controllers\Academic;

use App\Http\Controllers\Controller;
use Inertia\Inertia;
use Inertia\Response;

/** Halaman data master TU; datanya dimuat lewat `/academic/api` (lihat `Academic\Api\TahunAjaranApiController`). */
final class TahunAjaranController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('Academic/TahunAjaran/Index');
    }
}
