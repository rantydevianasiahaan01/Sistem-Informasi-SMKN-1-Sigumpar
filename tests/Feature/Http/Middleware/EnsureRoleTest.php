<?php

namespace Tests\Feature\Http\Middleware;

use Illuminate\Support\Facades\Route;
use Tests\Support\AuthentifiableStub;
use Tests\TestCase;

class EnsureRoleTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        Route::middleware(['web', 'role:tata-usaha,bk'])
            ->get('/_test/khusus-tu-bk', static fn () => response('ok', 200));
    }

    public function test_menolak_pengguna_yang_belum_login(): void
    {
        $this->get('/_test/khusus-tu-bk')->assertForbidden();
    }

    public function test_menolak_pengguna_dengan_peran_yang_tidak_diizinkan(): void
    {
        $user = new class(['id' => 1, 'username' => 'guru']) extends AuthentifiableStub
        {
            /** @return list<string> */
            public function peran(): array
            {
                return ['guru-mapel'];
            }
        };

        $this->actingAs($user)->get('/_test/khusus-tu-bk')->assertForbidden();
    }

    public function test_mengizinkan_pengguna_dengan_peran_yang_sesuai(): void
    {
        $user = new class(['id' => 2, 'username' => 'tu']) extends AuthentifiableStub
        {
            /** @return list<string> */
            public function peran(): array
            {
                return ['tata-usaha'];
            }
        };

        $this->actingAs($user)->get('/_test/khusus-tu-bk')->assertOk()->assertSee('ok');
    }
}
