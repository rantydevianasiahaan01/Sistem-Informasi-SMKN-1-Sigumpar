<?php

namespace App\Http\Controllers\Academic;

use App\Http\Controllers\Controller;
use Inertia\Inertia;
use Inertia\Response;

/** Halaman TU; datanya dimuat lewat `/academic/api` (lihat `Academic\Api\PiketUpacaraApiController`). */
final class UpacaraController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('Academic/Upacara/Index');
    }
}
