<?php

namespace App\Http\Controllers\Academic\Api;

use App\Http\Controllers\Concerns\ApiJson;
use App\Models\User;
use Carbon\CarbonImmutable;
use Closure;
use Illuminate\Database\Query\Builder;
use Illuminate\Database\QueryException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use stdClass;

/**
 * Bantuan bersama API data master Tata Usaha (tahun ajaran, guru, siswa, kelas, mapel).
 *
 * Halaman memakai tampilan sistem lama, tetapi data disimpan ke struktur PDM v2:
 * wali kelas dan kelas siswa per tahun ajaran (rombel), dan pengajar mapel di tabel `pengampu`.
 */
trait MasterTu
{
    use ApiJson;

    /** Id tahun ajaran aktif, atau null bila belum ada. */
    private function tahunAktifId(): ?string
    {
        return self::teksAtauNull(DB::table('tahun_ajaran')->where('is_active', true)->value('id'));
    }

    /** Tahun ajaran dari query `tahun_ajaran_id`, atau tahun aktif bila kosong (null bila tidak ada). */
    private function tahunDipilih(Request $request): ?string
    {
        $id = self::teksAtauNull($request->query('tahun_ajaran_id'));
        if ($id === null) {
            return $this->tahunAktifId();
        }
        $this->cari('tahun_ajaran', $id, 'Tahun ajaran tidak ditemukan');

        return $id;
    }

    /** Baris dengan id tersebut; 404 bila id bukan UUID atau tidak ada. */
    private function cari(string $tabel, mixed $id, string $pesan): stdClass
    {
        $id = self::teks($id);
        $baris = Str::isUuid($id) ? DB::table($tabel)->where('id', $id)->first() : null;

        return $baris ?? $this->gagal(404, $pesan);
    }

    /** Id opsional dari body yang harus menunjuk baris yang ada (400 bila tidak). */
    private function idOpsional(Request $request, string $kunci, string $tabel, string $pesan): ?string
    {
        $id = self::teksAtauNull($request->input($kunci));
        if ($id !== null && (! Str::isUuid($id) || ! DB::table($tabel)->where('id', $id)->exists())) {
            $this->gagal(400, $pesan);
        }

        return $id;
    }

    /** Rombel (kelas_tahun_ajaran) untuk kelas + tahun ajaran; dibuat bila belum ada. */
    private function pastikanRombel(string $kelasId, string $tahunId): string
    {
        $id = self::teksAtauNull(DB::table('kelas_tahun_ajaran')
            ->where('kelas_id', $kelasId)->where('tahun_ajaran_id', $tahunId)->value('id'));
        if ($id !== null) {
            return $id;
        }
        $id = (string) Str::uuid();
        DB::table('kelas_tahun_ajaran')->insert(['id' => $id, 'kelas_id' => $kelasId, 'tahun_ajaran_id' => $tahunId]);

        return $id;
    }

    /**
     * Tabel yang merujuk data master (dari relasi PDM v2). Database yang dibuat `.delcom-models`
     * tidak memasang foreign key untuk tabel akademik, jadi keterkaitan diperiksa di sini sebelum menghapus.
     */
    private const PEMAKAI = [
        'tahun_ajaran' => [
            'evaluasi_guru.tahun_ajaran_id', 'jadwal_piket.tahun_ajaran_id', 'kelas_pramuka.tahun_ajaran_id', 'kelas_tahun_ajaran.tahun_ajaran_id',
            'nilai_pkl.tahun_ajaran_id', 'penempatan_pkl.tahun_ajaran_id', 'pengaturan_pkl.tahun_ajaran_id', 'pengaturan_ukk.tahun_ajaran_id',
            'perangkat_guru.tahun_ajaran_id', 'program_kerja.tahun_ajaran_id',
        ],
        'kelas_tahun_ajaran' => [
            'catatan_parenting.kelas_tahun_ajaran_id', 'kebersihan_kelas.kelas_tahun_ajaran_id', 'kegiatan_pramuka.kelas_tahun_ajaran_id',
            'laporan_pramuka.kelas_tahun_ajaran_id', 'pengampu.kelas_tahun_ajaran_id', 'refleksi_wali_kelas.kelas_tahun_ajaran_id',
            'silabus_pramuka.kelas_tahun_ajaran_id', 'siswa_kelas_tahun_ajaran.kelas_tahun_ajaran_id', 'soal_ukk.kelas_tahun_ajaran_id',
        ],
        'siswa' => [
            'absensi_pramuka.siswa_id', 'absensi_siswa.siswa_id', 'anggota_regu.siswa_id', 'nilai_harian.siswa_id', 'nilai_pkl.siswa_id',
            'nilai_siswa.siswa_id', 'nilai_ukk.siswa_id', 'orang_tua.siswa_id', 'pemanggilan_ortu.siswa_id', 'pendampingan_ortu.siswa_id',
            'penempatan_pkl.siswa_id', 'pengembalian_siswa.siswa_id', 'presensi_harian.siswa_id', 'progres_ukk.siswa_id', 'sertifikat_ukk.siswa_id',
        ],
        'mata_pelajaran' => ['pengampu.mapel_id', 'perangkat_pembelajaran.mapel_id'],
        'pengampu' => [
            'bobot_nilai.pengampu_id', 'catatan_mengajar.pengampu_id', 'jadwal_mengajar.pengampu_id', 'konversi_perilaku.pengampu_id',
            'nilai_siswa.pengampu_id', 'penilaian_harian.pengampu_id', 'supervisi_guru.pengampu_id',
        ],
        'jadwal_mengajar' => ['absensi_siswa.jadwal_id'],
        'guru' => [
            'absensi_guru.guru_id', 'evaluasi_guru.guru_id', 'jadwal_piket.guru_id', 'jadwal_upacara.petugas_guru_id', 'kelas_tahun_ajaran.wali_kelas_guru_id',
            'pengampu.guru_id', 'perangkat_guru.guru_id', 'perangkat_pembelajaran.guru_id', 'program_kerja.penanggung_jawab_guru_id', 'users.guru_id',
        ],
    ];

