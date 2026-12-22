<?php

namespace Tests\Feature\Http\Middleware;

use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class SecurityHeadersTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        $this->withoutVite();

        Route::middleware('web')->get('/_test/header-keamanan', static fn () => response('ok', 200));
        Route::middleware('web')->get(
            '/_test/header-keamanan-sendiri',
            static fn () => response('ok', 200, ['X-Frame-Options' => 'DENY']),
        );
    }

    public function test_respons_membawa_header_keamanan_dasar(): void
    {
        $this->get('/_test/header-keamanan')
            ->assertOk()
            ->assertHeader('X-Content-Type-Options', 'nosniff')
            ->assertHeader('X-Frame-Options', 'SAMEORIGIN')
            ->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
            ->assertHeader('Content-Security-Policy', "frame-ancestors 'self'");
    }

    public function test_halaman_login_dan_respons_error_juga_membawa_header(): void
    {
        $this->get('/login')->assertHeader('X-Content-Type-Options', 'nosniff');
        $this->getJson('/api/tidak-ada')->assertNotFound()->assertHeader('X-Frame-Options', 'SAMEORIGIN');
    }

    public function test_header_yang_sudah_diisi_respons_tidak_ditimpa(): void
    {
        $this->get('/_test/header-keamanan-sendiri')->assertHeader('X-Frame-Options', 'DENY');
    }
}
