<?php

namespace Tests\Support;

use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * Membangun skema PDM v2 di database uji.
 *
 * Skema PDM v2 dibuat dari skrip SQL di `.delcom-models/v2/`, bukan dari
 * migration Laravel. Karena itu `RefreshDatabase` tak bisa dipakai: trait itu
 * menghapus seluruh skema lalu menjalankan `database/migrations/` — yang
 * kosong — sehingga tabel PDM v2 hilang.
 *
 * Skrip SQL dijalankan lewat `psql`, bukan lewat `DB::unprepared`. Alasannya:
 * berkas PDM v2 berisi badan fungsi PL/pgSQL dan string berutip tunggal yang
 * memuat titik koma, jadi pemecahan statement di dalam PHP rapuh dan salah
 * parse. `psql` memahami sintaks PostgreSQL penuh.
 */
final class SkemaPdmV2
{
    /**
     * Service yang punya berkas migration, sesuai `.delcom-models/v2/`.
     *
     * @var list<string>
     */
    private const SERVICE = [
        'auth-service',
        'academic-service',
        'learning-service',
        'student-service',
        'vocational-service',
        'asset-service',
    ];

    /**
     * Tahapan migration per service.
     *
     * Urutan penting: semua `001_skema` dulu, lalu semua `002_relasi`, lalu
     * semua `003_aturan`. Ada relasi lintas service, jadi seluruh tabel harus
     * ada sebelum foreign key dipasang.
     *
     * @var list<string>
     */
    private const LANGKAH = ['001_skema', '002_relasi', '003_aturan'];

    private const SEED_AWAL = 'seed/seed_001_data_awal.sql';

    private const SEED_DEMO = 'seed/seed_002_data_demo.sql';

    /** Jumlah tabel PDM v2, termasuk asset-service. */
    private const TOTAL_TABEL = 65;

    private const TOTAL_FOREIGN_KEY = 114;

    private const TOTAL_TRIGGER = 4;

    /**
     * Pastikan skema PDM v2 sudah ada di koneksi saat ini.
     *
     * @param  bool  $denganDemo  Isi juga data demo (akun seluruh role).
     */
    public static function pastikan(bool $denganDemo = false): void
    {
        if (self::sudahAda()) {
            return;
        }

        $akar = base_path('.delcom-models/v2');

        if (! is_dir($akar)) {
            throw new RuntimeException("Folder skema PDM v2 tak ditemukan di {$akar}.");
        }

        self::bersihkan();

        self::jalankan($akar.'/000-umum/migration_000_ekstensi_enum.sql');

        foreach (self::LANGKAH as $langkah) {
            foreach (self::SERVICE as $service) {
                self::jalankan($akar.'/'.$service.'/migration_'.$langkah.'_v2.sql');
            }
        }

        self::jalankan($akar.'/'.self::SEED_AWAL);

        if ($denganDemo) {
            self::jalankan($akar.'/'.self::SEED_DEMO);
        }
    }

    /**
     * Kosongkan database uji dari sisa-skema sebelumnya.
     *
     * Skrip migration PDM v2 hanya boleh jalan di database kosong, jadi
     * database uji dibersihkan dulu sebelum dibangun ulang.
     *
     * Pembersihan lewat koneksi terpisah, bukan lewat `DB::statement()`: uji
     * dibungkus `DatabaseTransactions`, jadi DDL di dalam transaksi akan
     * di-rollback dan sisa skema tak pernah hilang.
     */
    private static function bersihkan(): void
    {
        $perintah = sprintf(
            '%s -h %s -p %s -U %s -d %s -v ON_ERROR_STOP=1 -q -c %s',
            escapeshellarg(self::cariPsql()),
            escapeshellarg((string) config('database.connections.pgsql.host', '127.0.0.1')),
            escapeshellarg((string) config('database.connections.pgsql.port', '5432')),
            escapeshellarg((string) config('database.connections.pgsql.username', 'postgres')),
            escapeshellarg((string) config('database.connections.pgsql.database')),
            escapeshellarg('DROP SCHEMA public CASCADE; CREATE SCHEMA public;'),
        );

        putenv('PGPASSWORD='.(string) config('database.connections.pgsql.password', ''));

        $keluaran = [];
        $kode = 0;

        exec($perintah, $keluaran, $kode);

        putenv('PGPASSWORD');

        if ($kode !== 0) {
            throw new RuntimeException(
                "Gagal membersihkan database uji:\n".implode("\n", $keluaran),
            );
        }
    }

    /**
     * Apakah skema PDM v2 sudah terbentuk lengkap di koneksi saat ini.
     *
     * Yang dicek bukan cuma tabel inti, tapi sidik jari skema: jumlah tabel,
     * foreign key, dan trigger. Database uji yang pernah tersentuh migration
     * Laravel (tabel `cache`, `sessions`, dan trigger yang hilang) tetap punya
     * tabel inti, jadi cek ringan tak akan mendeteksinya.
     */
    public static function sudahAda(): bool
    {
        $tabel = DB::selectOne(
            "SELECT count(*) AS total FROM information_schema.tables
             WHERE table_schema = 'public' AND table_type = 'BASE TABLE'",
        );

        $foreignKey = DB::selectOne(
            "SELECT count(*) AS total FROM information_schema.table_constraints
             WHERE constraint_type = 'FOREIGN KEY' AND table_schema = 'public'",
        );

        $trigger = DB::selectOne('SELECT count(*) AS total FROM pg_trigger WHERE NOT tgisinternal');

        return (int) $tabel->total === self::TOTAL_TABEL
            && (int) $foreignKey->total === self::TOTAL_FOREIGN_KEY
            && (int) $trigger->total === self::TOTAL_TRIGGER;
    }

    /**
     * Jalankan satu berkas SQL lewat `psql`.
     */
    private static function jalankan(string $berkas): void
    {
        $psql = self::cariPsql();

        $perintah = sprintf(
            '%s -h %s -p %s -U %s -d %s -v ON_ERROR_STOP=1 -q -f %s',
            escapeshellarg($psql),
            escapeshellarg((string) config('database.connections.pgsql.host', '127.0.0.1')),
            escapeshellarg((string) config('database.connections.pgsql.port', '5432')),
            escapeshellarg((string) config('database.connections.pgsql.username', 'postgres')),
            escapeshellarg((string) config('database.connections.pgsql.database')),
            escapeshellarg($berkas),
        );

        // `cmd.exe` tak bisa menerima `PGPASSWORD=... psql`, jadi variabel
        // lingkungan-nya dipasang lewat `putenv` dan diteruskan ke proses
        // anak. Password tetap tak muncul di baris perintah.
        putenv('PGPASSWORD='.(string) config('database.connections.pgsql.password', ''));

        $keluaran = [];
        $kode = 0;

        exec($perintah, $keluaran, $kode);

        putenv('PGPASSWORD');

        if ($kode !== 0) {
            throw new RuntimeException(
                "Gagal menjalankan {$berkas}:\n".implode("\n", $keluaran),
            );
        }
    }

    /**
     * Cari `psql.exe` di lokasi instalasi PostgreSQL Windows.
     */
    private static function cariPsql(): string
    {
        $polanya = 'C:/Program Files/PostgreSQL/*/bin/psql.exe';

        $kandidat = glob($polanya) ?: [];

        if ($kandidat === []) {
            throw new RuntimeException(
                'psql.exe tak ditemukan. Pasang PostgreSQL atau setel PATH.',
            );
        }

        rsort($kandidat);

        return $kandidat[0];
    }
}
