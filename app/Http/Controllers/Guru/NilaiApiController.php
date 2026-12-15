<?php

namespace App\Http\Controllers\Guru;

use App\Application\Student\Services\PenilaiNilaiAkhirService;
use App\Http\Controllers\Controller;
use App\Models\User;
use DateTimeImmutable;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use stdClass;

/**
 * API JSON Input Nilai guru mapel — kontrak sama dengan API lama
 * `/api/student/nilai/*` (Sprint 4, PB-05; aturan K-01 s.d. K-05), dipasang
 * di `/guru/nilai/*` dengan sesi Laravel.
 *
 * - "Pengampu" = baris tabel `pengampu` (mapel + rombel + guru). Id-nya dikirim
 *   sebagai `mapel_id` supaya halaman lama tidak berubah.
 * - Kepemilikan: `pengampu.guru_id` = `users.guru_id` akun yang login. Akun tanpa
 *   data guru (misalnya `admin`) boleh melihat semua pengampu.
 * - Komponen kosong = null, bukan 0 (K-02). Nilai akhir dihitung
 *   PenilaiNilaiAkhirService (rumus sama dengan view v_nilai_akhir).
 */
final class NilaiApiController extends Controller
{
    private const SEMESTER = ['ganjil', 'genap'];

    private const KOMPONEN = ['tugas', 'kuis', 'uts', 'uas', 'praktik'];

    private const PREDIKAT = ['A', 'B', 'C', 'D', 'E'];

    private const JENIS_HARIAN = ['kuis', 'tugas_harian', 'ulangan_harian', 'lisan', 'lainnya'];

    private const MAKS_BARIS = 200;

    private const KOLOM_BOBOT = ['bobot_harian', 'bobot_tugas', 'bobot_kuis', 'bobot_uts', 'bobot_uas', 'bobot_praktik', 'bobot_perilaku'];

    public function __construct(private readonly PenilaiNilaiAkhirService $penilai) {}

    // ─── Endpoint ──────────────────────────────────────────────────────

    /** GET /guru/nilai/tahun-ajaran — pilihan filter Tahun Ajar di Riwayat dan Rekap. */
    public function daftarTahunAjaran(): JsonResponse
    {
        $data = [];
        foreach (DB::table('tahun_ajaran')->orderByDesc('label')->get(['id', 'label', 'is_active']) as $t) {
            $data[] = ['id' => self::teks($t->id), 'label' => self::teks($t->label), 'is_active' => (bool) $t->is_active];
        }

        return $this->ok('Daftar tahun ajaran', $data);
    }

    /** GET /guru/nilai/pengampu?tahun_ajaran_id= */
    public function daftarPengampu(Request $request): JsonResponse
    {
        $ta = $this->tahunAjaran($request->query('tahun_ajaran_id'));

        $rows = $this->queryPengampu($request)
            ->where('kta.tahun_ajaran_id', $ta->id)
            ->orderBy('k.nama_kelas')
            ->orderBy('m.nama_mapel')
            ->get();

        $data = [];
        foreach ($rows as $r) {
            $data[] = $this->bentukPengampu($r);
        }

        return $this->ok('Daftar pengampu', $data);
    }

    /** GET /guru/nilai/pengampu/{id}?semester= */
    public function tabelNilai(Request $request, string $id): JsonResponse
    {
        $semester = $this->semester($request->query('semester'));
        $p = $this->pengampu($request, $id);

        $bobotRow = DB::table('bobot_nilai')->where('pengampu_id', $id)->where('semester', $semester)->first();
        $bobot = $this->penilai->normalisasiBobot($bobotRow);
        $konversiRows = DB::table('konversi_perilaku')->where('pengampu_id', $id)->orderBy('predikat')->get();
        $harian = $this->daftarHarianPengampu($id, $semester);

        $nilaiHarian = [];
        foreach (DB::table('nilai_harian as nh')
            ->join('penilaian_harian as ph', 'ph.id', '=', 'nh.penilaian_harian_id')
            ->where('ph.pengampu_id', $id)
            ->where('ph.semester', $semester)
            ->select(['nh.siswa_id', 'nh.penilaian_harian_id', 'nh.nilai'])
            ->get() as $nh) {
            $nilaiHarian[self::teks($nh->siswa_id).':'.self::teks($nh->penilaian_harian_id)] = self::angka($nh->nilai);
        }

        $siswa = [];
        foreach ($this->barisNilaiSiswa($p, $semester, $bobot, $konversiRows) as $baris) {
            $baris['nilai_harian'] = array_map(
                static fn (array $h): array => [
                    'penilaian_harian_id' => $h['id'],
                    'nilai' => $nilaiHarian[$baris['siswa_id'].':'.$h['id']] ?? null,
                ],
                $harian,
            );
            $siswa[] = $baris;
        }

        $konversi = [];
        foreach ($konversiRows as $k) {
            $konversi[] = ['predikat' => self::teks($k->predikat), 'nilai_angka' => self::angka($k->nilai_angka)];
        }

        return $this->ok('Tabel nilai', [
            'pengampu' => $p,
            'semester' => $semester,
            'bobot' => $bobot,
            'bobot_default' => $bobotRow === null,
            'konversi_perilaku' => $konversi,
            'konversi_perilaku_lengkap' => count($konversi) === 5,
            'penilaian_harian' => $harian,
            'siswa' => $siswa,
        ]);
    }

