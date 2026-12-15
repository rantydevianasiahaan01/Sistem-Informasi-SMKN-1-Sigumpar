<?php

namespace App\Http\Controllers\Wali;

use App\Application\Student\Services\PenilaiNilaiAkhirService;
use App\Http\Controllers\Concerns\ApiJson;
use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use stdClass;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * API JSON modul Wali Kelas `/wali/api/*` — aturan sama dengan sistem lama
 * (presensi harian, rekap, rekap per mapel, rekap nilai final, refleksi, parenting, kebersihan).
 *
 * "Kelas" = rombel (kelas_tahun_ajaran) yang wali_kelas_guru_id-nya guru yang login.
 * Akun tanpa data guru (admin) boleh semua rombel. Rombel lain dijawab 404.
 */
final class WaliApiController extends Controller
{
    use ApiJson;

    public const STATUS = ['hadir', 'izin', 'sakit', 'alpa', 'terlambat'];

    public const ASPEK = [
        'Meja & Kursi' => 'meja_kursi',
        'Lantai' => 'lantai',
        'Papan Tulis' => 'papan_tulis',
        'Jendela & Pintu' => 'jendela_pintu',
        'Sampah' => 'sampah',
    ];

    public const NILAI_KEBERSIHAN = ['Sangat Bersih', 'Bersih', 'Cukup', 'Kotor'];

