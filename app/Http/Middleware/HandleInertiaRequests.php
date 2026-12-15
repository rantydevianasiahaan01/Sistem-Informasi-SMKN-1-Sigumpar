<?php

namespace App\Http\Middleware;

use App\Support\SharedUser;
use Illuminate\Http\Request;
use Inertia\Middleware;

/**
 * Menyiapkan data yang selalu dikirim ke setiap halaman Inertia.
 *
 * Data per halaman dikirim lewat props masing-masing controller (Inertia::render),
 * sedangkan data bersama (pengguna yang login, flash message) dikirim di sini
 * supaya halaman tak perlu mengambilnya sendiri.
 */
class HandleInertiaRequests extends Middleware
{
    /**
     * Root template yang dipakai semua halaman.
     */
    protected $rootView = 'app';

    /**
     * Data yang tersedia di semua halaman.
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return [
            ...parent::share($request),

            'auth' => [
                'user' => SharedUser::dari($request->user()),
            ],

            'flash' => [
                'sukses' => fn () => $request->session()->get('sukses'),
                'error' => fn () => $request->session()->get('error'),
            ],
        ];
    }
}