    /** GET /guru/nilai/pengampu/{id}/riwayat?semester= — ringkasan riwayat (K-05). */
    public function riwayat(Request $request, string $id): JsonResponse
    {
        $semester = $this->semester($request->query('semester'));
        $p = $this->pengampu($request, $id);
        $bobot = $this->penilai->normalisasiBobot(
            DB::table('bobot_nilai')->where('pengampu_id', $id)->where('semester', $semester)->first()
        );
        $konversiRows = DB::table('konversi_perilaku')->where('pengampu_id', $id)->get();

        $ringkas = [];
        foreach (DB::table('riwayat_nilai as r')
            ->join('nilai_siswa as n', 'n.id', '=', 'r.nilai_id')
            ->where('n.pengampu_id', $id)
            ->where('n.semester', $semester)
            ->groupBy('n.siswa_id')
            ->select(['n.siswa_id', DB::raw('COUNT(*) as jumlah'), DB::raw('MAX(r.diubah_pada) as terakhir')])
            ->get() as $r) {
            $ringkas[self::teks($r->siswa_id)] = $r;
        }

        $siswa = [];
        foreach ($this->barisNilaiSiswa($p, $semester, $bobot, $konversiRows) as $baris) {
            $r = $ringkas[$baris['siswa_id']] ?? null;
            $baris['jumlah_perubahan'] = $r !== null ? (int) self::angka($r->jumlah) : 0;
            $baris['terakhir_diubah'] = $r !== null ? self::teks($r->terakhir) : null;
            $siswa[] = $baris;
        }

        return $this->ok('Riwayat nilai', ['pengampu' => $p, 'semester' => $semester, 'siswa' => $siswa]);
    }

    /** PUT /guru/nilai/pengampu/{id} — simpan nilai komponen banyak siswa. */
    public function simpanNilai(Request $request, string $id): JsonResponse
    {
        $semester = $this->semester($request->input('semester'));
        $p = $this->pengampu($request, $id);
        $daftar = $this->daftarBaris($request->input('nilai'), function (array $item, string $baris): array {
            $ubah = [];
            foreach (self::KOMPONEN as $k) {
                if (array_key_exists($k, $item)) {
                    $ubah[$k] = $this->nilaiBolehKosong($item[$k], "{$baris}: {$k}");
                }
            }
            if (array_key_exists('predikat_perilaku', $item)) {
                $ubah['predikat_perilaku'] = $this->predikat($item['predikat_perilaku'], "{$baris}: predikat_perilaku");
            }
            if ($ubah === []) {
                $this->gagal(400, "{$baris}: tidak ada nilai yang dikirim");
            }

            return $ubah;
        }, wajibIsi: true);

        $siswaIds = array_keys($daftar);
        $this->pastikanSiswaKelas($p, $siswaIds);
        /** @var User $user */
        $user = $request->user();

        $perubahan = 0;
        DB::transaction(function () use ($daftar, $id, $semester, $user, &$perubahan): void {
            $baris = $this->siapkanBarisNilai($id, $semester, array_keys($daftar));
            foreach ($daftar as $siswaId => $ubah) {
                $lama = $baris[$siswaId];
                $kolom = [];
                foreach ($ubah as $k => $nilaiBaru) {
                    if (! self::samaNilai($lama->{$k}, $nilaiBaru)) {
                        $kolom[$k] = $nilaiBaru;
                    }
                }
                if ($kolom === []) {
                    continue;
                }
                DB::table('nilai_siswa')->where('id', $lama->id)->update([...$kolom, 'updated_at' => now()]);
                foreach ($kolom as $k => $nilaiBaru) {
                    DB::table('riwayat_nilai')->insert([
                        'id' => (string) Str::uuid(),
                        'nilai_id' => $lama->id,
                        'komponen' => $k,
                        'nilai_lama' => self::teksNilai($lama->{$k}),
                        'nilai_baru' => self::teksNilai($nilaiBaru),
                        'diubah_oleh' => $user->id,
                        'diubah_pada' => now(),
                    ]);
                    $perubahan++;
                }
            }
        });

        $bobot = $this->penilai->normalisasiBobot(
            DB::table('bobot_nilai')->where('pengampu_id', $id)->where('semester', $semester)->first()
        );
        $konversiRows = DB::table('konversi_perilaku')->where('pengampu_id', $id)->get();
        $hasil = array_values(array_filter(
            $this->barisNilaiSiswa($p, $semester, $bobot, $konversiRows),
            static fn (array $b): bool => in_array($b['siswa_id'], $siswaIds, true),
        ));

        return $this->ok('Nilai '.count($daftar)." siswa disimpan ({$perubahan} perubahan tercatat)", $hasil);
    }

