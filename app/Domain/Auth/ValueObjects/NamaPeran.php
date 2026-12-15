<?php

namespace App\Domain\Auth\ValueObjects;

enum NamaPeran: string
{
    case KepalaSekolah = 'kepala-sekolah';
    case WakaSekolah = 'waka-sekolah';
    case TataUsaha = 'tata-usaha';
    case WaliKelas = 'wali-kelas';
    case GuruMapel = 'guru-mapel';
    case Pramuka = 'pramuka';
    case Vokasi = 'vokasi';
    case Bk = 'bk';

    public function label(): string
    {
        return match ($this) {
            self::KepalaSekolah => 'Kepala Sekolah',
            self::WakaSekolah => 'Wakil Kepala Sekolah',
            self::TataUsaha => 'Tata Usaha',
            self::WaliKelas => 'Wali Kelas',
            self::GuruMapel => 'Guru Mata Pelajaran',
            self::Pramuka => 'Pembina Pramuka',
            self::Vokasi => 'Vokasi',
            self::Bk => 'Bimbingan Konseling',
        };
    }
}
