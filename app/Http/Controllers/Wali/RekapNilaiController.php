<?php

namespace App\Http\Controllers\Wali;

use App\Http\Controllers\Controller;
use Inertia\Inertia;
use Inertia\Response;

final class RekapNilaiController extends Controller
{
    /** Halaman saja; data dimuat lewat API `/wali/api/rekap-nilai` (WaliApiController). */
    public function index(): Response
    {
        return Inertia::render('Wali/RekapNilai/Index');
    }
}