    /** PUT /guru/nilai/pengampu/{id}/bobot — total wajib 100 (K-03). */
    public function simpanBobot(Request $request, string $id): JsonResponse
    {
        $semester = $this->semester($request->input('semester'));
        $this->pengampu($request, $id);

        $bobot = [];
        foreach (self::KOLOM_BOBOT as $k) {
            $bobot[$k] = $this->angka0sd100($request->input($k), $k);
        }
        $total = round(array_sum($bobot), 2);
        if ($total !== 100.0) {
            $this->gagal(400, 'Total bobot harus 100, sekarang '.self::format($total));
        }

        $ada = DB::table('bobot_nilai')->where('pengampu_id', $id)->where('semester', $semester)->value('id');
        DB::table('bobot_nilai')->updateOrInsert(
            ['pengampu_id' => $id, 'semester' => $semester],
            [...$bobot, 'id' => $ada ?? (string) Str::uuid()],
        );

        return $this->ok('Bobot nilai disimpan', $bobot);
    }

    /** PUT /guru/nilai/pengampu/{id}/konversi-perilaku — A >= B >= ... >= E (K-04). */
    public function simpanKonversi(Request $request, string $id): JsonResponse
    {
        $this->pengampu($request, $id);

        $konversi = [];
        $sebelumnya = null;
        foreach (self::PREDIKAT as $predikat) {
            $angka = $this->angka0sd100($request->input($predikat), "Nilai predikat {$predikat}");
            if ($sebelumnya !== null && $angka > $sebelumnya['nilai_angka']) {
                $this->gagal(400, "Nilai predikat {$predikat} tidak boleh lebih tinggi dari {$sebelumnya['predikat']}");
            }
            $sebelumnya = ['predikat' => $predikat, 'nilai_angka' => $angka];
            $konversi[] = $sebelumnya;
        }

        DB::transaction(function () use ($konversi, $id): void {
            foreach ($konversi as $k) {
                $ada = DB::table('konversi_perilaku')->where('pengampu_id', $id)->where('predikat', $k['predikat'])->value('id');
                DB::table('konversi_perilaku')->updateOrInsert(
                    ['pengampu_id' => $id, 'predikat' => $k['predikat']],
                    ['id' => $ada ?? (string) Str::uuid(), 'nilai_angka' => $k['nilai_angka']],
                );
            }
        });

        return $this->ok('Konversi nilai perilaku disimpan', $konversi);
    }

    /** GET /guru/nilai/pengampu/{id}/harian?semester= */
    public function daftarHarian(Request $request, string $id): JsonResponse
    {
        $semester = $this->semester($request->query('semester'));
        $this->pengampu($request, $id);

        $statistik = [];
        foreach (DB::table('nilai_harian as nh')
            ->join('penilaian_harian as ph', 'ph.id', '=', 'nh.penilaian_harian_id')
            ->where('ph.pengampu_id', $id)
            ->where('ph.semester', $semester)
            ->groupBy('nh.penilaian_harian_id')
            ->select(['nh.penilaian_harian_id', DB::raw('COUNT(nh.nilai) as jumlah'), DB::raw('ROUND(AVG(nh.nilai), 2) as rata')])
            ->get() as $s) {
            $statistik[self::teks($s->penilaian_harian_id)] = $s;
        }

        $data = [];
        foreach ($this->daftarHarianPengampu($id, $semester) as $h) {
            $s = $statistik[$h['id']] ?? null;
            $data[] = [
                ...$h,
                'jumlah_dinilai' => $s !== null ? (int) self::angka($s->jumlah) : 0,
                'rata_kelas' => $s !== null ? self::angka($s->rata) : null,
            ];
        }

        return $this->ok('Daftar penilaian harian', $data);
    }