    /**
     * 409 dengan pesan bila salah satu id masih dirujuk tabel lain (tabel yang belum ada dilewati).
     *
     * @param  key-of<self::PEMAKAI>  $tabel
     * @param  list<string>  $ids
     */
    private function pastikanTidakDipakai(string $tabel, array $ids, string $pesan): void
    {
        foreach (self::PEMAKAI[$tabel] as $rujukan) {
            $t = Str::before($rujukan, '.');
            if ($ids !== [] && Schema::hasTable($t) && DB::table($t)->whereIn(Str::after($rujukan, '.'), $ids)->exists()) {
                $this->gagal(409, $pesan);
            }
        }
    }

    /**
     * Jalankan dalam transaksi; data kembar (UNIQUE, SQLSTATE 23505) dijawab 409 dengan pesan tersebut.
     *
     * @template T
     *
     * @param  Closure(): T  $kerja
     * @return T
     */
    private function transaksi(Closure $kerja, string $pesanDuplikat): mixed
    {
        try {
            return DB::transaction($kerja);
        } catch (QueryException $e) {
            if ($e->getCode() === '23505') {
                $this->gagal(409, $pesanDuplikat);
            }
            throw $e;
        }
    }

    private static function sekarang(): string
    {
        return CarbonImmutable::now('UTC')->format('Y-m-d H:i:s');
    }

    /** Teks wajib (dipangkas); 400 dengan pesan bila kosong atau terlalu panjang. */
    private function wajib(Request $request, string $kunci, string $pesanKosong, int $maks, string $pesanPanjang): string
    {
        $nilai = self::teksAtauNull($request->input($kunci));
        if ($nilai === null) {
            $this->gagal(400, $pesanKosong);
        }
        if (mb_strlen($nilai) > $maks) {
            $this->gagal(400, $pesanPanjang);
        }

        return $nilai;
    }

    /** Teks opsional (dipangkas, kosong = null); 400 bila terlalu panjang. */
    private function opsional(Request $request, string $kunci, int $maks, string $pesanPanjang): ?string
    {
        $nilai = self::teksAtauNull($request->input($kunci));
        if ($nilai !== null && mb_strlen($nilai) > $maks) {
            $this->gagal(400, $pesanPanjang);
        }

        return $nilai;
    }

    /**
     * Akun yang punya peran tertentu (peran utama atau peran tambahan), untuk subkueri `whereExists`.
     *
     * @return Closure(Builder): void
     */
    private static function akunBerperan(string $peran): Closure
    {
        return static function (Builder $q) use ($peran): void {
            $q->from('users')->join('roles', 'roles.id', '=', 'users.role_id')
                ->whereColumn('users.guru_id', 'guru.id')
                ->where(static function (Builder $w) use ($peran): void {
                    $w->where('roles.nama', $peran);
                    if (User::adaTabelPeranTambahan()) {
                        $w->orWhereExists(static function (Builder $t) use ($peran): void {
                            $t->from('user_roles')->join('roles as r2', 'r2.id', '=', 'user_roles.role_id')
                                ->whereColumn('user_roles.user_id', 'users.id')->where('r2.nama', $peran);
                        });
                    }
                });
        };
    }
}
