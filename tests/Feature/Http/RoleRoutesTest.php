<?php

namespace Tests\Feature\Http;

use Inertia\Testing\AssertableInertia;
use Tests\Support\AuthentifiableStub;
use Tests\TestCase;

class RoleRoutesTest extends TestCase
{
    public function test_pengguna_dapat_mengakses_rute_sesuai_peran_dan_ditolak_untuk_peran_lain(): void
    {
        $tu = new class(['id' => 'u-tu', 'username' => 'tu']) extends AuthentifiableStub
        {
            /** @return list<string> */
            public function peran(): array
            {
                return ['tata-usaha'];
            }
        };

        $bk = new class(['id' => 'u-bk', 'username' => 'bk']) extends AuthentifiableStub
        {
            /** @return list<string> */
            public function peran(): array
            {
                return ['bk'];
            }
        };

        $this->actingAs($bk)
            ->get('/bk/pemanggilan')
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page->component('Bk/Pemanggilan/Index'));

        $this->actingAs($tu)
            ->get('/academic/pengumuman')
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page->component('Academic/Pengumuman/Index'));

        $this->actingAs($tu)
            ->get('/profile')
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page->component('Profile/Index'));

        $this->actingAs($tu)->get('/bk/pemanggilan')->assertForbidden();
        $this->actingAs($tu)->get('/kepsek/absensi-guru')->assertForbidden();
        $this->actingAs($tu)->get('/vokasi/lokasi-pkl')->assertForbidden();
        $this->actingAs($tu)->get('/waka/kurikulum')->assertForbidden();
    }
}