    /** POST /guru/nilai/pengampu/{id}/harian — nomor P berikutnya otomatis (K-01). */
    public function buatHarian(Request $request, string $id): JsonResponse
    {
        $semester = $this->semester($request->input('semester'));
        $judul = $this->teksWajib($request->input('judul'), 'judul', 150);
        $jenis = $this->jenis($request->input('jenis'));
        $tanggal = $this->tanggal($request->input('tanggal'));
        $keterangan = self::keterangan($request->input('keterangan'));
        $this->pengampu($request, $id);

        $harianId = DB::transaction(function () use ($id, $semester, $judul, $jenis, $tanggal, $keterangan): string {
            // Kunci baris pengampu supaya dua permintaan bersamaan tidak mendapat nomor sama.
            DB::table('pengampu')->where('id', $id)->lockForUpdate()->first();
            $maks = DB::table('penilaian_harian')->where('pengampu_id', $id)->where('semester', $semester)->max('urutan');
            $harianId = (string) Str::uuid();
            DB::table('penilaian_harian')->insert([
                'id' => $harianId,
                'pengampu_id' => $id,
                'semester' => $semester,
                'urutan' => (int) self::angka($maks) + 1,
                'judul' => $judul,
                'jenis' => $jenis,
                'tanggal' => $tanggal,
                'keterangan' => $keterangan,
            ]);

            return $harianId;
        });

        $h = $this->harianById($harianId);

        return $this->ok("Penilaian {$h['kode']} dibuat", $h, 201);
    }

    /** GET /guru/nilai/harian/{id} */
    public function detailHarian(Request $request, string $id): JsonResponse
    {
        [$h, $p] = $this->harianMilikGuru($request, $id);

        $nilai = DB::table('nilai_harian')->where('penilaian_harian_id', $id)->pluck('nilai', 'siswa_id')->all();
        $siswa = [];
        foreach ($this->querySiswaRombel($p['kelas_tahun_ajaran_id'])->get() as $s) {
            $sid = self::teks($s->siswa_id);
            $siswa[] = [
                'siswa_id' => $sid,
                'nisn' => $s->nisn,
                'nama_lengkap' => $s->nama_lengkap,
                'nilai' => self::angka($nilai[$sid] ?? null),
            ];
        }

        return $this->ok('Detail penilaian harian', [...$h, 'siswa' => $siswa]);
    }

    /** PUT /guru/nilai/harian/{id} — ubah judul/jenis/tanggal/keterangan (AC-05-06) dan/atau nilai siswa. */
    public function simpanHarian(Request $request, string $id): JsonResponse
    {
        [$h, $p] = $this->harianMilikGuru($request, $id);
        $body = $request->all();

        $ubahInfo = [];
        if (array_key_exists('judul', $body)) {
            $ubahInfo['judul'] = $this->teksWajib($body['judul'], 'judul', 150);
        }
        if (array_key_exists('jenis', $body)) {
            $ubahInfo['jenis'] = $this->jenis($body['jenis']);
        }
        if (array_key_exists('tanggal', $body)) {
            $ubahInfo['tanggal'] = $this->tanggal($body['tanggal']);
        }
        if (array_key_exists('keterangan', $body)) {
            $ubahInfo['keterangan'] = self::keterangan($body['keterangan']);
        }

        $daftar = [];
        if (array_key_exists('nilai', $body)) {
            if (! is_array($body['nilai'])) {
                $this->gagal(400, 'nilai harus berupa daftar');
            }
            $daftar = $this->daftarBaris($body['nilai'], function (array $item, string $baris): ?float {
                if (! array_key_exists('nilai', $item)) {
                    $this->gagal(400, "{$baris}: nilai wajib dikirim (boleh null)");
                }

                return $this->nilaiBolehKosong($item['nilai'], "{$baris}: nilai");
            }, wajibIsi: false);
        }
        if ($ubahInfo === [] && $daftar === []) {
            $this->gagal(400, 'Tidak ada yang diubah');
        }
        if ($daftar !== []) {
            $this->pastikanSiswaKelas($p, array_keys($daftar));
        }

        DB::transaction(function () use ($ubahInfo, $daftar, $id, $h): void {
            if ($ubahInfo !== []) {
                DB::table('penilaian_harian')->where('id', $id)->update($ubahInfo);
            }
            foreach ($daftar as $siswaId => $nilai) {
                $ada = DB::table('nilai_harian')->where('penilaian_harian_id', $id)->where('siswa_id', $siswaId)->value('id');
                DB::table('nilai_harian')->updateOrInsert(
                    ['penilaian_harian_id' => $id, 'siswa_id' => $siswaId],
                    ['id' => $ada ?? (string) Str::uuid(), 'nilai' => $nilai],
                );
            }
            if ($daftar !== []) {
                // Rata-rata Harian dihitung per baris nilai_siswa; buat barisnya bila belum ada.
                $this->siapkanBarisNilai($h['pengampu_id'], $h['semester'], array_keys($daftar));
            }
        });

        $baru = $this->harianById($id);
        $ket = $daftar !== [] ? ' (nilai '.count($daftar).' siswa)' : '';

        return $this->ok("Penilaian {$baru['kode']} disimpan{$ket}", $baru);
    }

