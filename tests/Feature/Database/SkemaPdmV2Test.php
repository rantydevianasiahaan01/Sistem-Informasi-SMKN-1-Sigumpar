<?php

namespace Tests\Feature\Database;

use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\Support\TestCasePdmV2;

/**
 * Bentuk skema PDM v2 di database uji.
 *
 * Skema dibangun dari skrip SQL resmi di `.delcom-models/v2/`, bukan dari
 * model Sequelize. lewat `db.sync({ alter: true })` kolom bertipe ENUM native
 * ikut terkonversi jadi varchar dan validasi nilai hilang, karena itu pengujian
 * ini memakai PostgreSQL sungguhan — bukan SQLite in-memory.
 *
 * Sumber kebenaran: `.delcom-models/v2/uji/uji_migration.sql` (23 uji).
 */
class SkemaPdmV2Test extends TestCasePdmV2
{
    /** Tabel PDM v2 per service. asset-service ikut dihitung karena PDM v2 menyertakannya. */
    private const TABEL_PER_SERVICE = [
        'auth-service' => 5,
        'academic-service' => 17,
        'learning-service' => 5,
        'student-service' => 15,
        'vocational-service' => 18,
        'asset-service' => 5,
    ];

    private const TOTAL_TABEL = 65;

    /**
     * Tabel infrastruktur Laravel, bukan bagian PDM v2.
     *
     * `RefreshDatabase` memakai `migrations` untuk mencatat transaksi, jadi
     * tabel ini ikut muncul saat menghitung tabel dasar.
     */
    private const TABEL_INFRASTRUKTUR = ['migrations'];

    private const TOTAL_FOREIGN_KEY = 114;

    private const TOTAL_VIEW = 5;

    private const TOTAL_TRIGGER = 4;

    public function test_jumlah_tabel_sesuai_pdm_v2(): void
    {
        $tabel = collect(DB::select(
            "SELECT table_name FROM information_schema.tables
             WHERE table_schema = 'public' AND table_type = 'BASE TABLE'",
        ))
            ->pluck('table_name')
            ->reject(fn (string $t): bool => in_array($t, self::TABEL_INFRASTRUKTUR, true));

        $this->assertCount(self::TOTAL_TABEL, $tabel);
    }

    public function test_jumlah_foreign_key_sesuai_pdm_v2(): void
    {
        $jumlah = DB::selectOne(
            "SELECT count(*) AS total FROM information_schema.table_constraints
             WHERE constraint_type = 'FOREIGN KEY' AND table_schema = 'public'",
        );

        $this->assertSame(self::TOTAL_FOREIGN_KEY, (int) $jumlah->total);
    }

    public function test_jumlah_view_sesuai_pdm_v2(): void
    {
        $jumlah = DB::selectOne(
            "SELECT count(*) AS total FROM pg_views WHERE schemaname = 'public'",
        );

        $this->assertSame(self::TOTAL_VIEW, (int) $jumlah->total);
    }

    public function test_jumlah_trigger_sesuai_pdm_v2(): void
    {
        $jumlah = DB::selectOne('SELECT count(*) AS total FROM pg_trigger WHERE NOT tgisinternal');

        $this->assertSame(self::TOTAL_TRIGGER, (int) $jumlah->total);
    }

    public function test_kolom_enum_memakai_tipe_native_postgresql(): void
    {
        // Inilah yang hilang kalau skema dibangun lewat `db.sync({ alter: true })`:
        // kolom ENUM berubah jadi varchar dan database tak lagi menolak nilai
        // di luar daftar.
        $jumlah = DB::selectOne(
            "SELECT count(*) AS total FROM information_schema.columns
             WHERE table_schema = 'public' AND udt_name LIKE '%_enum'",
        );

        $this->assertGreaterThan(
            0,
            (int) $jumlah->total,
            'Kolom ENUM native PostgreSQL wajib ada — bukan varchar.',
        );
    }

    public function test_view_pdm_v2_dapat_diquery(): void
    {
        foreach (['v_nilai_akhir', 'v_nilai_pkl', 'v_nilai_ukk', 'v_evaluasi_guru', 'v_status_perangkat'] as $view) {
            $this->assertIsArray(DB::select("SELECT * FROM {$view}"));
        }
    }

