<?php

namespace Tests\Unit\Support;

use App\Models\User;
use App\Support\SharedUser;
use Illuminate\Support\Collection;
use PHPUnit\Framework\TestCase;
use Tests\Support\AuthentifiableStub;

/**
 * SharedUser menyusun data pengguna untuk props Inertia.
 *
 * Selama migrasi, User model belum punya kolom PDM v2 (`username`,
 * `nama_lengkap`, relasi `peran`). Kelas ini harus tetap aman dipakai
 * apa pun bentuk modelnya.
 */
class SharedUserTest extends TestCase
{
    public function test_mengembalikan_null_bila_tak_ada_pengguna_login(): void
    {
        $this->assertNull(SharedUser::dari(null));
    }

    public function test_mengembalikan_null_bila_objek_bukan_authenticatable(): void
    {
        $this->assertNull(SharedUser::dari(new \stdClass));
    }

    public function test_menyusun_data_dari_model_lengkap(): void
    {
        // `forceFill` dipakai karena aturan mass-assignment milik User model
        // yang sedang dibangun ulang di Phase M2, bukan bagian dari SharedUser.
        $user = (new User)->forceFill([
            'id' => 7,
            'username' => 'budi.santoso',
            'nama_lengkap' => 'Budi Santoso',
            'email' => 'budi@example.sch.id',
            'foto_profil' => 'foto-budi.jpg',
            'guru_id' => 12,
        ]);

        $hasil = SharedUser::dari($user);

        $this->assertSame('7', $hasil['id']);
        $this->assertSame('budi.santoso', $hasil['username']);
        $this->assertSame('Budi Santoso', $hasil['nama_lengkap']);
        $this->assertSame('budi@example.sch.id', $hasil['email']);
        $this->assertSame('foto-budi.jpg', $hasil['foto_profil']);
        $this->assertSame('12', $hasil['guru_id']);
    }

    public function test_memakai_nama_lengkap_dari_kolom_name_bila_nama_lengkap_kosong(): void
    {
        $user = (new User)->forceFill(['name' => 'Siti Aminah']);

        $hasil = SharedUser::dari($user);

        $this->assertSame('Siti Aminah', $hasil['nama_lengkap']);
    }

    public function test_atribut_yang_belum_ada_pada_model_kembalikan_null(): void
    {
        $hasil = SharedUser::dari(new User);

        $this->assertNull($hasil['username']);
        $this->assertNull($hasil['nama_lengkap']);
        $this->assertNull($hasil['foto_profil']);
        $this->assertNull($hasil['guru_id']);
    }

    public function test_daftar_peran_kosong_bila_model_tak_punya_relasi_peran(): void
    {
        $hasil = SharedUser::dari(new User);

        $this->assertSame([], $hasil['peran']);
    }

    public function test_daftar_peran_kosong_bila_method_peran_bukan_array_atau_collection(): void
    {
        $user = new class extends AuthentifiableStub
        {
            public function peran(): string
            {
                return 'bukan-array';
            }
        };

        $hasil = SharedUser::dari($user);

        $this->assertSame([], $hasil['peran']);
    }

    public function test_daftar_peran_dari_objek_yang_punya_atribut_nama(): void
    {
        $user = new class extends AuthentifiableStub
        {
            public function peran(): array
            {
                $peran = new \stdClass;
                $peran->nama = 'guru-mapel';

                return [$peran];
            }
        };

        $hasil = SharedUser::dari($user);

        $this->assertSame(['guru-mapel'], $hasil['peran']);
    }

    public function test_daftar_peran_dari_collection(): void
    {
        $user = new class extends AuthentifiableStub
        {
            public function peran(): Collection
            {
                return new Collection(['wali-kelas', 'bk']);
            }
        };

        $hasil = SharedUser::dari($user);

        $this->assertSame(['wali-kelas', 'bk'], $hasil['peran']);
    }

    public function test_daftar_peran_dari_array_dengan_nilai_biasa(): void
    {
        $user = new class extends AuthentifiableStub
        {
            public function peran(): array
            {
                return ['tata-usaha'];
            }
        };

        $hasil = SharedUser::dari($user);

        $this->assertSame(['tata-usaha'], $hasil['peran']);
    }

    public function test_membaca_atribut_dari_objek_bukan_eloquent(): void
    {
        $user = new AuthentifiableStub([
            'id' => 9,
            'username' => 'budi.santoso',
            'nama_lengkap' => 'Budi Santoso',
            'email' => 'budi@example.sch.id',
            'foto_profil' => 'foto-budi.jpg',
            'guru_id' => 12,
        ]);

        $hasil = SharedUser::dari($user);

        $this->assertSame(9, $hasil['id']);
        $this->assertSame('budi.santoso', $hasil['username']);
        $this->assertSame('Budi Santoso', $hasil['nama_lengkap']);
        $this->assertSame('budi@example.sch.id', $hasil['email']);
        $this->assertSame('foto-budi.jpg', $hasil['foto_profil']);
        $this->assertSame(12, $hasil['guru_id']);
    }
}
