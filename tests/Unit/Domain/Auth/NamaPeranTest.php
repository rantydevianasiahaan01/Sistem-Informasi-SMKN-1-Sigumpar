<?php

namespace Tests\Unit\Domain\Auth;

use App\Domain\Auth\ValueObjects\NamaPeran;
use PHPUnit\Framework\TestCase;

class NamaPeranTest extends TestCase
{
    public function test_memiliki_delapan_peran_dengan_label_resmi(): void
    {
        $kasus = NamaPeran::cases();

        $this->assertCount(8, $kasus);
        $this->assertSame('Kepala Sekolah', NamaPeran::KepalaSekolah->label());
        $this->assertSame('Wakil Kepala Sekolah', NamaPeran::WakaSekolah->label());
        $this->assertSame('Tata Usaha', NamaPeran::TataUsaha->label());
        $this->assertSame('Wali Kelas', NamaPeran::WaliKelas->label());
        $this->assertSame('Guru Mata Pelajaran', NamaPeran::GuruMapel->label());
        $this->assertSame('Pembina Pramuka', NamaPeran::Pramuka->label());
        $this->assertSame('Vokasi', NamaPeran::Vokasi->label());
        $this->assertSame('Bimbingan Konseling', NamaPeran::Bk->label());
    }
}