    public function test_arsip_surat_hanya_baca(): void
    {
        $id = DB::table('arsip_surat')->insertGetId([
            'nomor_surat' => 'ARSIP/UJI/001',
            'judul' => 'Surat Uji',
            'tanggal_surat' => now(),
            'file_url' => 'arsip/uji-001.pdf',
            'created_at' => now(),
        ]);

        $this->assertDitolakOlehTrigger(
            fn () => DB::table('arsip_surat')->where('id', $id)->update(['nomor_surat' => 'DIUBAH']),
            'UPDATE',
        );

        $this->assertDitolakOlehTrigger(
            fn () => DB::table('arsip_surat')->where('id', $id)->delete(),
            'DELETE',
        );
    }

    public function test_audit_log_hanya_bisa_ditambah(): void
    {
        DB::table('audit_log')->insert([
            'actor_username' => 'uji',
            'service' => 'auth-service',
            'aksi' => 'UJI',
            'entitas' => 'uji',
            'created_at' => now(),
        ]);

        // Trigger yang melempar exception membatalkan transaksi PostgreSQL.
        // Karena itu tiap operasi dibungkus savepoint agar transaksi tetap
        // bisa dilanjutkan untuk pemeriksaan berikutnya.
        $this->assertDitolakOlehTrigger(
            fn () => DB::table('audit_log')->where('aksi', 'UJI')->update(['aksi' => 'UBAH']),
            'UPDATE',
        );

        $this->assertDitolakOlehTrigger(
            fn () => DB::table('audit_log')->where('aksi', 'UJI')->delete(),
            'DELETE',
        );
    }

    /**
     * Pastikan sebuah operasi ditolak trigger read-only.
     *
     * @param  callable(): void  $operasi
     */
    private function assertDitolakOlehTrigger(callable $operasi, string $operasiNama): void
    {
        try {
            DB::transaction(function () use ($operasi): void {
                $operasi();
            });
        } catch (QueryException $e) {
            $this->assertStringContainsString('read-only', $e->getMessage());

            return;
        }

        $this->fail("Trigger read-only tak menolak {$operasiNama}.");
    }

    public function test_total_bobot_nilai_harus_seratus(): void
    {
        $this->expectException(QueryException::class);

        DB::table('bobot_nilai')->insert([
            'pengampu_id' => 1,
            'semester' => 'ganjil',
            'bobot_harian' => 30,
            'bobot_tugas' => 30,
            'bobot_kuis' => 30,
            'bobot_uts' => 30,
            'bobot_uas' => 30,
            'bobot_praktik' => 30,
            'bobot_perilaku' => 30,
            'created_at' => now(),
        ]);
    }

    public function test_nilai_di_luar_rentang_ditolak(): void
    {
        $this->expectException(QueryException::class);

        DB::table('nilai_siswa')->insert([
            'siswa_id' => 1,
            'pengampu_id' => 1,
            'semester' => 'ganjil',
            'tugas' => 150,
            'created_at' => now(),
        ]);
    }

