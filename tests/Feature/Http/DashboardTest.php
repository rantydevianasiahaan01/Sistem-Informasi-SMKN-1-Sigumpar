<?php

namespace Tests\Feature\Http;

use Inertia\Testing\AssertableInertia;
use Tests\Support\AuthentifiableStub;
use Tests\TestCase;

class DashboardTest extends TestCase
{
    public function test_tamu_diarahkan_ke_halaman_login(): void
    {
        $this->get('/')->assertRedirect('/login');
    }

    public function test_halaman_dashboard_dirender_sebagai_halaman_inertia(): void
    {
        $user = new AuthentifiableStub([
            'id' => 'user-1',
            'username' => 'budi.santoso',
            'nama_lengkap' => 'Budi Santoso',
        ]);

        $response = $this->actingAs($user)->get('/');

        $response->assertOk();
        $response->assertInertia(fn (AssertableInertia $page) => $page
            ->component('Dashboard')
            ->where('nama', 'Sistem Informasi SMKN 1 Sigumpar')
            ->where('namaPengguna', 'Budi Santoso')
        );
    }
}