    /** DELETE /guru/nilai/harian/{id} */
    public function hapusHarian(Request $request, string $id): JsonResponse
    {
        [$h] = $this->harianMilikGuru($request, $id);

        DB::transaction(function () use ($id): void {
            DB::table('nilai_harian')->where('penilaian_harian_id', $id)->delete();
            DB::table('penilaian_harian')->where('id', $id)->delete();
        });

        return $this->ok("Penilaian {$h['kode']} ({$h['judul']}) dihapus", null);
    }

    // ─── Konteks: tahun ajaran, pengampu, siswa ───────────────────────

    private function tahunAjaran(mixed $id): stdClass
    {
        $q = DB::table('tahun_ajaran')->select(['id', 'label', 'is_active']);
        if (is_string($id) && $id !== '') {
            if (! Str::isUuid($id)) {
                $this->gagal(400, 'tahun_ajaran_id tidak valid');
            }
            $ta = $q->where('id', $id)->first();
            if ($ta === null) {
                $this->gagal(404, 'Tahun ajaran tidak ditemukan');
            }

            return $ta;
        }

        $ta = $q->where('is_active', true)->first();
        if ($ta === null) {
            $this->gagal(400, 'Belum ada tahun ajaran aktif');
        }

        return $ta;
    }

    private function queryPengampu(Request $request): Builder
    {
        /** @var User $user */
        $user = $request->user();

        return DB::table('pengampu as p')
            ->join('mata_pelajaran as m', 'm.id', '=', 'p.mapel_id')
            ->join('kelas_tahun_ajaran as kta', 'kta.id', '=', 'p.kelas_tahun_ajaran_id')
            ->join('kelas as k', 'k.id', '=', 'kta.kelas_id')
            ->join('tahun_ajaran as ta', 'ta.id', '=', 'kta.tahun_ajaran_id')
            ->when($user->guru_id !== null, static fn (Builder $q): Builder => $q->where('p.guru_id', $user->guru_id))
            ->select([
                'p.id', 'p.kelas_tahun_ajaran_id', 'm.nama_mapel', 'm.kkm', 'k.id as kelas_id', 'k.nama_kelas',
                'ta.id as tahun_ajaran_id', 'ta.label as tahun_ajaran',
                DB::raw("(SELECT COUNT(*) FROM siswa_kelas_tahun_ajaran skta WHERE skta.kelas_tahun_ajaran_id = p.kelas_tahun_ajaran_id AND skta.status = 'aktif') as jumlah_siswa"),
            ]);
    }

    /**
     * @return array{mapel_id: string, nama_mapel: string, kkm: int, kelas_id: string, nama_kelas: string, kelas_tahun_ajaran_id: string, tahun_ajaran_id: string, tahun_ajaran: string, jumlah_siswa: int}
     */
    private function bentukPengampu(stdClass $r): array
    {
        return [
            'mapel_id' => self::teks($r->id),
            'nama_mapel' => self::teks($r->nama_mapel),
            'kkm' => (int) self::angka($r->kkm),
            'kelas_id' => self::teks($r->kelas_id),
            'nama_kelas' => self::teks($r->nama_kelas),
            'kelas_tahun_ajaran_id' => self::teks($r->kelas_tahun_ajaran_id),
            'tahun_ajaran_id' => self::teks($r->tahun_ajaran_id),
            'tahun_ajaran' => self::teks($r->tahun_ajaran),
            'jumlah_siswa' => (int) self::angka($r->jumlah_siswa),
        ];
    }

    /**
     * Pengampu milik guru yang login. Milik guru lain dijawab 404 supaya keberadaannya tidak bocor.
     *
     * @return array{mapel_id: string, nama_mapel: string, kkm: int, kelas_id: string, nama_kelas: string, kelas_tahun_ajaran_id: string, tahun_ajaran_id: string, tahun_ajaran: string, jumlah_siswa: int}
     */
    private function pengampu(Request $request, string $id): array
    {
        $r = Str::isUuid($id) ? $this->queryPengampu($request)->where('p.id', $id)->first() : null;
        if ($r === null) {
            $this->gagal(404, 'Pengampu tidak ditemukan');
        }

        return $this->bentukPengampu($r);
    }

