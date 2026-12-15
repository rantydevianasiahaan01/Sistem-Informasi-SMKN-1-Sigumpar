<?php

namespace Tests\Support;

use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

/**
 * Basis untuk uji yang menyentuh skema PDM v2.
 *
 * `RefreshDatabase` tak dipakai di sini. Trait itu menghapus seluruh skema
 * lalu menjalankan `database/migrations/` — yang kosong, karena skema PDM v2
 * dibangun dari skrip SQL di `.delcom-models/v2/`.
 *
 * `DatabaseTransactions` menggantikan `RefreshDatabase` untuk isolasi data: setiap uji
 * dibungkus transaksi yang di-rollback saat selesai, sehingga data uji tak
 * bocor ke uji berikutnya. Skema sendiri dibangun lewat `psql` (proses
 * terpisah) sehingga tak ikut ter-rollback.
 */
abstract class TestCasePdmV2 extends BaseTestCase
{
    use DatabaseTransactions;

    protected function setUp(): void
    {
        parent::setUp();

        $this->withoutVite();

        SkemaPdmV2::pastikan(denganDemo: true);
    }
}