    private const FOTO = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];

    private const DOKUMENTASI = self::FOTO + ['application/pdf' => 'pdf'];

    private const MAKS_BERKAS = 20 * 1024 * 1024;

    private const MAKS_BARIS = 200;

    public function __construct(private readonly PenilaiNilaiAkhirService $penilai) {}

    // ─── Kelas ────────────────────────────────────────────────────────

    /** GET /wali/api/kelas?tahun_ajaran_id= — rombel yang diampu wali pada tahun ajaran terpilih (default aktif). */
    public function kelas(Request $request): JsonResponse
    {
        $ta = $this->tahunAjaran($request->query('tahun_ajaran_id'));
        $data = $this->queryKelas($request)->where('kta.tahun_ajaran_id', $ta->id)->orderBy('k.nama_kelas')->get()
            ->map(fn (stdClass $r): array => $this->bentukKelas($r))->values()->all();

        return $this->ok('Kelas wali', $data);
    }

    /** GET /wali/api/kelas/{id}/mapel — mapel (pengampu) di rombel, untuk Rekap Mapel. */
    public function mapelKelas(Request $request, string $id): JsonResponse
    {
        $kelas = $this->kelasMilik($request, $id);
        $data = DB::table('pengampu as p')
            ->join('mata_pelajaran as m', 'm.id', '=', 'p.mapel_id')
            ->leftJoin('guru as g', 'g.id', '=', 'p.guru_id')
            ->where('p.kelas_tahun_ajaran_id', $kelas['id'])
            ->orderBy('m.nama_mapel')
            ->get(['p.id', 'm.nama_mapel', 'g.nama_lengkap as nama_guru'])
            ->map(static fn (stdClass $r): array => [
                'id' => self::teks($r->id),
                'nama_mapel' => self::teks($r->nama_mapel),
                'nama_guru' => self::teksAtauNull($r->nama_guru),
            ])->values()->all();

        return $this->ok('Mapel kelas', $data);
    }

    // ─── Presensi harian ──────────────────────────────────────────────

    /** GET /wali/api/presensi/siswa?kelas_id= — siswa aktif rombel. */
    public function siswaPresensi(Request $request): JsonResponse
    {
        $kelas = $this->kelasMilik($request, $request->query('kelas_id'));

        return $this->ok('Siswa kelas', $this->siswa($kelas['id'], true));
    }

    /** GET /wali/api/presensi?kelas_id=&tanggal= — presensi tercatat pada satu tanggal. */
    public function presensi(Request $request): JsonResponse
    {
        $kelas = $this->kelasMilik($request, $request->query('kelas_id'));
        $tanggal = $this->tanggal($request->query('tanggal'));

        $data = DB::table('presensi_harian as ph')
            ->join('siswa as s', 's.id', '=', 'ph.siswa_id')
            ->whereIn('ph.siswa_id', $this->idSiswaRombel($kelas['id']))
            ->where('ph.tanggal', $tanggal)
            ->orderBy('s.nama_lengkap')
            ->get(['ph.id', 'ph.siswa_id', 'ph.tanggal', 'ph.status', 'ph.keterangan', 's.nisn', 's.nama_lengkap'])
            ->map(static fn (stdClass $r): array => [
                'id' => self::teks($r->id),
                'siswa_id' => self::teks($r->siswa_id),
                'tanggal' => substr(self::teks($r->tanggal), 0, 10),
                'status' => self::teks($r->status),
                'keterangan' => self::teksAtauNull($r->keterangan),
                'nisn' => self::teksAtauNull($r->nisn),
                'nama_lengkap' => self::teks($r->nama_lengkap),
            ])->values()->all();

        return $this->ok('Presensi kelas', $data);
    }

    /** POST /wali/api/presensi {kelas_id, tanggal, data_absensi[]} — simpan/ubah presensi harian kelas. */
    public function simpanPresensi(Request $request): JsonResponse
    {
        $daftar = $request->input('data_absensi');
        if (self::teks($request->input('kelas_id')) === '' || self::teks($request->input('tanggal')) === '' || ! is_array($daftar)) {
            $this->gagal(400, 'kelas_id, tanggal, dan data_absensi wajib diisi');
        }
        if ($daftar === []) {
            $this->gagal(400, 'data_absensi tidak boleh kosong');
        }
        if (count($daftar) > self::MAKS_BARIS) {
            $this->gagal(400, 'Paling banyak '.self::MAKS_BARIS.' siswa per penyimpanan');
        }
        $kelas = $this->kelasMilik($request, $request->input('kelas_id'));
        $tanggal = $this->tanggal($request->input('tanggal'));
        $aktif = array_column($this->siswa($kelas['id'], true), 'id');

        /** @var User $user */
        $user = $request->user();
        $baris = [];
        foreach (array_values($daftar) as $item) {
            $siswaId = is_array($item) ? self::teks($item['siswa_id'] ?? null) : '';
            if (! in_array($siswaId, $aktif, true)) {
                $this->gagal(400, 'Siswa ID '.($siswaId !== '' ? $siswaId : '-').' tidak terdaftar di kelas ini');
            }
            /** @var array<string, mixed> $item */
            $status = strtolower(self::teks($item['status'] ?? null));
            if (! in_array($status, self::STATUS, true)) {
                $this->gagal(400, "Status presensi siswa ID {$siswaId} tidak valid");
            }
            $baris[$siswaId] = [
                'id' => (string) Str::uuid(),
                'siswa_id' => $siswaId,
                'tanggal' => $tanggal,
                'status' => $status,
                'keterangan' => self::teksAtauNull($item['keterangan'] ?? null),
                'dicatat_oleh' => $user->id,
            ];
        }

        DB::table('presensi_harian')->upsert(array_values($baris), ['siswa_id', 'tanggal'], ['status', 'keterangan', 'dicatat_oleh']);

        return $this->ok('Presensi kelas berhasil disimpan', ['jumlah' => count($baris)], 201);
    }

    /** GET /wali/api/presensi/rekap?kelas_id=&tanggal_mulai=&tanggal_akhir= — jumlah status presensi harian per siswa. */
    public function rekapPresensi(Request $request): JsonResponse
    {
        $kelas = $this->kelasMilik($request, $request->query('kelas_id'));
        [$mulai, $akhir] = $this->rentang($request, $kelas);

        $q = DB::table('presensi_harian as ph')
            ->whereIn('ph.siswa_id', $this->idSiswaRombel($kelas['id']))
            ->whereBetween('ph.tanggal', [$mulai, $akhir])
            ->groupBy('ph.siswa_id')
            ->select(['ph.siswa_id']);

        return $this->ok('Rekap presensi kelas', $this->gabungRekap($kelas['id'], $this->hitungStatus($q)));
    }

    /** GET /wali/api/presensi/rekap-mapel?kelas_id=&pengampu_id=&tanggal_mulai=&tanggal_akhir= — absensi dari guru mapel. */
    public function rekapMapel(Request $request): JsonResponse
    {
        $kelas = $this->kelasMilik($request, $request->query('kelas_id'));
        [$mulai, $akhir] = $this->rentang($request, $kelas);

        $q = DB::table('absensi_siswa as a')
            ->join('jadwal_mengajar as j', 'j.id', '=', 'a.jadwal_id')
            ->join('pengampu as p', 'p.id', '=', 'j.pengampu_id')
            ->where('p.kelas_tahun_ajaran_id', $kelas['id'])
            ->whereBetween('a.tanggal', [$mulai, $akhir])
            ->groupBy('a.siswa_id')
            ->select(['a.siswa_id']);
        $pengampuId = $request->query('pengampu_id');
        if (is_string($pengampuId) && $pengampuId !== '') {
            $q->where('p.id', Str::isUuid($pengampuId) ? $pengampuId : '00000000-0000-0000-0000-000000000000');
        }

        return $this->ok('Rekap absensi per mapel', $this->gabungRekap($kelas['id'], $this->hitungStatus($q)));
    }

    // ─── Rekap nilai final ────────────────────────────────────────────

    /** GET /wali/api/rekap-nilai?kelas_id=&pengampu_id= — nilai yang sudah diinput guru mapel (semua semester). */
    public function rekapNilai(Request $request): JsonResponse
    {
        $kelas = $this->kelasMilik($request, $request->query('kelas_id'));
        $namaMapel = [];
        foreach (DB::table('pengampu as p')->join('mata_pelajaran as m', 'm.id', '=', 'p.mapel_id')
            ->where('p.kelas_tahun_ajaran_id', $kelas['id'])->get(['p.id', 'm.nama_mapel']) as $p) {
            $namaMapel[self::teks($p->id)] = self::teks($p->nama_mapel);
        }
        $pilih = self::teks($request->query('pengampu_id'));
        $ids = $pilih !== '' ? array_values(array_intersect([$pilih], array_keys($namaMapel))) : array_keys($namaMapel);

        $bobot = [];
        foreach (DB::table('bobot_nilai')->whereIn('pengampu_id', $ids)->get() as $r) {
            $bobot[self::teks($r->pengampu_id).'|'.self::teks($r->semester)] = $r;
        }
        $konversi = [];
        foreach (DB::table('konversi_perilaku')->whereIn('pengampu_id', $ids)->get() as $r) {
            $konversi[self::teks($r->pengampu_id)][] = $r;
        }
        $harian = [];
        $rataHarian = DB::table('nilai_harian as nh')
            ->join('penilaian_harian as ph', 'ph.id', '=', 'nh.penilaian_harian_id')
            ->whereIn('ph.pengampu_id', $ids)
            ->whereNotNull('nh.nilai')
            ->groupBy('ph.pengampu_id', 'ph.semester', 'nh.siswa_id')
            ->get(['ph.pengampu_id', 'ph.semester', 'nh.siswa_id', DB::raw('AVG(nh.nilai) as rata_harian')]);
        foreach ($rataHarian as $r) {
            $harian[self::teks($r->pengampu_id).'|'.self::teks($r->semester).'|'.self::teks($r->siswa_id)] = $r;
        }

        $data = [];
        $nilai = DB::table('nilai_siswa as n')
            ->join('siswa as s', 's.id', '=', 'n.siswa_id')
            ->whereIn('n.pengampu_id', $ids)
            ->whereIn('n.siswa_id', $this->idSiswaRombel($kelas['id']))
            ->orderBy('s.nama_lengkap')->orderBy('n.semester')
            ->get(['n.*', 's.nisn', 's.nama_lengkap']);
        foreach ($nilai as $n) {
            $pid = self::teks($n->pengampu_id);
            $semester = self::teks($n->semester);
            $kRows = $konversi[$pid] ?? [];
            $peta = $this->penilai->petaKonversi($kRows);
            $h = $harian[$pid.'|'.$semester.'|'.self::teks($n->siswa_id)] ?? null;
            $predikat = self::teksAtauNull($n->predikat_perilaku);
            $data[] = [
                'id' => self::teks($n->id),
                'siswa_id' => self::teks($n->siswa_id),
                'nisn' => self::teksAtauNull($n->nisn),
                'nama_siswa' => self::teks($n->nama_lengkap),
                'pengampu_id' => $pid,
                'nama_mapel' => $namaMapel[$pid] ?? '',
                'semester' => $semester,
                'rata_harian' => $h !== null && is_numeric($h->rata_harian) ? round((float) $h->rata_harian, 2) : null,
                'tugas' => self::angka($n->tugas),
                'kuis' => self::angka($n->kuis),
                'uts' => self::angka($n->uts),
                'uas' => self::angka($n->uas),
                'praktik' => self::angka($n->praktik),
                'predikat_perilaku' => $predikat,
                'nilai_perilaku' => $predikat !== null && count($kRows) === 5 ? ($peta[$predikat] ?? null) : null,
                'nilai_akhir' => $this->penilai->hitungDariBaris($n, $h, $peta, $this->penilai->normalisasiBobot($bobot[$pid.'|'.$semester] ?? null)),
            ];
        }

        return $this->ok('Rekap nilai final', $data);
    }

    // ─── Refleksi ─────────────────────────────────────────────────────

    /** GET /wali/api/refleksi?kelas_id= */
    public function refleksi(Request $request): JsonResponse
    {
        $kelas = $this->kelasMilik($request, $request->query('kelas_id'));
        $data = DB::table('refleksi_wali_kelas')->where('kelas_tahun_ajaran_id', $kelas['id'])
            ->orderByDesc('tanggal')->get()
            ->map(static fn (stdClass $r): array => [
                'id' => self::teks($r->id),
                'tanggal' => substr(self::teks($r->tanggal), 0, 10),
                'capaian' => self::teksAtauNull($r->capaian),
                'tantangan' => self::teksAtauNull($r->tantangan),
                'rencana' => self::teksAtauNull($r->rencana),
            ])->values()->all();

        return $this->ok('Refleksi wali kelas', $data);
    }

    /** POST /wali/api/refleksi {kelas_id, tanggal, capaian, tantangan, rencana} */
    public function simpanRefleksi(Request $request): JsonResponse
    {
        $kelas = $this->kelasMilik($request, $request->input('kelas_id'));
        $tanggal = $this->tanggal($request->input('tanggal'));
        $isi = [];
        foreach (['capaian', 'tantangan', 'rencana'] as $k) {
            $isi[$k] = self::teksAtauNull($request->input($k));
        }
        if (array_filter($isi) === []) {
            $this->gagal(400, 'Isi minimal satu kolom refleksi');
        }

        /** @var User $user */
        $user = $request->user();
        $id = (string) Str::uuid();
        DB::table('refleksi_wali_kelas')->insert(['id' => $id, 'kelas_tahun_ajaran_id' => $kelas['id'], 'tanggal' => $tanggal, ...$isi, 'dibuat_oleh' => $user->id]);

        return $this->ok('Refleksi berhasil disimpan', ['id' => $id], 201);
    }

    // ─── Parenting ────────────────────────────────────────────────────

    /** GET /wali/api/parenting?kelas_id= */
    public function parenting(Request $request): JsonResponse
    {
        $kelas = $this->kelasMilik($request, $request->query('kelas_id'));
        $data = DB::table('catatan_parenting')->where('kelas_tahun_ajaran_id', $kelas['id'])
            ->orderByDesc('tanggal')->get()
            ->map(static fn (stdClass $r): array => [
                'id' => self::teks($r->id),
                'tanggal' => substr(self::teks($r->tanggal), 0, 10),
                'kehadiran_ortu' => is_numeric($r->kehadiran_ortu) ? (int) $r->kehadiran_ortu : 0,
                'agenda' => self::teks($r->agenda),
                'ringkasan' => self::teksAtauNull($r->ringkasan),
                'foto_url' => self::teks($r->dokumentasi_url) === '' ? null : '/wali/api/parenting/'.self::teks($r->id).'/dokumentasi',
            ])->values()->all();

        return $this->ok('Catatan parenting', $data);
    }

    /** POST /wali/api/parenting (multipart: kelas_id, tanggal, kehadiran_ortu, agenda, ringkasan, foto?) */
    public function simpanParenting(Request $request): JsonResponse
    {
        $kelas = $this->kelasMilik($request, $request->input('kelas_id'));
        $tanggal = $this->tanggal($request->input('tanggal'));
        $agenda = trim(self::teks($request->input('agenda')));
        if ($agenda === '') {
            $this->gagal(400, 'Agenda utama wajib diisi');
        }
        if (mb_strlen($agenda) > 255) {
            $this->gagal(400, 'Agenda paling banyak 255 karakter');
        }
        $hadir = self::teks($request->input('kehadiran_ortu', '0'));
        $hadir = $hadir === '' ? '0' : $hadir;
        if (preg_match('/^\d{1,4}$/', $hadir) !== 1) {
            $this->gagal(400, 'Kehadiran orang tua harus angka 0 atau lebih');
        }
        $foto = $this->berkasOpsional($request, 'foto', self::DOKUMENTASI, self::MAKS_BERKAS, 'Dokumentasi harus JPG, PNG, WEBP, atau PDF maksimal 20 MB');

        /** @var User $user */
        $user = $request->user();
        $id = (string) Str::uuid();
        DB::table('catatan_parenting')->insert([
            'id' => $id,
            'kelas_tahun_ajaran_id' => $kelas['id'],
            'tanggal' => $tanggal,
            'kehadiran_ortu' => (int) $hadir,
            'agenda' => $agenda,
            'ringkasan' => self::teksAtauNull($request->input('ringkasan')),
            'dokumentasi_url' => $foto === null ? null : $this->simpanBerkas($foto, 'parenting', self::DOKUMENTASI),
            'dibuat_oleh' => $user->id,
        ]);

        return $this->ok('Laporan parenting berhasil disimpan', ['id' => $id], 201);
    }

    /** GET /wali/api/parenting/{id}/dokumentasi */
    public function dokumentasiParenting(Request $request, string $id): StreamedResponse
    {
        $r = $this->barisKelas($request, 'catatan_parenting', $id);
        $path = self::teks($r->dokumentasi_url);

        return $this->kirimBerkas($request, $path, null, $this->mimeDari($path));
    }

    // ─── Kebersihan kelas ─────────────────────────────────────────────

    /** GET /wali/api/kebersihan?kelas_id= */
    public function kebersihan(Request $request): JsonResponse
    {
        $kelas = $this->kelasMilik($request, $request->query('kelas_id'));
        $data = DB::table('kebersihan_kelas')->where('kelas_tahun_ajaran_id', $kelas['id'])
            ->orderByDesc('tanggal')->get()
            ->map(static function (stdClass $r): array {
                $penilaian = [];
                foreach (self::ASPEK as $label => $kolom) {
                    $nilai = self::teksAtauNull($r->{$kolom});
                    if ($nilai !== null) {
                        $penilaian[$label] = $nilai;
                    }
                }

                return [
                    'id' => self::teks($r->id),
                    'tanggal' => substr(self::teks($r->tanggal), 0, 10),
                    'penilaian' => $penilaian,
                    'catatan' => self::teksAtauNull($r->catatan),
                    'foto_url' => self::teks($r->foto_url) === '' ? null : '/wali/api/kebersihan/'.self::teks($r->id).'/foto',
                ];
            })->values()->all();

        return $this->ok('Kebersihan kelas', $data);
    }

    /** POST /wali/api/kebersihan (multipart: kelas_id, tanggal, penilaian (JSON {aspek: nilai}), catatan, foto?) */
    public function simpanKebersihan(Request $request): JsonResponse
    {
        $kelas = $this->kelasMilik($request, $request->input('kelas_id'));
        $tanggal = $this->tanggal($request->input('tanggal'));
        $penilaian = json_decode(self::teks($request->input('penilaian')), true);
        $kolom = [];
        foreach (is_array($penilaian) ? $penilaian : [] as $aspek => $nilai) {
            if (! isset(self::ASPEK[$aspek])) {
                $this->gagal(400, "Aspek {$aspek} tidak dikenal");
            }
            if (! in_array($nilai, self::NILAI_KEBERSIHAN, true)) {
                $this->gagal(400, "Nilai {$aspek} harus salah satu dari ".implode(', ', self::NILAI_KEBERSIHAN));
            }
            $kolom[self::ASPEK[$aspek]] = $nilai;
        }
        if ($kolom === []) {
            $this->gagal(400, 'Isi minimal satu aspek penilaian');
        }
        $foto = $this->berkasOpsional($request, 'foto', self::FOTO, self::MAKS_BERKAS, 'Dokumentasi harus berupa gambar JPG, PNG, atau WEBP maksimal 20 MB');

        /** @var User $user */
        $user = $request->user();
        $id = (string) Str::uuid();
        DB::table('kebersihan_kelas')->insert([
            'id' => $id,
            'kelas_tahun_ajaran_id' => $kelas['id'],
            'tanggal' => $tanggal,
            ...$kolom,
            'catatan' => self::teksAtauNull($request->input('catatan')),
            'foto_url' => $foto === null ? null : $this->simpanBerkas($foto, 'kebersihan', self::FOTO),
            'dinilai_oleh' => $user->id,
        ]);

        return $this->ok('Data kebersihan kelas berhasil disimpan', ['id' => $id], 201);
    }

    /** GET /wali/api/kebersihan/{id}/foto */
    public function fotoKebersihan(Request $request, string $id): StreamedResponse
    {
        $r = $this->barisKelas($request, 'kebersihan_kelas', $id);
        $path = self::teks($r->foto_url);

        return $this->kirimBerkas($request, $path, null, $this->mimeDari($path));
    }

    // ─── Bantuan ──────────────────────────────────────────────────────

    private function queryKelas(Request $request): Builder
    {
        /** @var User $user */
        $user = $request->user();

        return DB::table('kelas_tahun_ajaran as kta')
            ->join('kelas as k', 'k.id', '=', 'kta.kelas_id')
            ->join('tahun_ajaran as ta', 'ta.id', '=', 'kta.tahun_ajaran_id')
            // Rute `pimpinan.*` (Kepala Sekolah/Waka) hanya membaca rekap, untuk semua kelas.
            ->when($user->guru_id !== null && ! $request->routeIs('pimpinan.*'), static fn (Builder $q): Builder => $q->where('kta.wali_kelas_guru_id', $user->guru_id))
            ->select(['kta.id', 'k.id as kelas_id', 'k.nama_kelas', 'k.tingkat', 'ta.id as tahun_ajaran_id', 'ta.tanggal_mulai', 'ta.tanggal_selesai']);
    }

    /**
     * @return array{id: string, kelas_id: string, nama_kelas: string, tingkat: string, tahun_ajaran_id: string, tanggal_mulai: string|null, tanggal_selesai: string|null}
     */
    private function bentukKelas(stdClass $r): array
    {
        return [
            'id' => self::teks($r->id),
            'kelas_id' => self::teks($r->kelas_id),
            'nama_kelas' => self::teks($r->nama_kelas),
            'tingkat' => self::teks($r->tingkat),
            'tahun_ajaran_id' => self::teks($r->tahun_ajaran_id),
            'tanggal_mulai' => self::teksAtauNull($r->tanggal_mulai),
            'tanggal_selesai' => self::teksAtauNull($r->tanggal_selesai),
        ];
    }

    /**
     * @return array{id: string, kelas_id: string, nama_kelas: string, tingkat: string, tahun_ajaran_id: string, tanggal_mulai: string|null, tanggal_selesai: string|null}
     */
    private function kelasMilik(Request $request, mixed $id): array
    {
        if (! is_string($id) || $id === '') {
            $this->gagal(400, 'kelas_id wajib diisi');
        }
        $r = Str::isUuid($id) ? $this->queryKelas($request)->where('kta.id', $id)->first() : null;
        if ($r === null) {
            $this->gagal(404, 'Kelas tidak ditemukan');
        }

        return $this->bentukKelas($r);
    }

    /** Baris tabel ber-kelas_tahun_ajaran_id milik wali; lainnya 404. */
    private function barisKelas(Request $request, string $tabel, string $id): stdClass
    {
        $r = Str::isUuid($id) ? DB::table($tabel)->where('id', $id)->first() : null;
        if ($r !== null && $this->queryKelas($request)->where('kta.id', $r->kelas_tahun_ajaran_id)->exists()) {
            return $r;
        }
        $this->gagal(404, 'Data tidak ditemukan');
    }

    /**
     * @return list<array{id: string, nisn: string|null, nama_lengkap: string, status: string}>
     */
    private function siswa(string $rombelId, bool $hanyaAktif): array
    {
        return array_values(DB::table('siswa_kelas_tahun_ajaran as skta')
            ->join('siswa as s', 's.id', '=', 'skta.siswa_id')
            ->where('skta.kelas_tahun_ajaran_id', $rombelId)
            ->when($hanyaAktif, static fn (Builder $q): Builder => $q->where('skta.status', 'aktif'))
            ->orderBy('s.nama_lengkap')
            ->get(['s.id', 's.nisn', 's.nama_lengkap', 'skta.status'])
            ->map(static fn (stdClass $r): array => [
                'id' => self::teks($r->id),
                'nisn' => self::teksAtauNull($r->nisn),
                'nama_lengkap' => self::teks($r->nama_lengkap),
                'status' => self::teks($r->status),
            ])->all());
    }

    private function idSiswaRombel(string $rombelId): Builder
    {
        return DB::table('siswa_kelas_tahun_ajaran')->where('kelas_tahun_ajaran_id', $rombelId)->select('siswa_id');
    }

    /**
     * Rentang tanggal rekap: filter pengguna, dibatasi tahun ajaran rombel.
     *
     * @param  array{tanggal_mulai: string|null, tanggal_selesai: string|null}  $kelas
     * @return array{string, string}
     */
    private function rentang(Request $request, array $kelas): array
    {
        $mulai = $this->tanggalOpsional($request, 'tanggal_mulai') ?? substr((string) $kelas['tanggal_mulai'], 0, 10);
        $akhir = $this->tanggalOpsional($request, 'tanggal_akhir') ?? substr((string) $kelas['tanggal_selesai'], 0, 10);

        return [$mulai !== '' ? $mulai : '1900-01-01', $akhir !== '' ? $akhir : '9999-12-31'];
    }

    /**
     * Jumlah tiap status per siswa. Kolom `status` hanya ada di tabel absensi (presensi_harian/absensi_siswa).
     *
     * @return array<string, stdClass>
     */
    private function hitungStatus(Builder $q): array
    {
        $q->selectRaw('COUNT(*) as total')
            ->selectRaw("COUNT(*) FILTER (WHERE status = 'hadir') as hadir")
            ->selectRaw("COUNT(*) FILTER (WHERE status = 'izin') as izin")
            ->selectRaw("COUNT(*) FILTER (WHERE status = 'sakit') as sakit")
            ->selectRaw("COUNT(*) FILTER (WHERE status = 'alpa') as alpa")
            ->selectRaw("COUNT(*) FILTER (WHERE status = 'terlambat') as terlambat");

        /** @var array<string, stdClass> */
        return $q->get()->keyBy('siswa_id')->all();
    }

    /**
     * Semua siswa rombel (yang punya catatan atau masih aktif) dengan jumlah tiap status dan persen hadir.
     *
     * @param  array<string, stdClass>  $hitung
     * @return list<array<string, int|string|null>>
     */
    private function gabungRekap(string $rombelId, array $hitung): array
    {
        $hasil = [];
        foreach ($this->siswa($rombelId, false) as $s) {
            $h = $hitung[$s['id']] ?? null;
            if ($h === null && $s['status'] !== 'aktif') {
                continue;
            }
            $baris = ['siswa_id' => $s['id'], 'nisn' => $s['nisn'], 'nama_lengkap' => $s['nama_lengkap']];
            foreach ([...self::STATUS, 'total'] as $k) {
                $baris[$k] = $h === null ? 0 : (int) self::teks($h->{$k});
            }
            $baris['persen_hadir'] = $baris['total'] > 0 ? (int) round($baris['hadir'] / $baris['total'] * 100) : 0;
            $hasil[] = $baris;
        }

        return $hasil;
    }

    private static function angka(mixed $nilai): ?float
    {
        return is_numeric($nilai) ? (float) $nilai : null;
    }

    private function mimeDari(string $path): string
    {
        return match (strtolower(pathinfo($path, PATHINFO_EXTENSION))) {
            'pdf' => 'application/pdf',
            'png' => 'image/png',
            'webp' => 'image/webp',
            default => 'image/jpeg',
        };
    }
}