    private function querySiswaRombel(string $rombelId): Builder
    {
        return DB::table('siswa_kelas_tahun_ajaran as skta')
            ->join('siswa as s', 's.id', '=', 'skta.siswa_id')
            ->where('skta.kelas_tahun_ajaran_id', $rombelId)
            ->where('skta.status', 'aktif')
            ->select(['s.id as siswa_id', 's.nisn', 's.nama_lengkap'])
            ->orderBy('s.nama_lengkap');
    }

    /**
     * Semua siswa aktif rombel beserta nilai komponen dan nilai akhir.
     *
     * @param  array{mapel_id: string, kelas_tahun_ajaran_id: string}  $p
     * @param  array{bobot_harian: float, bobot_tugas: float, bobot_kuis: float, bobot_uts: float, bobot_uas: float, bobot_praktik: float, bobot_perilaku: float}  $bobot
     * @param  iterable<int, object>  $konversiRows
     * @return list<array<string, mixed>&array{siswa_id: string}>
     */
    private function barisNilaiSiswa(array $p, string $semester, array $bobot, iterable $konversiRows): array
    {
        $konversi = $this->penilai->petaKonversi($konversiRows);
        $nilai = DB::table('nilai_siswa')->where('pengampu_id', $p['mapel_id'])->where('semester', $semester)->get()->keyBy('siswa_id');
        $harian = DB::table('nilai_harian as nh')
            ->join('penilaian_harian as ph', 'ph.id', '=', 'nh.penilaian_harian_id')
            ->where('ph.pengampu_id', $p['mapel_id'])
            ->where('ph.semester', $semester)
            ->whereNotNull('nh.nilai')
            ->groupBy('nh.siswa_id')
            ->select(['nh.siswa_id', DB::raw('AVG(nh.nilai) as rata_harian')])
            ->get()
            ->keyBy('siswa_id');

        $hasil = [];
        foreach ($this->querySiswaRombel($p['kelas_tahun_ajaran_id'])->get() as $s) {
            $sid = self::teks($s->siswa_id);
            /** @var stdClass|null $n */
            $n = $nilai->get($sid);
            /** @var stdClass|null $h */
            $h = $harian->get($sid);
            $predikat = $n !== null && is_string($n->predikat_perilaku) ? $n->predikat_perilaku : null;

            $hasil[] = [
                'siswa_id' => $sid,
                'nisn' => $s->nisn,
                'nama_lengkap' => $s->nama_lengkap,
                'nilai_id' => $n !== null ? self::teks($n->id) : null,
                'tugas' => $n !== null ? self::angka($n->tugas) : null,
                'kuis' => $n !== null ? self::angka($n->kuis) : null,
                'uts' => $n !== null ? self::angka($n->uts) : null,
                'uas' => $n !== null ? self::angka($n->uas) : null,
                'praktik' => $n !== null ? self::angka($n->praktik) : null,
                'predikat_perilaku' => $predikat,
                'rata_harian' => $h !== null ? round((float) self::angka($h->rata_harian), 2) : null,
                'nilai_perilaku' => count($konversi) === 5 && $predikat !== null ? ($konversi[$predikat] ?? null) : null,
                'nilai_akhir' => $this->penilai->hitungDariBaris($n, $h, $konversi, $bobot),
            ];
        }

        return $hasil;
    }

    /**
     * Semua siswa harus anggota aktif rombel pengampu; kalau tidak, tolak semua.
     *
     * @param  array{kelas_tahun_ajaran_id: string}  $p
     * @param  list<string>  $siswaIds
     */
    private function pastikanSiswaKelas(array $p, array $siswaIds): void
    {
        $ada = DB::table('siswa_kelas_tahun_ajaran')
            ->where('kelas_tahun_ajaran_id', $p['kelas_tahun_ajaran_id'])
            ->where('status', 'aktif')
            ->whereIn('siswa_id', $siswaIds)
            ->pluck('siswa_id')
            ->map(static fn (mixed $x): string => self::teks($x))
            ->all();
        $asing = array_values(array_diff($siswaIds, $ada));
        if ($asing !== []) {
            $this->gagal(400, 'Siswa '.implode(', ', $asing).' tidak terdaftar aktif di kelas ini');
        }
    }

