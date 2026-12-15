<?php

namespace Tests\Unit\Domain\Student;

use App\Domain\Student\Services\KalkulatorNilaiAkhir;
use PHPUnit\Framework\TestCase;

final class KalkulatorNilaiAkhirTest extends TestCase
{
    public function test_mengembalikan_null_jika_semua_komponen_kosong(): void
    {
        $kalkulator = new KalkulatorNilaiAkhir;

        $hasil = $kalkulator->hitung(
            [
                'rata_harian' => null,
                'tugas' => null,
                'kuis' => null,
                'uts' => null,
                'uas' => null,
                'praktik' => null,
                'nilai_perilaku' => null,
            ],
            [
                'bobot_harian' => 10.0,
                'bobot_tugas' => 10.0,
                'bobot_kuis' => 10.0,
                'bobot_uts' => 20.0,
                'bobot_uas' => 25.0,
                'bobot_praktik' => 15.0,
                'bobot_perilaku' => 10.0,
            ],
        );

        $this->assertNull($hasil);
    }

    public function test_menghitung_bobot_dinamis_tanpa_menganggap_null_sebagai_nol(): void
    {
        $kalkulator = new KalkulatorNilaiAkhir;

        $hasil = $kalkulator->hitung(
            [
                'rata_harian' => 80.0,
                'tugas' => 90.0,
                'kuis' => null,
                'uts' => 85.0,
                'uas' => null,
                'praktik' => null,
                'nilai_perilaku' => null,
            ],
            [
                'bobot_harian' => 10.0,
                'bobot_tugas' => 10.0,
                'bobot_kuis' => 10.0,
                'bobot_uts' => 20.0,
                'bobot_uas' => 25.0,
                'bobot_praktik' => 15.0,
                'bobot_perilaku' => 10.0,
            ],
        );

        // (80*10 + 90*10 + 85*20) / (10 + 10 + 20) = 3400 / 40 = 85.0
        $this->assertSame(85.0, $hasil);
    }
}
