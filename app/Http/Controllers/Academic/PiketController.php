<?php

namespace App\Http\Controllers\Academic;

use App\Http\Controllers\Controller;
use Inertia\Inertia;
use Inertia\Response;

/** Halaman TU; datanya dimuat lewat `/academic/api` (lihat `Academic\Api\PiketUpacaraApiController`). */
final class PiketController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('Academic/Piket/Index');
    }
}
