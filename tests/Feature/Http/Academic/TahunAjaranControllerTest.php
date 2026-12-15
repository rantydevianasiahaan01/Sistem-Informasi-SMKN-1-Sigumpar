<?php

namespace Tests\Feature\Http\Academic;

use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia;
use Tests\Support\AuthentifiableStub;
use Tests\TestCase;

class TahunAjaranControllerTest extends TestCase
{
    use DatabaseTransactions;

    private function userPeran(string $peran): AuthentifiableStub
    {
        return new class(['id' => 'u-1', 'username' => 'user'], $peran) extends AuthentifiableStub
        {
            /** @param array<string, mixed> $atribut */
            public function __construct(array $atribut, private readonly string $namaPeran)
            {
                parent::__construct($atribut);
            }

            /** @return list<string> */
            public function peran(): array
            {
                return [$this->namaPeran];
            }
        };
    }

    public function test_hanya_tata_usaha_yang_dapat_mengelola_tahun_ajaran(): void
    {
        $this->actingAs($this->userPeran('guru-mapel'))
            ->get('/academic/tahun-ajaran')
            ->assertForbidden();

        $this->actingAs($this->userPeran('tata-usaha'))
            ->get('/academic/tahun-ajaran')
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page->component('Academic/TahunAjaran/Index'));
    }

    public function test_crud_dan_aktivasi_tahun_ajaran(): void
    {
        $tu = $this->userPeran('tata-usaha');
        $label1 = '2098/2099';
        $label2 = '2099/2100';

        $this->actingAs($tu)->post('/academic/tahun-ajaran', [
            'label' => $label1,
            'tanggal_mulai' => '2098-07-01',
            'tanggal_selesai' => '2099-06-30',
            'is_active' => true,
        ])->assertRedirect();

        $ta1 = DB::table('tahun_ajaran')->where('label', $label1)->first();
        $this->assertNotNull($ta1);
        $this->assertTrue((bool) $ta1->is_active);

        $this->actingAs($tu)->post('/academic/tahun-ajaran', [
            'label' => $label2,
            'is_active' => false,
        ])->assertRedirect();

        $ta2 = DB::table('tahun_ajaran')->where('label', $label2)->first();
        $this->assertNotNull($ta2);

        $this->actingAs($tu)->put("/academic/tahun-ajaran/{$ta2->id}", [
            'label' => $label2,
            'is_active' => true,
        ])->assertRedirect();

        $this->assertTrue((bool) DB::table('tahun_ajaran')->where('id', $ta2->id)->value('is_active'));
        $this->assertFalse((bool) DB::table('tahun_ajaran')->where('id', $ta1->id)->value('is_active'));

        $this->actingAs($tu)->post("/academic/tahun-ajaran/{$ta1->id}/aktifkan")->assertRedirect();
        $this->assertTrue((bool) DB::table('tahun_ajaran')->where('id', $ta1->id)->value('is_active'));

        // Tidak bisa hapus yang aktif
        $this->actingAs($tu)->delete("/academic/tahun-ajaran/{$ta1->id}")
            ->assertSessionHas('error');

        // Tidak bisa hapus yang tidak ada
        $this->actingAs($tu)->delete('/academic/tahun-ajaran/'.Str::uuid())
            ->assertSessionHas('error');

        // Tidak bisa hapus yang masih dipakai kelas_tahun_ajaran
        $kelasId = (string) Str::uuid();
        DB::table('kelas')->insert(['id' => $kelasId, 'nama_kelas' => 'UJI', 'tingkat' => 'X']);
        DB::table('kelas_tahun_ajaran')->insert([
            'id' => (string) Str::uuid(),
            'kelas_id' => $kelasId,
            'tahun_ajaran_id' => $ta2->id,
        ]);

        $this->actingAs($tu)->delete("/academic/tahun-ajaran/{$ta2->id}")
            ->assertSessionHas('error');

        DB::table('kelas_tahun_ajaran')->where('tahun_ajaran_id', $ta2->id)->delete();

        $this->actingAs($tu)->delete("/academic/tahun-ajaran/{$ta2->id}")
            ->assertSessionHas('sukses');
        $this->assertNull(DB::table('tahun_ajaran')->where('id', $ta2->id)->first());
    }
}