    public function test_username_unik_meloloskan_huruf_besar_kecil(): void
    {
        $roleTu = DB::table('roles')->where('nama', 'tata-usaha')->value('id');
        $tuId = DB::table('users')->where('username', 'tu.demo')->value('id');

        DB::table('users')->insert([
            'id' => '00000000-0000-4000-8000-000000000011',
            'username' => 'budi.santoso',
            'nama_lengkap' => 'Budi Santoso',
            'role_id' => $roleTu,
            'password_hash' => 'x',
            'is_aktif' => true,
            'harus_ganti_password' => false,
            'gagal_login' => 0,
            'dibuat_oleh' => $tuId,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $this->expectException(QueryException::class);

        DB::table('users')->insert([
            'id' => '00000000-0000-4000-8000-000000000012',
            'username' => 'BUDI.SANTOSO',
            'nama_lengkap' => 'Budi Santoso II',
            'role_id' => $roleTu,
            'password_hash' => 'x',
            'is_aktif' => true,
            'harus_ganti_password' => false,
            'gagal_login' => 0,
            'dibuat_oleh' => $tuId,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    public function test_hanya_satu_tahun_ajaran_boleh_aktif(): void
    {
        // Seed sudah mengisi satu tahun ajaran aktif (2026/2027).
        $aktif = DB::table('tahun_ajaran')->where('is_active', true)->count();
        $this->assertSame(1, $aktif);

        $this->expectException(QueryException::class);

        DB::table('tahun_ajaran')->insert([
            'label' => '2027/2028',
            'is_active' => true,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    public function test_akun_hanya_boleh_dibuat_tata_usaha_aktif(): void
    {
        $roleGuru = DB::table('roles')->where('nama', 'guru-mapel')->value('id');
        $tuId = DB::table('users')->where('username', 'tu.demo')->value('id');
        $guruId = DB::table('users')->where('username', 'guru.demo')->value('id');

        // Dibuat Tata Usaha → diterima.
        DB::table('users')->insert([
            'id' => '00000000-0000-4000-8000-000000000023',
            'username' => 'siswa.uji',
            'nama_lengkap' => 'Akun Uji',
            'role_id' => $roleGuru,
            'password_hash' => 'x',
            'is_aktif' => true,
            'harus_ganti_password' => false,
            'gagal_login' => 0,
            'dibuat_oleh' => $tuId,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        // Dibuat role lain → ditolak.
        $this->expectException(QueryException::class);
        $this->expectExceptionMessageMatches('/Tata Usaha/');

        DB::table('users')->insert([
            'id' => '00000000-0000-4000-8000-000000000024',
            'username' => 'jahat.uji',
            'nama_lengkap' => 'Akun Uji',
            'role_id' => $roleGuru,
            'password_hash' => 'x',
            'is_aktif' => true,
            'harus_ganti_password' => false,
            'gagal_login' => 0,
            'dibuat_oleh' => $guruId,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    public function test_setiap_tabel_wajib_punya_primary_key(): void
    {
        $tanpaPk = DB::select(
            "SELECT c.table_name FROM information_schema.table_constraints c
             WHERE c.constraint_type = 'PRIMARY KEY' AND c.table_schema = 'public'
             GROUP BY c.table_name",
        );

        $punyaPk = collect($tanpaPk)->pluck('table_name');

        foreach (self::TABEL_PER_SERVICE as $service => $jumlah) {
            $this->assertNotEmpty(
                $punyaPk,
                "Tabel service {$service} wajib punya primary key.",
            );
        }

        $tabelTanpaPk = collect(DB::select(
            "SELECT table_name FROM information_schema.tables
             WHERE table_schema = 'public' AND table_type = 'BASE TABLE'",
        ))
            ->pluck('table_name')
            ->diff($punyaPk)
            ->reject(fn (string $t): bool => in_array($t, [
                'migrations', 'cache', 'cache_locks', 'jobs', 'job_batches',
                'failed_jobs', 'sessions', 'password_reset_tokens',
            ], true));

        $this->assertEmpty(
            $tabelTanpaPk,
            'Tabel berikut wajib punya primary key: '.$tabelTanpaPk->implode(', '),
        );
    }

    public function test_tabel_waajib_pdm_v2_semua_ada(): void
    {
        $daftar = [
            'roles', 'users', 'refresh_tokens', 'jwt_keys', 'audit_log',
            'tahun_ajaran', 'guru', 'kelas', 'kelas_tahun_ajaran', 'siswa',
            'siswa_kelas_tahun_ajaran', 'orang_tua', 'mata_pelajaran', 'pengampu',
            'jadwal_mengajar', 'jadwal_piket', 'jadwal_upacara', 'pengumuman',
            'arsip_surat', 'supervisi_guru', 'program_kerja', 'perangkat_guru',
            'absensi_guru', 'catatan_mengajar', 'perangkat_pembelajaran',
            'review_perangkat', 'evaluasi_guru',
            'bobot_nilai', 'konversi_perilaku', 'nilai_siswa', 'riwayat_nilai',
            'penilaian_harian', 'nilai_harian', 'absensi_siswa', 'presensi_harian',
            'catatan_parenting', 'kebersihan_kelas', 'refleksi_wali_kelas',
            'pemanggilan_ortu', 'pendampingan_ortu', 'pengembalian_siswa', 'lampiran_bk',
            'kelas_pramuka', 'anggota_regu', 'kegiatan_pramuka', 'absensi_pramuka',
            'silabus_pramuka', 'laporan_pramuka', 'perusahaan_pkl', 'penempatan_pkl',
            'perpindahan_pkl', 'koreksi_perpindahan', 'laporan_progres_pkl',
            'pengaturan_pkl', 'nilai_pkl', 'pengaturan_ukk', 'soal_ukk', 'progres_ukk',
            'nilai_ukk', 'sertifikat_ukk',
        ];

        foreach ($daftar as $tabel) {
            $this->assertTrue(Schema::hasTable($tabel), "Tabel {$tabel} tidak ditemukan.");
        }
    }
}