    /**
     * Pastikan baris nilai_siswa ada (kosong bila baru), lalu kunci dan kembalikan per siswa.
     *
     * @param  list<string>  $siswaIds
     * @return array<string, stdClass>
     */
    private function siapkanBarisNilai(string $pengampuId, string $semester, array $siswaIds): array
    {
        $sudah = DB::table('nilai_siswa')->where('pengampu_id', $pengampuId)->where('semester', $semester)
            ->whereIn('siswa_id', $siswaIds)->pluck('siswa_id')->map(static fn (mixed $x): string => self::teks($x))->all();
        foreach (array_diff($siswaIds, $sudah) as $sid) {
            DB::table('nilai_siswa')->insert([
                'id' => (string) Str::uuid(),
                'siswa_id' => $sid,
                'pengampu_id' => $pengampuId,
                'semester' => $semester,
                'updated_at' => now(),
            ]);
        }

        $baris = [];
        foreach (DB::table('nilai_siswa')->where('pengampu_id', $pengampuId)->where('semester', $semester)
            ->whereIn('siswa_id', $siswaIds)->lockForUpdate()->get() as $r) {
            $baris[self::teks($r->siswa_id)] = $r;
        }

        return $baris;
    }

    // ─── Penilaian harian ─────────────────────────────────────────────

    /**
     * @return list<array{id: string, urutan: int, kode: string, judul: string, jenis: string, tanggal: string, keterangan: string|null, pengampu_id: string, semester: string}>
     */
    private function daftarHarianPengampu(string $pengampuId, string $semester): array
    {
        $hasil = [];
        foreach (DB::table('penilaian_harian')->where('pengampu_id', $pengampuId)->where('semester', $semester)->orderBy('urutan')->get() as $r) {
            $hasil[] = self::bentukHarian($r);
        }

        return $hasil;
    }

    /**
     * @return array{id: string, urutan: int, kode: string, judul: string, jenis: string, tanggal: string, keterangan: string|null, pengampu_id: string, semester: string}
     */
    private function harianById(string $id): array
    {
        /** @var stdClass $r */
        $r = DB::table('penilaian_harian')->where('id', $id)->first();

        return self::bentukHarian($r);
    }

    /**
     * Penilaian harian milik guru yang login beserta pengampunya; milik guru lain 404.
     *
     * @return array{0: array{id: string, urutan: int, kode: string, judul: string, jenis: string, tanggal: string, keterangan: string|null, pengampu_id: string, semester: string}, 1: array{mapel_id: string, nama_mapel: string, kkm: int, kelas_id: string, nama_kelas: string, kelas_tahun_ajaran_id: string, tahun_ajaran_id: string, tahun_ajaran: string, jumlah_siswa: int}}
     */
    private function harianMilikGuru(Request $request, string $id): array
    {
        $r = Str::isUuid($id) ? DB::table('penilaian_harian')->where('id', $id)->first() : null;
        if ($r === null) {
            $this->gagal(404, 'Penilaian harian tidak ditemukan');
        }
        $h = self::bentukHarian($r);
        $p = $this->queryPengampu($request)->where('p.id', $h['pengampu_id'])->first();
        if ($p === null) {
            $this->gagal(404, 'Penilaian harian tidak ditemukan');
        }

        return [$h, $this->bentukPengampu($p)];
    }

    /**
     * @return array{id: string, urutan: int, kode: string, judul: string, jenis: string, tanggal: string, keterangan: string|null, pengampu_id: string, semester: string}
     */
    private static function bentukHarian(stdClass $r): array
    {
        $urutan = (int) self::angka($r->urutan);

        return [
            'id' => self::teks($r->id),
            'urutan' => $urutan,
            'kode' => 'P'.$urutan,
            'judul' => self::teks($r->judul),
            'jenis' => self::teks($r->jenis),
            'tanggal' => substr(self::teks($r->tanggal), 0, 10),
            'keterangan' => is_string($r->keterangan) ? $r->keterangan : null,
            'pengampu_id' => self::teks($r->pengampu_id),
            'semester' => self::teks($r->semester),
        ];
    }

    // ─── Validasi (pesan sama dengan API lama) ─────────────────────────

    /**
     * Daftar baris {siswa_id, ...}: maksimal 200, siswa tidak boleh dobel.
     *
     * @template T
     *
     * @param  callable(array<array-key, mixed>, string): T  $olah
     * @return array<string, T>
     */
    private function daftarBaris(mixed $daftar, callable $olah, bool $wajibIsi): array
    {
        if (! is_array($daftar) || ($wajibIsi && $daftar === [])) {
            $this->gagal(400, 'nilai wajib berupa daftar dan tidak boleh kosong');
        }
        if (count($daftar) > self::MAKS_BARIS) {
            $this->gagal(400, 'Paling banyak '.self::MAKS_BARIS.' siswa per penyimpanan');
        }

        $hasil = [];
        $i = 0;
        foreach ($daftar as $item) {
            $baris = 'Baris '.(++$i);
            if (! is_array($item)) {
                $this->gagal(400, "{$baris} tidak valid");
            }
            $siswaId = $item['siswa_id'] ?? null;
            if (! is_string($siswaId) || ! Str::isUuid($siswaId)) {
                $this->gagal(400, "{$baris}: siswa_id tidak valid");
            }
            if (array_key_exists($siswaId, $hasil)) {
                $this->gagal(400, "Siswa {$siswaId} dikirim lebih dari sekali");
            }
            $hasil[$siswaId] = $olah($item, $baris);
        }

        return $hasil;
    }

