<?php

namespace App\Http\Controllers\Vocational;

use App\Http\Controllers\Concerns\ApiJson;
use App\Http\Controllers\Concerns\DataRombel;
use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use stdClass;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

/**
 * API JSON PKL `/vokasi/api/*` — aturan sama dengan `/api/vocational/pkl/*` sistem lama,
 * disesuaikan dengan skema PDM v2:
 *
 * - "Lokasi PKL" = `penempatan_pkl` + `perusahaan_pkl` (perusahaan dicari/dibuat dari nama + alamat).
 * - Tahun ajaran penempatan dan nilai diturunkan dari rombel yang dipilih.
 * - Perpindahan bersifat permanen (K-21): tidak ada ubah/hapus, dicatat dalam satu transaksi.
 */
final class PklApiController extends Controller
{
    use ApiJson;
    use DataRombel;

    public const PENYETUJU = ['koordinator_pkl', 'waka_humas', 'kepala_sekolah'];

    public const BOBOT_DEFAULT = ['praktik' => 50.0, 'sikap' => 30.0, 'laporan' => 20.0];

    private const FOTO = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];

    private const DOKUMEN = ['application/pdf' => 'pdf', 'image/jpeg' => 'jpg'];

    private const MAKS_FOTO = 5 * 1024 * 1024;

    private const MAKS_BARIS = 200;

    // ─── Lokasi (penempatan) ──────────────────────────────────────────

    /** GET /vokasi/api/pkl/lokasi?tahun_ajaran_id=&siswa_id= */
    public function lokasi(Request $request): JsonResponse
    {
        $q = $this->queryLokasi();
        $siswaId = self::teks($request->query('siswa_id'));
        if ($siswaId !== '') {
            $q->where('p.siswa_id', Str::isUuid($siswaId) ? $siswaId : null);
        }
        if (self::teks($request->query('tahun_ajaran_id')) !== '' || $siswaId === '') {
            $q->where('p.tahun_ajaran_id', $this->tahunAjaran($request->query('tahun_ajaran_id'))->id);
        }

        return $this->ok('Lokasi PKL', $q->orderByDesc('p.tanggal_mulai')->orderBy('s.nama_lengkap')->get()->map(self::petaLokasi(...))->values()->all());
    }

    /** POST /vokasi/api/pkl/lokasi (multipart) */
    public function simpanLokasi(Request $request): JsonResponse
    {
        $isi = $this->isiLokasi($request);
        $foto = $this->berkasOpsional($request, 'foto', self::FOTO, self::MAKS_FOTO, 'Foto harus JPG, PNG, atau WEBP maksimal 5 MB');
        $path = $foto === null ? null : $this->simpanBerkas($foto, 'pkl/foto', self::FOTO);

        $id = (string) Str::uuid();
        DB::table('penempatan_pkl')->insert([...$isi, 'id' => $id, 'foto_url' => $path, 'status' => 'aktif']);

        return $this->ok('Lokasi PKL berhasil disimpan', ['id' => $id], 201);
    }

    /** POST /vokasi/api/pkl/lokasi/{id} (multipart, ubah) */
    public function ubahLokasi(Request $request, string $id): JsonResponse
    {
        $lama = $this->baris('penempatan_pkl', $id, 'Data lokasi PKL tidak ditemukan');
        if ($this->sudahDipindahkan($id)) {
            $this->gagal(409, 'Lokasi PKL yang sudah dipindahkan tidak bisa diubah');
        }
        $isi = $this->isiLokasi($request);
        if ($isi['siswa_id'] !== $lama->siswa_id && $this->tercatatDiPerpindahan($id)) {
            $this->gagal(409, 'Siswa pada lokasi yang tercatat di perpindahan tidak bisa diganti');
        }
        $foto = $this->berkasOpsional($request, 'foto', self::FOTO, self::MAKS_FOTO, 'Foto harus JPG, PNG, atau WEBP maksimal 5 MB');
        if ($foto !== null) {
            $isi['foto_url'] = $this->simpanBerkas($foto, 'pkl/foto', self::FOTO);
        }

        DB::table('penempatan_pkl')->where('id', $id)->update($isi);
        if ($foto !== null) {
            $this->hapusBerkas(self::teksAtauNull($lama->foto_url));
        }

        return $this->ok('Lokasi PKL berhasil diperbarui', ['id' => $id]);
    }

    /** DELETE /vokasi/api/pkl/lokasi/{id} */
    public function hapusLokasi(string $id): JsonResponse
    {
        $r = $this->baris('penempatan_pkl', $id, 'Data lokasi PKL tidak ditemukan');
        if ($this->tercatatDiPerpindahan($id)) {
            $this->gagal(409, 'Lokasi PKL ini sudah tercatat di riwayat perpindahan dan tidak bisa dihapus');
        }
        if (DB::table('laporan_progres_pkl')->where('penempatan_id', $id)->exists()) {
            $this->gagal(409, 'Lokasi PKL ini sudah memiliki laporan progres dan tidak bisa dihapus');
        }
        DB::table('penempatan_pkl')->where('id', $id)->delete();
        $this->hapusBerkas(self::teksAtauNull($r->foto_url));

        return $this->ok('Lokasi PKL berhasil dihapus', null);
    }

    /** GET /vokasi/api/pkl/lokasi/{id}/foto?unduh=1 */
    public function fotoLokasi(Request $request, string $id): StreamedResponse
    {
        $r = $this->baris('penempatan_pkl', $id, 'Data lokasi PKL tidak ditemukan');

        return $this->kirimBerkas($request, self::teksAtauNull($r->foto_url), null, null);
    }

    // ─── Perpindahan (K-21, permanen) ─────────────────────────────────

    /** GET /vokasi/api/pkl/perpindahan?tahun_ajaran_id=&siswa_id= */
    public function perpindahan(Request $request): JsonResponse
    {
        $q = $this->queryPerpindahan();
        $siswaId = self::teks($request->query('siswa_id'));
        if ($siswaId !== '') {
            $q->where('pa.siswa_id', Str::isUuid($siswaId) ? $siswaId : null);
        }
        if (self::teks($request->query('tahun_ajaran_id')) !== '' || $siswaId === '') {
            $q->where('pa.tahun_ajaran_id', $this->tahunAjaran($request->query('tahun_ajaran_id'))->id);
        }

        return $this->ok('Perpindahan PKL', $q->orderByDesc('pp.tanggal_pindah')->orderByDesc('pp.dicatat_pada')->get()->map(self::petaPerpindahan(...))->values()->all());
    }

    /** POST /vokasi/api/pkl/perpindahan (multipart) */
    public function simpanPerpindahan(Request $request): JsonResponse
    {
        $asalId = self::teks($request->input('lokasi_asal_id'));
        if ($asalId === '') {
            $this->gagal(400, 'Lokasi asal wajib dipilih');
        }
        $asal = $this->baris('penempatan_pkl', $asalId, 'Lokasi asal tidak ditemukan');
        $namaAsal = self::teks(DB::table('perusahaan_pkl')->where('id', $asal->perusahaan_id)->value('nama'));
        $nama = $this->teksWajib($request->input('nama_perusahaan'), 'Lokasi tujuan wajib diisi', 150, 'Nama perusahaan');
        if (mb_strtolower($nama) === mb_strtolower($namaAsal)) {
            $this->gagal(400, 'Lokasi tujuan tidak boleh sama dengan lokasi asal');
        }
        $posisi = $this->teksWajib($request->input('posisi'), 'Posisi baru wajib diisi', 150, 'Posisi');
        $alamat = $this->teksWajib($request->input('alamat'), 'Alamat perusahaan tujuan wajib diisi', 1000, 'Alamat');
        $tanggal = $this->tanggal($request->input('tanggal_pindah'), 'Tanggal pindah');
        $mulaiAsal = substr(self::teks($asal->tanggal_mulai), 0, 10);
        if ($tanggal < $mulaiAsal) {
            $this->gagal(400, "Tanggal pindah tidak boleh sebelum tanggal mulai lokasi asal ({$mulaiAsal})");
        }
        $penyetuju = self::teks($request->input('disetujui_oleh'));
        if (! in_array($penyetuju, self::PENYETUJU, true)) {
            $this->gagal(400, 'Pihak penyetuju harus Koordinator PKL, Waka Humas, atau Kepala Sekolah');
        }
        $alasan = $this->teksWajib($request->input('alasan'), 'Alasan perpindahan wajib diisi', 2000, 'Alasan');
        $pembimbing = $this->teksOpsional($request->input('pembimbing_industri'), 150, 'Pembimbing industri');
        $kontak = $this->teksOpsional($request->input('kontak_pembimbing'), 100, 'Kontak pembimbing');
        $dokumen = $this->berkasOpsional($request, 'dokumen', self::DOKUMEN, self::MAKS_FOTO, 'Dokumen pendukung harus PDF atau JPG maksimal 5 MB');
        $pathDokumen = $dokumen === null ? null : $this->simpanBerkas($dokumen, 'pkl/perpindahan', self::DOKUMEN);

        /** @var User $user */
        $user = $request->user();
        try {
            $id = DB::transaction(function () use ($asal, $nama, $alamat, $posisi, $pembimbing, $kontak, $tanggal, $penyetuju, $alasan, $pathDokumen, $user): string {
                DB::table('penempatan_pkl')->where('id', $asal->id)->lockForUpdate()->first();
                if ($this->sudahDipindahkan(self::teks($asal->id))) {
                    $this->gagal(409, 'Lokasi asal sudah pernah dipindahkan. Pilih lokasi PKL siswa yang sedang aktif');
                }
                $tujuanId = (string) Str::uuid();
                DB::table('penempatan_pkl')->insert([
                    'id' => $tujuanId,
                    'siswa_id' => $asal->siswa_id,
                    'perusahaan_id' => $this->perusahaan($nama, $alamat),
                    'tahun_ajaran_id' => $asal->tahun_ajaran_id,
                    'posisi' => $posisi,
                    'pembimbing_industri' => $pembimbing,
                    'kontak_pembimbing' => $kontak,
                    'tanggal_mulai' => $tanggal,
                    'estimasi_selesai' => $asal->estimasi_selesai,
                    'status' => 'aktif',
                ]);
                DB::table('penempatan_pkl')->where('id', $asal->id)->update(['status' => 'dipindahkan', 'tanggal_berakhir' => $tanggal]);
                $urutan = DB::table('perpindahan_pkl as pp')
                    ->join('penempatan_pkl as pa', 'pa.id', '=', 'pp.penempatan_asal_id')
                    ->where('pa.siswa_id', $asal->siswa_id)
                    ->count() + 1;
                $id = (string) Str::uuid();
                DB::table('perpindahan_pkl')->insert([
                    'id' => $id,
                    'penempatan_asal_id' => $asal->id,
                    'penempatan_tujuan_id' => $tujuanId,
                    'urutan' => $urutan,
                    'tanggal_pindah' => $tanggal,
                    'alasan' => $alasan,
                    'disetujui_oleh' => $penyetuju,
                    'dokumen_pendukung' => $pathDokumen,
                    'dicatat_oleh' => $user->id,
                    'dicatat_pada' => now(),
                ]);

                return $id;
            });
        } catch (Throwable $e) {
            $this->hapusBerkas($pathDokumen);
            throw $e;
        }

        return $this->ok('Perpindahan lokasi PKL dicatat', ['id' => $id], 201);
    }

    /** GET /vokasi/api/pkl/perpindahan/{id}/dokumen?unduh=1 */
    public function dokumenPerpindahan(Request $request, string $id): StreamedResponse
    {
        $r = $this->baris('perpindahan_pkl', $id, 'Data perpindahan tidak ditemukan');

        return $this->kirimBerkas($request, self::teksAtauNull($r->dokumen_pendukung), null, null);
    }

    // ─── Progres mingguan ─────────────────────────────────────────────

    /** GET /vokasi/api/pkl/progres?tahun_ajaran_id=&kelas_id= */
    public function progres(Request $request): JsonResponse
    {
        $ta = $this->tahunAjaran($request->query('tahun_ajaran_id'));
        $q = DB::table('laporan_progres_pkl as lp')
            ->join('penempatan_pkl as p', 'p.id', '=', 'lp.penempatan_id')
            ->join('siswa as s', 's.id', '=', 'p.siswa_id')
            ->join('perusahaan_pkl as pr', 'pr.id', '=', 'p.perusahaan_id')
            ->leftJoinSub($this->kelasSiswa(), 'ks', self::padaKelas('p'))
            ->where('p.tahun_ajaran_id', $ta->id);
        $kelasId = self::teks($request->query('kelas_id'));
        if ($kelasId !== '') {
            $q->where('ks.kelas_id', $this->rombel($kelasId)->id);
        }
        $data = $q->orderBy('s.nama_lengkap')->orderBy('lp.minggu_ke')
            ->get(['lp.id', 'lp.penempatan_id', 'p.siswa_id', 's.nama_lengkap', 's.nisn', 'ks.kelas_id', 'ks.nama_kelas', 'pr.nama as nama_perusahaan', 'lp.minggu_ke', 'lp.deskripsi'])
            ->map(static fn (stdClass $r): array => [
                'id' => self::teks($r->id),
                'penempatan_id' => self::teks($r->penempatan_id),
                'siswa_id' => self::teks($r->siswa_id),
                'nama_siswa' => self::teks($r->nama_lengkap),
                'nisn' => self::teksAtauNull($r->nisn),
                'kelas_id' => self::teksAtauNull($r->kelas_id),
                'nama_kelas' => self::teksAtauNull($r->nama_kelas),
                'nama_perusahaan' => self::teks($r->nama_perusahaan),
                'minggu_ke' => (int) self::teks($r->minggu_ke),
                'deskripsi' => self::teks($r->deskripsi),
            ])->values()->all();

        return $this->ok('Progres PKL', $data);
    }

    /** POST /vokasi/api/pkl/progres {kelas_id, siswa_id, minggu_ke, deskripsi} */
    public function simpanProgres(Request $request): JsonResponse
    {
        [$penempatan, $minggu, $deskripsi] = $this->isiProgres($request, null);
        $id = (string) Str::uuid();
        DB::table('laporan_progres_pkl')->insert(['id' => $id, 'penempatan_id' => $penempatan, 'minggu_ke' => $minggu, 'deskripsi' => $deskripsi, 'created_at' => now()]);

        return $this->ok('Progres PKL berhasil disimpan', ['id' => $id], 201);
    }

    /** PUT /vokasi/api/pkl/progres/{id} */
    public function ubahProgres(Request $request, string $id): JsonResponse
    {
        $this->baris('laporan_progres_pkl', $id, 'Data progres PKL tidak ditemukan');
        [$penempatan, $minggu, $deskripsi] = $this->isiProgres($request, $id);
        DB::table('laporan_progres_pkl')->where('id', $id)->update(['penempatan_id' => $penempatan, 'minggu_ke' => $minggu, 'deskripsi' => $deskripsi]);

        return $this->ok('Progres PKL berhasil diperbarui', ['id' => $id]);
    }

    /** DELETE /vokasi/api/pkl/progres/{id} */
    public function hapusProgres(string $id): JsonResponse
    {
        $this->baris('laporan_progres_pkl', $id, 'Data progres PKL tidak ditemukan');
        DB::table('laporan_progres_pkl')->where('id', $id)->delete();

        return $this->ok('Progres PKL berhasil dihapus', null);
    }

    // ─── Nilai ────────────────────────────────────────────────────────

    /** GET /vokasi/api/pkl/nilai?kelas_id= — bobot tahun ajaran rombel + siswa aktif beserta nilainya. */
    public function nilai(Request $request): JsonResponse
    {
        $rombel = $this->rombel($request->query('kelas_id'));
        $bobot = $this->bobot(self::teks($rombel->tahun_ajaran_id));
        $tersimpan = DB::table('nilai_pkl')
            ->where('tahun_ajaran_id', $rombel->tahun_ajaran_id)
            ->whereIn('siswa_id', array_column($this->siswaAktif(self::teks($rombel->id)), 'id'))
            ->get()->keyBy('siswa_id');

        $siswa = array_map(static function (array $s) use ($tersimpan, $bobot, $rombel): array {
            $n = $tersimpan->get($s['id']);
            $akhir = $n instanceof stdClass ? self::akhir($n, $bobot) : null;

            return [
                'id' => $n instanceof stdClass ? self::teks($n->id) : null,
                'siswa_id' => $s['id'],
                'nama_siswa' => $s['nama_lengkap'],
                'nisn' => $s['nisn'],
                'kelas_id' => self::teks($rombel->id),
                'nama_kelas' => self::teks($rombel->nama_kelas),
                'nilai_praktik' => $n instanceof stdClass ? self::angka($n->nilai_praktik) : null,
                'nilai_sikap' => $n instanceof stdClass ? self::angka($n->nilai_sikap) : null,
                'nilai_laporan' => $n instanceof stdClass ? self::angka($n->nilai_laporan) : null,
                'nilai_akhir' => $akhir,
                'predikat' => $akhir === null ? null : self::predikat($akhir),
                'catatan' => $n instanceof stdClass ? self::teksAtauNull($n->catatan) : null,
            ];
        }, $this->siswaAktif(self::teks($rombel->id)));

        return $this->ok('Nilai PKL', ['bobot' => $bobot, 'siswa' => $siswa]);
    }

    /** POST /vokasi/api/pkl/nilai {kelas_id, bobot{praktik,sikap,laporan}, data_nilai[]} */
    public function simpanNilai(Request $request): JsonResponse
    {
        $rombel = $this->rombel($request->input('kelas_id'));
        $daftar = $request->input('data_nilai');
        if (! is_array($daftar) || $daftar === []) {
            $this->gagal(400, 'kelas_id dan data_nilai wajib diisi');
        }
        if (count($daftar) > self::MAKS_BARIS) {
            $this->gagal(400, 'Paling banyak '.self::MAKS_BARIS.' siswa per penyimpanan');
        }
        $b = $request->input('bobot');
        $b = is_array($b) ? $b : [];
        $bobot = [];
        foreach (array_keys(self::BOBOT_DEFAULT) as $k) {
            $bobot[$k] = $this->nilai100($b[$k] ?? null, 'Bobot harus angka 0 sampai 100');
        }
        if (abs(array_sum($bobot) - 100) > 0.001) {
            $this->gagal(400, 'Total bobot praktik, sikap, dan laporan harus 100%');
        }

        $baris = [];
        foreach (array_values($daftar) as $i => $item) {
            /** @var array<string, mixed> $item */
            $item = is_array($item) ? $item : [];
            $awalan = 'Baris '.($i + 1).': ';
            $siswaId = $this->siswaDiRombel(self::teks($rombel->id), $item['siswa_id'] ?? null, $awalan);
            $pesan = $awalan.'nilai harus angka 0 sampai 100';
            $baris[$siswaId] = [
                'nilai_praktik' => $this->nilai100($item['nilai_praktik'] ?? null, $pesan),
                'nilai_sikap' => $this->nilai100($item['nilai_sikap'] ?? null, $pesan),
                'nilai_laporan' => $this->nilai100($item['nilai_laporan'] ?? null, $pesan),
                'catatan' => $this->teksOpsional($item['catatan'] ?? null, 1000, 'Catatan'),
            ];
        }

        /** @var User $user */
        $user = $request->user();
        $ta = self::teks($rombel->tahun_ajaran_id);
        DB::transaction(static function () use ($ta, $bobot, $baris, $user): void {
            DB::table('pengaturan_pkl')->upsert(
                [['tahun_ajaran_id' => $ta, 'bobot_praktik' => $bobot['praktik'], 'bobot_sikap' => $bobot['sikap'], 'bobot_laporan' => $bobot['laporan']]],
                ['tahun_ajaran_id'],
                ['bobot_praktik', 'bobot_sikap', 'bobot_laporan'],
            );
            $rows = [];
            foreach ($baris as $siswaId => $n) {
                $rows[] = ['id' => (string) Str::uuid(), 'siswa_id' => $siswaId, 'tahun_ajaran_id' => $ta, 'dinilai_oleh' => $user->id, ...$n];
            }
            DB::table('nilai_pkl')->upsert($rows, ['siswa_id', 'tahun_ajaran_id'], ['nilai_praktik', 'nilai_sikap', 'nilai_laporan', 'catatan', 'dinilai_oleh']);
        });

        return $this->ok('Nilai PKL berhasil disimpan', ['jumlah' => count($baris)]);
    }

    // ─── Bantuan ──────────────────────────────────────────────────────

    public static function predikat(float $nilai): string
    {
        return match (true) {
            $nilai >= 90 => 'Sangat Baik',
            $nilai >= 80 => 'Baik',
            $nilai >= 70 => 'Cukup',
            default => 'Perlu Bimbingan',
        };
    }

    /** @param array{praktik: float, sikap: float, laporan: float, tersimpan?: bool} $bobot */
    public static function akhir(stdClass $n, array $bobot): float
    {
        return round(((self::angka($n->nilai_praktik) ?? 0) * $bobot['praktik']
            + (self::angka($n->nilai_sikap) ?? 0) * $bobot['sikap']
            + (self::angka($n->nilai_laporan) ?? 0) * $bobot['laporan']) / 100, 2);
    }

    /** @return array{praktik: float, sikap: float, laporan: float, tersimpan: bool} */
    public static function bobot(string $tahunAjaranId): array
    {
        $r = DB::table('pengaturan_pkl')->where('tahun_ajaran_id', $tahunAjaranId)->first();

        return $r === null ? [...self::BOBOT_DEFAULT, 'tersimpan' => false] : [
            'praktik' => (float) self::teks($r->bobot_praktik),
            'sikap' => (float) self::teks($r->bobot_sikap),
            'laporan' => (float) self::teks($r->bobot_laporan),
            'tersimpan' => true,
        ];
    }

    /** Status lokasi seperti `statusLokasi` lama: dipindahkan / selesai / aktif. */
    public static function status(bool $dipindahkan, string $status, ?string $estimasi): string
    {
        return match (true) {
            $dipindahkan || $status === 'dipindahkan' => 'dipindahkan',
            $status === 'selesai' || ($estimasi !== null && $estimasi < now()->toDateString()) => 'selesai',
            default => 'aktif',
        };
    }

    /** Query penempatan lengkap dengan perusahaan, siswa, kelas, dan penanda perpindahan. */
    public function queryLokasi(): Builder
    {
        return DB::table('penempatan_pkl as p')
            ->join('siswa as s', 's.id', '=', 'p.siswa_id')
            ->join('perusahaan_pkl as pr', 'pr.id', '=', 'p.perusahaan_id')
            ->leftJoinSub($this->kelasSiswa(), 'ks', self::padaKelas('p'))
            ->select([
                'p.id', 'p.siswa_id', 's.nama_lengkap', 's.nisn', 'ks.kelas_id', 'ks.nama_kelas', 'p.tahun_ajaran_id',
                'p.perusahaan_id', 'pr.nama as nama_perusahaan', 'pr.alamat', 'p.posisi', 'p.deskripsi_pekerjaan',
                'p.pembimbing_industri', 'p.kontak_pembimbing', 'p.tanggal_mulai', 'p.estimasi_selesai', 'p.tanggal_berakhir',
                'p.foto_url', 'p.status',
            ])
            ->selectRaw('EXISTS (SELECT 1 FROM perpindahan_pkl x WHERE x.penempatan_asal_id = p.id) AS dipindahkan')
            ->selectRaw('EXISTS (SELECT 1 FROM perpindahan_pkl x WHERE x.penempatan_asal_id = p.id OR x.penempatan_tujuan_id = p.id) AS terkunci')
            ->selectRaw('(SELECT COUNT(*) FROM perpindahan_pkl x JOIN penempatan_pkl y ON y.id = x.penempatan_asal_id WHERE y.siswa_id = p.siswa_id AND y.tahun_ajaran_id = p.tahun_ajaran_id) AS jumlah_pindah');
    }

    /** @return array<string, mixed> */
    public static function petaLokasi(stdClass $r): array
    {
        $estimasi = self::teksAtauNull($r->estimasi_selesai);

        return [
            'id' => self::teks($r->id),
            'siswa_id' => self::teks($r->siswa_id),
            'nama_siswa' => self::teks($r->nama_lengkap),
            'nisn' => self::teksAtauNull($r->nisn),
            'kelas_id' => self::teksAtauNull($r->kelas_id),
            'nama_kelas' => self::teksAtauNull($r->nama_kelas),
            'tahun_ajaran_id' => self::teks($r->tahun_ajaran_id),
            'perusahaan_id' => self::teks($r->perusahaan_id),
            'nama_perusahaan' => self::teks($r->nama_perusahaan),
            'alamat' => self::teksAtauNull($r->alamat),
            'posisi' => self::teksAtauNull($r->posisi),
            'deskripsi_pekerjaan' => self::teksAtauNull($r->deskripsi_pekerjaan),
            'pembimbing_industri' => self::teksAtauNull($r->pembimbing_industri),
            'kontak_pembimbing' => self::teksAtauNull($r->kontak_pembimbing),
            'tanggal' => substr(self::teks($r->tanggal_mulai), 0, 10),
            'tanggal_selesai' => $estimasi === null ? null : substr($estimasi, 0, 10),
            'tanggal_berakhir' => self::teksAtauNull($r->tanggal_berakhir),
            'ada_foto' => self::teks($r->foto_url) !== '',
            'status' => self::status((bool) $r->dipindahkan, self::teks($r->status), $estimasi),
            'terkunci' => (bool) $r->terkunci,
            'jumlah_pindah' => (int) self::teks($r->jumlah_pindah),
        ];
    }

    public function queryPerpindahan(): Builder
    {
        return DB::table('perpindahan_pkl as pp')
            ->join('penempatan_pkl as pa', 'pa.id', '=', 'pp.penempatan_asal_id')
            ->join('penempatan_pkl as pt', 'pt.id', '=', 'pp.penempatan_tujuan_id')
            ->join('perusahaan_pkl as pra', 'pra.id', '=', 'pa.perusahaan_id')
            ->join('perusahaan_pkl as prt', 'prt.id', '=', 'pt.perusahaan_id')
            ->join('siswa as s', 's.id', '=', 'pa.siswa_id')
            ->leftJoinSub($this->kelasSiswa(), 'ks', self::padaKelas('pa'))
            ->select([
                'pp.id', 'pa.siswa_id', 's.nama_lengkap', 's.nisn', 'ks.kelas_id', 'ks.nama_kelas', 'pp.urutan',
                'pp.penempatan_asal_id', 'pra.nama as nama_perusahaan_asal', 'pp.penempatan_tujuan_id', 'prt.nama as nama_perusahaan_tujuan',
                'pp.tanggal_pindah', 'pp.alasan', 'pp.disetujui_oleh', 'pp.dokumen_pendukung',
            ])
            ->selectRaw("TO_CHAR(pp.dicatat_pada AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD HH24:MI') AS dicatat_pada");
    }

    /** @return array<string, mixed> */
    public static function petaPerpindahan(stdClass $r): array
    {
        $dokumen = self::teksAtauNull($r->dokumen_pendukung);

        return [
            'id' => self::teks($r->id),
            'siswa_id' => self::teks($r->siswa_id),
            'nama_siswa' => self::teks($r->nama_lengkap),
            'nisn' => self::teksAtauNull($r->nisn),
            'kelas_id' => self::teksAtauNull($r->kelas_id),
            'nama_kelas' => self::teksAtauNull($r->nama_kelas),
            'urutan' => (int) self::teks($r->urutan),
            'lokasi_asal_id' => self::teks($r->penempatan_asal_id),
            'nama_perusahaan_asal' => self::teks($r->nama_perusahaan_asal),
            'lokasi_tujuan_id' => self::teks($r->penempatan_tujuan_id),
            'nama_perusahaan_tujuan' => self::teks($r->nama_perusahaan_tujuan),
            'tanggal_pindah' => substr(self::teks($r->tanggal_pindah), 0, 10),
            'alasan' => self::teks($r->alasan),
            'disetujui_oleh' => self::teks($r->disetujui_oleh),
            'ada_dokumen' => $dokumen !== null,
            'dicatat_pada' => self::teks($r->dicatat_pada),
        ];
    }

    /** @return array<string, string|null> */
    private function isiLokasi(Request $request): array
    {
        $rombel = $this->rombel($request->input('kelas_id'));
        $siswaId = $this->siswaDiRombel(self::teks($rombel->id), $request->input('siswa_id'));
        $nama = $this->teksWajib($request->input('nama_perusahaan'), 'Nama perusahaan wajib diisi', 150, 'Nama perusahaan');
        $alamat = $this->teksOpsional($request->input('alamat'), 1000, 'Alamat');
        $mulai = self::teks($request->input('tanggal')) === '' ? now()->toDateString() : $this->tanggal($request->input('tanggal'), 'Tanggal mulai');
        $selesai = self::teks($request->input('tanggal_selesai')) === '' ? null : $this->tanggal($request->input('tanggal_selesai'), 'Tanggal selesai');
        if ($selesai !== null && $selesai < $mulai) {
            $this->gagal(400, 'Tanggal selesai tidak boleh lebih awal dari tanggal mulai');
        }

        return [
            'siswa_id' => $siswaId,
            'perusahaan_id' => $this->perusahaan($nama, $alamat),
            'tahun_ajaran_id' => self::teks($rombel->tahun_ajaran_id),
            'posisi' => $this->teksOpsional($request->input('posisi'), 150, 'Posisi'),
            'deskripsi_pekerjaan' => $this->teksOpsional($request->input('deskripsi_pekerjaan'), 5000, 'Deskripsi pekerjaan'),
            'pembimbing_industri' => $this->teksOpsional($request->input('pembimbing_industri'), 150, 'Pembimbing industri'),
            'kontak_pembimbing' => $this->teksOpsional($request->input('kontak_pembimbing'), 100, 'Kontak pembimbing'),
            'tanggal_mulai' => $mulai,
            'estimasi_selesai' => $selesai,
        ];
    }

    /** Perusahaan dengan nama + alamat yang sama dipakai ulang; selain itu dibuat baru. */
    private function perusahaan(string $nama, ?string $alamat): string
    {
        $ada = DB::table('perusahaan_pkl')
            ->whereRaw('LOWER(nama) = LOWER(?)', [$nama])
            ->whereRaw("LOWER(COALESCE(alamat, '')) = LOWER(?)", [$alamat ?? ''])
            ->value('id');
        if (is_string($ada)) {
            return $ada;
        }
        $id = (string) Str::uuid();
        DB::table('perusahaan_pkl')->insert(['id' => $id, 'nama' => $nama, 'alamat' => $alamat]);

        return $id;
    }

    private function sudahDipindahkan(string $penempatanId): bool
    {
        return DB::table('perpindahan_pkl')->where('penempatan_asal_id', $penempatanId)->exists();
    }

    private function tercatatDiPerpindahan(string $penempatanId): bool
    {
        return DB::table('perpindahan_pkl')
            ->where(static fn (Builder $q): Builder => $q->where('penempatan_asal_id', $penempatanId)->orWhere('penempatan_tujuan_id', $penempatanId))
            ->exists();
    }

    /** @return array{0: string, 1: int, 2: string} penempatan aktif, minggu, deskripsi */
    private function isiProgres(Request $request, ?string $kecuali): array
    {
        $rombel = $this->rombel($request->input('kelas_id'));
        $siswaId = $this->siswaDiRombel(self::teks($rombel->id), $request->input('siswa_id'));
        $minggu = $request->input('minggu_ke');
        if (filter_var($minggu, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1, 'max_range' => 52]]) === false) {
            $this->gagal(400, 'Minggu ke harus angka 1 sampai 52');
        }
        $minggu = (int) self::teks($minggu);
        $deskripsi = $this->teksOpsional($request->input('deskripsi'), 5000, 'Deskripsi') ?? '';

        $penempatan = DB::table('penempatan_pkl as p')
            ->where('p.siswa_id', $siswaId)
            ->where('p.tahun_ajaran_id', $rombel->tahun_ajaran_id)
            ->whereNotExists(static fn (Builder $q): Builder => $q->from('perpindahan_pkl as x')->whereColumn('x.penempatan_asal_id', 'p.id'))
            ->orderByDesc('p.tanggal_mulai')
            ->value('p.id');
        if (! is_string($penempatan)) {
            $this->gagal(400, 'Siswa belum memiliki lokasi PKL aktif. Input lokasi PKL terlebih dahulu');
        }
        $bentrok = DB::table('laporan_progres_pkl')
            ->where('penempatan_id', $penempatan)
            ->where('minggu_ke', $minggu)
            ->when($kecuali !== null, static fn (Builder $q): Builder => $q->where('id', '<>', $kecuali))
            ->exists();
        if ($bentrok) {
            $this->gagal(409, "Progres minggu ke-{$minggu} untuk siswa ini sudah ada");
        }

        return [$penempatan, $minggu, $deskripsi];
    }
}
