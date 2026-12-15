<?php

namespace App\Domain\Student\Services;

final class KalkulatorNilaiAkhir
{
    /**
     * Hitung nilai akhir berbobot dinamis: komponen bernilai null diabaikan
     * dari pembilang maupun penyebut (sesuai VIEW v_nilai_akhir).
     *
     * @param  array{
     *     rata_harian: float|null,
     *     tugas: float|null,
     *     kuis: float|null,
     *     uts: float|null,
     *     uas: float|null,
     *     praktik: float|null,
     *     nilai_perilaku: float|null,
     * }  $komponen
     * @param  array{
     *     bobot_harian: float,
     *     bobot_tugas: float,
     *     bobot_kuis: float,
     *     bobot_uts: float,
     *     bobot_uas: float,
     *     bobot_praktik: float,
     *     bobot_perilaku: float,
     * }  $bobot
     */
    public function hitung(array $komponen, array $bobot): ?float
    {
        $pasangan = [
            [$komponen['rata_harian'], $bobot['bobot_harian']],
            [$komponen['tugas'], $bobot['bobot_tugas']],
            [$komponen['kuis'], $bobot['bobot_kuis']],
            [$komponen['uts'], $bobot['bobot_uts']],
            [$komponen['uas'], $bobot['bobot_uas']],
            [$komponen['praktik'], $bobot['bobot_praktik']],
            [$komponen['nilai_perilaku'], $bobot['bobot_perilaku']],
        ];

        $totalSkor = 0.0;
        $totalBobot = 0.0;

        foreach ($pasangan as [$nilai, $persen]) {
            if ($nilai !== null) {
                $totalSkor += $nilai * $persen;
                $totalBobot += $persen;
            }
        }

        if ($totalBobot <= 0.0) {
            return null;
        }

        return round($totalSkor / $totalBobot, 2);
    }
}