    private function semester(mixed $nilai): string
    {
        $s = is_string($nilai) ? strtolower($nilai) : '';
        if (! in_array($s, self::SEMESTER, true)) {
            $this->gagal(400, "semester harus 'ganjil' atau 'genap'");
        }

        return $s;
    }

    private function angka0sd100(mixed $nilai, string $nama): float
    {
        if ($nilai === null || $nilai === '') {
            $this->gagal(400, "{$nama} wajib diisi");
        }
        if (! is_numeric($nilai) || ! is_finite((float) $nilai) || (float) $nilai < 0 || (float) $nilai > 100) {
            $this->gagal(400, "{$nama} harus angka 0 sampai 100");
        }

        return round((float) $nilai, 2);
    }

    /** null / "" = belum dinilai (bukan 0), selain itu 0–100 (K-02). */
    private function nilaiBolehKosong(mixed $nilai, string $nama): ?float
    {
        return $nilai === null || $nilai === '' ? null : $this->angka0sd100($nilai, $nama);
    }

    private function predikat(mixed $nilai, string $nama): ?string
    {
        if ($nilai === null || $nilai === '') {
            return null;
        }
        $p = is_string($nilai) ? strtoupper($nilai) : '';
        if (! in_array($p, self::PREDIKAT, true)) {
            $this->gagal(400, "{$nama} harus salah satu dari A, B, C, D, E");
        }

        return $p;
    }

    private function teksWajib(mixed $nilai, string $nama, int $maks): string
    {
        $teks = is_string($nilai) ? trim($nilai) : '';
        if ($teks === '') {
            $this->gagal(400, "{$nama} wajib diisi");
        }
        if (mb_strlen($teks) > $maks) {
            $this->gagal(400, "{$nama} paling panjang {$maks} karakter");
        }

        return $teks;
    }

    private function jenis(mixed $nilai): string
    {
        if (! is_string($nilai) || ! in_array($nilai, self::JENIS_HARIAN, true)) {
            $this->gagal(400, 'jenis harus salah satu dari '.implode(', ', self::JENIS_HARIAN));
        }

        return $nilai;
    }

    private function tanggal(mixed $nilai): string
    {
        $teks = is_string($nilai) ? $nilai : '';
        $d = DateTimeImmutable::createFromFormat('!Y-m-d', $teks);
        if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $teks) !== 1 || $d === false || $d->format('Y-m-d') !== $teks) {
            $this->gagal(400, 'tanggal harus berformat YYYY-MM-DD');
        }

        return $teks;
    }

    private static function keterangan(mixed $nilai): ?string
    {
        $teks = is_scalar($nilai) ? trim((string) $nilai) : '';

        return $teks === '' ? null : $teks;
    }

    // ─── Bantuan ──────────────────────────────────────────────────────

    private static function teks(mixed $nilai): string
    {
        return is_scalar($nilai) ? (string) $nilai : '';
    }

    private static function angka(mixed $nilai): ?float
    {
        return is_numeric($nilai) ? (float) $nilai : null;
    }

    private static function format(float $angka): string
    {
        return rtrim(rtrim(number_format($angka, 2, '.', ''), '0'), '.');
    }

    /** Nilai komponen/predikat sebagai teks untuk riwayat_nilai ("85" bukan "85.00"). */
    private static function teksNilai(mixed $nilai): ?string
    {
        if ($nilai === null) {
            return null;
        }

        return is_numeric($nilai) ? self::format((float) $nilai) : self::teks($nilai);
    }

    private static function samaNilai(mixed $lama, float|string|null $baru): bool
    {
        if ($lama === null) {
            return $baru === null;
        }
        if ($baru === null) {
            return false;
        }

        return is_float($baru) ? (float) self::angka($lama) === $baru : self::teks($lama) === $baru;
    }

    private function ok(string $pesan, mixed $data, int $status = 200): JsonResponse
    {
        return response()->json(['success' => true, 'message' => $pesan, 'data' => $data], $status);
    }

    private function gagal(int $status, string $pesan): never
    {
        throw new HttpResponseException(response()->json(['success' => false, 'message' => $pesan, 'data' => null], $status));
    }
}
