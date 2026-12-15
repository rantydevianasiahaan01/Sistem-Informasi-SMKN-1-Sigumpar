<?php

namespace App\Application\Student\Services;

use App\Domain\Student\Services\KalkulatorNilaiAkhir;

final class PenilaiNilaiAkhirService
{
    public function __construct(private readonly KalkulatorNilaiAkhir $kalkulator) {}

    /**
     * @return array{
     *     bobot_harian: float,
     *     bobot_tugas: float,
     *     bobot_kuis: float,
     *     bobot_uts: float,
     *     bobot_uas: float,
     *     bobot_praktik: float,
     *     bobot_perilaku: float,
     * }
     */
    public function normalisasiBobot(?object $bobotRow): array
    {
        return [
            'bobot_harian' => $bobotRow !== null && isset($bobotRow->bobot_harian) && is_numeric($bobotRow->bobot_harian) ? (float) $bobotRow->bobot_harian : 10.0,
            'bobot_tugas' => $bobotRow !== null && isset($bobotRow->bobot_tugas) && is_numeric($bobotRow->bobot_tugas) ? (float) $bobotRow->bobot_tugas : 10.0,
            'bobot_kuis' => $bobotRow !== null && isset($bobotRow->bobot_kuis) && is_numeric($bobotRow->bobot_kuis) ? (float) $bobotRow->bobot_kuis : 10.0,
            'bobot_uts' => $bobotRow !== null && isset($bobotRow->bobot_uts) && is_numeric($bobotRow->bobot_uts) ? (float) $bobotRow->bobot_uts : 20.0,
            'bobot_uas' => $bobotRow !== null && isset($bobotRow->bobot_uas) && is_numeric($bobotRow->bobot_uas) ? (float) $bobotRow->bobot_uas : 25.0,
            'bobot_praktik' => $bobotRow !== null && isset($bobotRow->bobot_praktik) && is_numeric($bobotRow->bobot_praktik) ? (float) $bobotRow->bobot_praktik : 15.0,
            'bobot_perilaku' => $bobotRow !== null && isset($bobotRow->bobot_perilaku) && is_numeric($bobotRow->bobot_perilaku) ? (float) $bobotRow->bobot_perilaku : 10.0,
        ];
    }

    /**
     * @param  iterable<int, object>  $konversiRows
     * @return array<string, float>
     */
    public function petaKonversi(iterable $konversiRows): array
    {
        $map = [];
        foreach ($konversiRows as $row) {
            if (isset($row->predikat, $row->nilai_angka) && is_string($row->predikat) && is_numeric($row->nilai_angka)) {
                $map[$row->predikat] = (float) $row->nilai_angka;
            }
        }

        return $map;
    }

    /**
     * @param  array<string, float>  $konversiMap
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
    public function hitungDariBaris(?object $nilaiRow, ?object $harianRow, array $konversiMap, array $bobot): ?float
    {
        $rataHarian = $harianRow !== null && isset($harianRow->rata_harian) && is_numeric($harianRow->rata_harian)
            ? round((float) $harianRow->rata_harian, 2)
            : null;
        $tugas = $nilaiRow !== null && isset($nilaiRow->tugas) && is_numeric($nilaiRow->tugas) ? (float) $nilaiRow->tugas : null;
        $kuis = $nilaiRow !== null && isset($nilaiRow->kuis) && is_numeric($nilaiRow->kuis) ? (float) $nilaiRow->kuis : null;
        $uts = $nilaiRow !== null && isset($nilaiRow->uts) && is_numeric($nilaiRow->uts) ? (float) $nilaiRow->uts : null;
        $uas = $nilaiRow !== null && isset($nilaiRow->uas) && is_numeric($nilaiRow->uas) ? (float) $nilaiRow->uas : null;
        $praktik = $nilaiRow !== null && isset($nilaiRow->praktik) && is_numeric($nilaiRow->praktik) ? (float) $nilaiRow->praktik : null;
        $predikat = $nilaiRow !== null && isset($nilaiRow->predikat_perilaku) && is_string($nilaiRow->predikat_perilaku)
            ? $nilaiRow->predikat_perilaku
            : null;

        $nilaiPerilaku = (count($konversiMap) === 5 && $predikat !== null && isset($konversiMap[$predikat]))
            ? $konversiMap[$predikat]
            : null;

        return $this->kalkulator->hitung([
            'rata_harian' => $rataHarian,
            'tugas' => $tugas,
            'kuis' => $kuis,
            'uts' => $uts,
            'uas' => $uas,
            'praktik' => $praktik,
            'nilai_perilaku' => $nilaiPerilaku,
        ], $bobot);
    }
}
