<?php

namespace App\Http\Controllers\Bk;

use App\Http\Controllers\Concerns\ApiJson;
use App\Http\Controllers\Controller;
use App\Infrastructure\Persistence\AuditLogger;
use App\Models\User;
use Carbon\CarbonImmutable;
use Closure;
use Illuminate\Database\Query\Builder;
use Illuminate\Database\Query\JoinClause;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use stdClass;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

/**
 * API JSON modul BK, meniru kontrak `/api/student/bk/*` sistem lama
 * (bkController.js) di bawah `/bk/api/*` dengan sesi web.
 *
 * Akses (K-13, K-14, K-18):
 * - bk             : satu-satunya yang membuat, mengubah, dan melihat data BK.
 * - kepala-sekolah : hanya memutuskan pengajuan pengembalian (daftar, detail,
 *                    riwayat, lampiran pengembalian, profil siswa yang diajukan).
 * Semua perubahan dicatat ke audit_log. Tidak ada penghapusan (K-11, K-12).
 */
final class BkApiController extends Controller
{
    use ApiJson;

    private const SERVICE = 'student-service';

    private const KATEGORI = ['akademik', 'kedisiplinan', 'kehadiran', 'perilaku', 'lainnya'];

    private const STATUS_PANGGILAN = ['dijadwalkan', 'hadir', 'tidak_hadir', 'dijadwal_ulang', 'selesai'];

    private const ALUR_PANGGILAN = [
        'dijadwalkan' => ['hadir', 'tidak_hadir', 'dijadwal_ulang'],
        'dijadwal_ulang' => ['hadir', 'tidak_hadir', 'dijadwal_ulang'],
        'tidak_hadir' => ['dijadwal_ulang', 'selesai'],
        'hadir' => ['selesai'],
        'selesai' => [],
    ];

    private const JENIS_PENDAMPINGAN = ['pendampingan', 'pembinaan'];

    private const STATUS_PENDAMPINGAN = ['masih_berjalan', 'selesai'];

    private const JENIS_PENGEMBALIAN = ['sementara', 'permanen'];

    private const STATUS_PENGEMBALIAN = ['diajukan', 'disetujui', 'ditolak', 'selesai'];

    private const HUBUNGAN = ['ayah', 'ibu', 'wali'];

    private const MAKS_NOMOR = 60;

    private const MAKS_LAMPIRAN = 5 * 1024 * 1024;

    /** Kolom induk lampiran/surat => [tabel, nama, jenis surat, kategori arsip]. */
    private const INDUK = [
        'pemanggilan_id' => ['pemanggilan_ortu', 'Pemanggilan', 'Surat Panggilan Orang Tua'],
        'pendampingan_id' => ['pendampingan_ortu', 'Pendampingan', 'Surat Pendampingan Orang Tua'],
        'pengembalian_id' => ['pengembalian_siswa', 'Pengembalian', 'Surat Pengembalian Siswa'],
    ];

    /** Kelas siswa pada tahun ajaran aktif. */
    private const KELAS = '(SELECT k.nama_kelas FROM siswa_kelas_tahun_ajaran skta'
        .' JOIN kelas_tahun_ajaran kta ON kta.id = skta.kelas_tahun_ajaran_id'
        .' JOIN tahun_ajaran ta ON ta.id = kta.tahun_ajaran_id AND ta.is_active = TRUE'
        .' JOIN kelas k ON k.id = kta.kelas_id WHERE skta.siswa_id = s.id ORDER BY k.nama_kelas LIMIT 1) AS nama_kelas';

    private const SEL_PEMANGGILAN = 'p.id, p.siswa_id, s.nisn, s.nama_lengkap AS nama_siswa, '.self::KELAS.','
        .' p.orang_tua_id, ot.nama AS nama_orang_tua, ot.hubungan AS hubungan_orang_tua, p.nomor_surat,'
        ." TO_CHAR(p.tanggal_surat, 'YYYY-MM-DD') AS tanggal_surat,"
        ." TO_CHAR(p.tanggal_panggilan, 'YYYY-MM-DD') AS tanggal_panggilan,"
        ." TO_CHAR(p.jam, 'HH24:MI') AS jam, p.tempat, p.kategori, p.alasan, p.status,"
        .' p.hasil_pertemuan, p.kesepakatan, p.tindak_lanjut, p.dibuat_oleh, pembuat.nama_lengkap AS nama_pembuat';

    private const SEL_PENDAMPINGAN = 'p.id, p.siswa_id, s.nisn, s.nama_lengkap AS nama_siswa, '.self::KELAS.','
        .' p.orang_tua_id, ot.nama AS nama_orang_tua, ot.hubungan AS hubungan_orang_tua,'
        ." p.jenis, TO_CHAR(p.tanggal, 'YYYY-MM-DD') AS tanggal, p.sesi_ke, p.topik, p.permasalahan,"
        .' p.uraian_kegiatan, p.hasil, p.rencana_tindak_lanjut, p.status, p.dibuat_oleh, pembuat.nama_lengkap AS nama_pembuat';

    private const SEL_PENGEMBALIAN = 'p.id, p.siswa_id, s.nisn, s.nama_lengkap AS nama_siswa, '.self::KELAS.','
        .' p.orang_tua_id, ot.nama AS nama_orang_tua, ot.hubungan AS hubungan_orang_tua, p.nomor_surat,'
        ." TO_CHAR(p.tanggal_pengajuan, 'YYYY-MM-DD') AS tanggal_pengajuan, p.jenis,"
        ." TO_CHAR(p.tanggal_mulai, 'YYYY-MM-DD') AS tanggal_mulai,"
        ." TO_CHAR(p.tanggal_sampai, 'YYYY-MM-DD') AS tanggal_sampai,"
        .' p.alasan, p.dasar_pertimbangan, p.status, p.diajukan_oleh, pengaju.nama_lengkap AS nama_pengaju,'
        .' p.diputuskan_oleh, pemutus.nama_lengkap AS nama_pemutus,'
        ." TO_CHAR(p.tanggal_keputusan, 'YYYY-MM-DD HH24:MI') AS tanggal_keputusan, p.catatan_keputusan";

    private const SEL_LAMPIRAN = 'l.id, l.pemanggilan_id, l.pendampingan_id, l.pengembalian_id, l.file_path, l.file_mime,'
        ." l.diunggah_oleh, u.nama_lengkap AS nama_pengunggah, TO_CHAR(l.diunggah_pada, 'YYYY-MM-DD HH24:MI') AS diunggah_pada";

    private const SEL_ARSIP = "a.id, a.nomor_surat, TO_CHAR(a.tanggal_surat, 'YYYY-MM-DD') AS tanggal_surat, a.file_url,"
        ." a.diunggah_oleh, TO_CHAR(a.created_at, 'YYYY-MM-DD HH24:MI') AS diterbitkan_pada";

    public function __construct(private readonly AuditLogger $audit) {}

    // ─── Pendukung: siswa dan orang tua ──────────────────────────────

    /** GET /bk/api/siswa?cari=&batas=&halaman= — siswa aktif tahun ajaran aktif. */
    public function cariSiswa(Request $request): JsonResponse
    {
        $this->hanyaBk($this->konteks($request));
        [$batas, $halaman, $offset] = $this->paging($request);
        $cari = $this->teksInput($request->query('cari'), 'cari', false, 100);

        $q = DB::table('siswa as s')
            ->join('siswa_kelas_tahun_ajaran as skta', 'skta.siswa_id', '=', 's.id')
            ->join('kelas_tahun_ajaran as kta', 'kta.id', '=', 'skta.kelas_tahun_ajaran_id')
            ->join('tahun_ajaran as ta', static fn (JoinClause $j) => $j->on('ta.id', '=', 'kta.tahun_ajaran_id')->where('ta.is_active', true))
            ->join('kelas as k', 'k.id', '=', 'kta.kelas_id')
            ->where('skta.status', 'aktif')
            ->when($cari !== null, static fn (Builder $q) => $q->where(
                static fn (Builder $w) => $w->where('s.nama_lengkap', 'ilike', "%{$cari}%")->orWhere('s.nisn', 'ilike', "%{$cari}%"),
            ));

        $total = (clone $q)->count();
        $data = $q->select(['s.id as siswa_id', 's.nisn', 's.nama_lengkap', 'k.nama_kelas'])
            ->orderBy('k.nama_kelas')->orderBy('s.nama_lengkap')
            ->limit($batas)->offset($offset)->get();

        return $this->okPaging('Daftar siswa', self::daftar($data), $halaman, $batas, $total);
    }

    /** GET /bk/api/siswa/{id} — profil, orang tua, dan seluruh catatan BK siswa. */
    public function profilSiswa(Request $request, string $id): JsonResponse
    {
        $this->konteks($request);
        $siswaId = $this->idValid($id, 'id siswa');
        $siswa = DB::table('siswa as s')->where('s.id', $siswaId)
            ->selectRaw('s.id AS siswa_id, s.nisn, s.nama_lengkap, '.self::KELAS)->first();
        if ($siswa === null) {
            $this->gagal(404, 'Siswa tidak ditemukan');
        }

        return $this->ok('Profil siswa', [
            ...self::baris($siswa),
            'orang_tua' => self::daftar(DB::table('orang_tua')->where('siswa_id', $siswaId)
                ->orderBy('hubungan')->orderBy('nama')->get(['id', 'nama', 'hubungan', 'no_hp'])),
            'pemanggilan' => self::daftar(DB::table('pemanggilan_ortu')->where('siswa_id', $siswaId)
                ->selectRaw("id, nomor_surat, TO_CHAR(tanggal_panggilan, 'YYYY-MM-DD') AS tanggal_panggilan, kategori, status")
                ->orderByDesc('tanggal_panggilan')->get()),
            'pendampingan' => self::daftar(DB::table('pendampingan_ortu')->where('siswa_id', $siswaId)
                ->selectRaw("id, jenis, TO_CHAR(tanggal, 'YYYY-MM-DD') AS tanggal, topik, status")
                ->orderByDesc('tanggal')->get()),
            'pengembalian' => self::daftar(DB::table('pengembalian_siswa')->where('siswa_id', $siswaId)
                ->selectRaw("id, nomor_surat, jenis, TO_CHAR(tanggal_pengajuan, 'YYYY-MM-DD') AS tanggal_pengajuan, status")
                ->orderByDesc('tanggal_pengajuan')->get()),
        ]);
    }

    /**
     * POST /bk/api/siswa/{id}/orang-tua — { nama, hubungan, no_hp? }.
     * Orang tua dengan hubungan dan nama yang sama diperbarui nomor HP-nya (200), selain itu dibuat (201).
     */
    public function simpanOrangTua(Request $request, string $id): JsonResponse
    {
        $k = $this->konteks($request);
        $this->bolehMenulis($k);
        $siswaId = $this->idValid($id, 'id siswa');
        $nama = (string) $this->teksInput($request->input('nama'), 'nama', true, 150);
        $hubungan = $this->pilihan($request->input('hubungan'), 'hubungan', self::HUBUNGAN);
        $noHp = $this->teksInput($request->input('no_hp'), 'no_hp', false, 20);
        $this->pastikanSiswa($siswaId);

        [$baru, $baris] = $this->transaksi(function () use ($request, $k, $siswaId, $nama, $hubungan, $noHp): array {
            $lama = DB::table('orang_tua')->where('siswa_id', $siswaId)->where('hubungan', $hubungan)
                ->whereRaw('LOWER(TRIM(nama)) = LOWER(?)', [$nama])->lockForUpdate()
                ->first(['id', 'nama', 'hubungan', 'no_hp']);
            if ($lama !== null) {
                $id = self::teks($lama->id);
                if ($noHp === null || $noHp === $lama->no_hp) {
                    return [false, self::baris($lama)];
                }
                DB::table('orang_tua')->where('id', $id)->update(['no_hp' => $noHp]);
                $this->catat($request, $k, 'ubah_orang_tua', 'orang_tua', $id, ['no_hp' => $lama->no_hp], ['no_hp' => $noHp]);

                return [false, [...self::baris($lama), 'no_hp' => $noHp]];
            }
            $id = (string) Str::uuid();
            $data = ['nama' => $nama, 'hubungan' => $hubungan, 'no_hp' => $noHp];
            DB::table('orang_tua')->insert(['id' => $id, 'siswa_id' => $siswaId, ...$data]);
            $this->catat($request, $k, 'buat_orang_tua', 'orang_tua', $id, null, ['siswa_id' => $siswaId, ...$data]);

            return [true, ['id' => $id, ...$data]];
        });

        return $this->ok($baru ? 'Data orang tua disimpan' : 'Data orang tua diperbarui', $baris, $baru ? 201 : 200);
    }

    // ─── Pemanggilan orang tua ───────────────────────────────────────

    /** GET /bk/api/pemanggilan?status=&kategori=&siswa_id=&dari=&sampai=&batas=&halaman= */
    public function daftarPemanggilan(Request $request): JsonResponse
    {
        $this->hanyaBk($this->konteks($request));
        $filter = $this->filterUmum($request, 'p.tanggal_panggilan', 'kategori', self::KATEGORI);

        return $this->daftarCatatan($request, 'pemanggilan_ortu', self::SEL_PEMANGGILAN, $filter, self::STATUS_PANGGILAN,
            'p.tanggal_panggilan', 'Daftar pemanggilan');
    }

    /** GET /bk/api/pemanggilan/{id} */
    public function detailPemanggilan(Request $request, string $id): JsonResponse
    {
        $this->hanyaBk($this->konteks($request));

        return $this->ok('Detail pemanggilan', $this->ambil('pemanggilan', $this->idValid($id, 'id pemanggilan')));
    }

    /** POST /bk/api/pemanggilan — status awal selalu "dijadwalkan". */
    public function buatPemanggilan(Request $request): JsonResponse
    {
        $k = $this->konteks($request);
        $this->bolehMenulis($k);
        $data = [
            'siswa_id' => $this->idValid($request->input('siswa_id'), 'siswa_id'),
            'orang_tua_id' => $this->idOpsional($request->input('orang_tua_id'), 'orang_tua_id'),
            'nomor_surat' => $this->teksInput($request->input('nomor_surat'), 'nomor_surat', false, self::MAKS_NOMOR),
            'tanggal_surat' => $this->tanggalInput($request->input('tanggal_surat'), 'tanggal_surat'),
            'tanggal_panggilan' => $this->tanggalInput($request->input('tanggal_panggilan'), 'tanggal_panggilan', true),
            'jam' => $this->jam($request->input('jam')),
            'tempat' => $this->teksInput($request->input('tempat'), 'tempat', false, 100),
            'kategori' => $this->pilihan($request->input('kategori'), 'kategori', self::KATEGORI),
            'alasan' => $this->teksInput($request->input('alasan'), 'alasan', true),
        ];
        $this->pastikanSiswa(self::teks($data['siswa_id']));
        $this->pastikanOrangTua($data['orang_tua_id'], self::teks($data['siswa_id']));
        $this->pastikanNomorBebas($data['nomor_surat'], 'pemanggilan_ortu', null);

        $id = (string) Str::uuid();
        $this->transaksi(function () use ($request, $k, $id, $data): void {
            DB::table('pemanggilan_ortu')->insert(['id' => $id, ...$data, 'status' => 'dijadwalkan', 'dibuat_oleh' => $k['user']->id]);
            $this->catat($request, $k, 'buat_pemanggilan', 'pemanggilan_ortu', $id, null, [...$data, 'status' => 'dijadwalkan']);
        });

        return $this->ok('Pemanggilan orang tua dibuat', $this->ambil('pemanggilan', $id), 201);
    }

    /**
     * PUT /bk/api/pemanggilan/{id} — kolom yang diubah saja. Status mengikuti alur,
     * "dijadwal_ulang" butuh tanggal baru, "selesai" butuh hasil_pertemuan lalu terkunci.
     */
    public function ubahPemanggilan(Request $request, string $id): JsonResponse
    {
        $k = $this->konteks($request);
        $this->bolehMenulis($k);
        $id = $this->idValid($id, 'id pemanggilan');
        $lama = $this->ambil('pemanggilan', $id);
        $statusLama = self::teks($lama['status']);
        if ($statusLama === 'selesai') {
            $this->gagal(409, 'Pemanggilan yang sudah selesai tidak dapat diubah');
        }

        $ubah = [];
        if ($request->exists('orang_tua_id')) {
            $ubah['orang_tua_id'] = $this->idOpsional($request->input('orang_tua_id'), 'orang_tua_id');
        }
        if ($request->exists('nomor_surat')) {
            $ubah['nomor_surat'] = $this->teksInput($request->input('nomor_surat'), 'nomor_surat', false, self::MAKS_NOMOR);
        }
        if ($request->exists('tanggal_surat')) {
            $ubah['tanggal_surat'] = $this->tanggalInput($request->input('tanggal_surat'), 'tanggal_surat');
        }
        if ($request->exists('tanggal_panggilan')) {
            $ubah['tanggal_panggilan'] = $this->tanggalInput($request->input('tanggal_panggilan'), 'tanggal_panggilan', true);
        }
        if ($request->exists('jam')) {
            $ubah['jam'] = $this->jam($request->input('jam'));
        }
        if ($request->exists('tempat')) {
            $ubah['tempat'] = $this->teksInput($request->input('tempat'), 'tempat', false, 100);
        }
        if ($request->exists('kategori')) {
            $ubah['kategori'] = $this->pilihan($request->input('kategori'), 'kategori', self::KATEGORI);
        }
        if ($request->exists('alasan')) {
            $ubah['alasan'] = $this->teksInput($request->input('alasan'), 'alasan', true);
        }
        foreach (['hasil_pertemuan', 'kesepakatan', 'tindak_lanjut'] as $kolom) {
            if ($request->exists($kolom)) {
                $ubah[$kolom] = $this->teksInput($request->input($kolom), $kolom);
            }
        }

        $statusBaru = $request->input('status');
        if ($request->exists('status') && $statusBaru !== $statusLama) {
            $baru = $this->pilihan($statusBaru, 'status', self::STATUS_PANGGILAN);
            if (! in_array($baru, self::ALUR_PANGGILAN[$statusLama] ?? [], true)) {
                $this->gagal(409, "Status tidak bisa berubah dari {$statusLama} ke {$baru}");
            }
            $ubah['status'] = $baru;
        } elseif ($statusBaru === 'dijadwal_ulang') {
            $ubah['status'] = 'dijadwal_ulang';
        }

        if (($ubah['status'] ?? null) === 'dijadwal_ulang'
            && (($ubah['tanggal_panggilan'] ?? null) === null || $ubah['tanggal_panggilan'] === $lama['tanggal_panggilan'])) {
            $this->gagal(400, 'Jadwal ulang wajib disertai tanggal_panggilan yang baru');
        }
        $hasil = array_key_exists('hasil_pertemuan', $ubah) ? $ubah['hasil_pertemuan'] : $lama['hasil_pertemuan'];
        if (($ubah['status'] ?? null) === 'selesai' && ($hasil === null || $hasil === '')) {
            $this->gagal(400, 'hasil_pertemuan wajib diisi sebelum pemanggilan ditandai selesai');
        }
        $this->pastikanOrangTua($ubah['orang_tua_id'] ?? null, self::teks($lama['siswa_id']));
        $this->pastikanNomorBebas($ubah['nomor_surat'] ?? null, 'pemanggilan_ortu', $id);

        $kolom = array_filter($ubah, static fn (mixed $v, string $kunci): bool => $kunci === 'status' || ($lama[$kunci] ?? null) !== $v, ARRAY_FILTER_USE_BOTH);
        if ($kolom === []) {
            $this->gagal(400, 'Tidak ada yang diubah');
        }

        $this->transaksi(function () use ($request, $k, $id, $lama, $kolom, $statusLama): void {
            DB::table('pemanggilan_ortu')->where('id', $id)->update($kolom);
            $status = $kolom['status'] ?? null;
            $aksi = is_string($status) && $status !== $statusLama ? "pemanggilan_{$status}" : 'ubah_pemanggilan';
            $this->catat($request, $k, $aksi, 'pemanggilan_ortu', $id, array_intersect_key($lama, $kolom), $kolom);
        });

        return $this->ok('Pemanggilan diperbarui', $this->ambil('pemanggilan', $id));
    }

    // ─── Pendampingan / pembinaan ────────────────────────────────────

    /** GET /bk/api/pendampingan?status=&jenis=&siswa_id=&dari=&sampai=&batas=&halaman= */
    public function daftarPendampingan(Request $request): JsonResponse
    {
        $this->hanyaBk($this->konteks($request));
        $filter = $this->filterUmum($request, 'p.tanggal', 'jenis', self::JENIS_PENDAMPINGAN);

        return $this->daftarCatatan($request, 'pendampingan_ortu', self::SEL_PENDAMPINGAN, $filter, self::STATUS_PENDAMPINGAN,
            'p.tanggal', 'Daftar pendampingan');
    }

    /** GET /bk/api/pendampingan/{id} */
    public function detailPendampingan(Request $request, string $id): JsonResponse
    {
        $this->hanyaBk($this->konteks($request));

        return $this->ok('Detail pendampingan', $this->ambil('pendampingan', $this->idValid($id, 'id pendampingan')));
    }

    /** POST /bk/api/pendampingan — sesi_ke kosong dihitung otomatis; status awal "masih_berjalan". */
    public function buatPendampingan(Request $request): JsonResponse
    {
        $k = $this->konteks($request);
        $this->peranBk($k, 'Hanya guru BK yang dapat membuat catatan pendampingan');
        $data = [
            'siswa_id' => $this->idValid($request->input('siswa_id'), 'siswa_id'),
            'orang_tua_id' => $this->idOpsional($request->input('orang_tua_id'), 'orang_tua_id'),
            'jenis' => $this->pilihan($request->input('jenis'), 'jenis', self::JENIS_PENDAMPINGAN),
            'tanggal' => $this->tanggalInput($request->input('tanggal'), 'tanggal', true),
            'sesi_ke' => $this->sesiKe($request->input('sesi_ke')),
            'topik' => $this->teksInput($request->input('topik'), 'topik', true, 200),
            'permasalahan' => $this->teksInput($request->input('permasalahan'), 'permasalahan'),
            'uraian_kegiatan' => $this->teksInput($request->input('uraian_kegiatan'), 'uraian_kegiatan'),
            'hasil' => $this->teksInput($request->input('hasil'), 'hasil'),
            'rencana_tindak_lanjut' => $this->teksInput($request->input('rencana_tindak_lanjut'), 'rencana_tindak_lanjut'),
        ];
        $this->pastikanSiswa(self::teks($data['siswa_id']));
        $this->pastikanOrangTua($data['orang_tua_id'], self::teks($data['siswa_id']));

        $id = (string) Str::uuid();
        $this->transaksi(function () use ($request, $k, $id, $data): void {
            if ($data['sesi_ke'] === null) {
                $data['sesi_ke'] = DB::table('pendampingan_ortu')->where('siswa_id', $data['siswa_id'])
                    ->where('jenis', $data['jenis'])->count() + 1;
            }
            DB::table('pendampingan_ortu')->insert(['id' => $id, ...$data, 'status' => 'masih_berjalan', 'dibuat_oleh' => $k['user']->id]);
            $this->catat($request, $k, 'buat_pendampingan', 'pendampingan_ortu', $id, null, [...$data, 'status' => 'masih_berjalan']);
        });

        return $this->ok('Catatan pendampingan dibuat', $this->ambil('pendampingan', $id), 201);
    }

    /** PUT /bk/api/pendampingan/{id} — "selesai" wajib punya hasil lalu terkunci. */
    public function ubahPendampingan(Request $request, string $id): JsonResponse
    {
        $k = $this->konteks($request);
        $this->peranBk($k, 'Hanya guru BK yang dapat mengubah catatan pendampingan');
        $id = $this->idValid($id, 'id pendampingan');
        $lama = $this->ambil('pendampingan', $id);
        if ($lama['status'] === 'selesai') {
            $this->gagal(409, 'Pendampingan yang sudah selesai tidak dapat diubah');
        }

        $ubah = [];
        if ($request->exists('orang_tua_id')) {
            $ubah['orang_tua_id'] = $this->idOpsional($request->input('orang_tua_id'), 'orang_tua_id');
        }
        if ($request->exists('jenis')) {
            $ubah['jenis'] = $this->pilihan($request->input('jenis'), 'jenis', self::JENIS_PENDAMPINGAN);
        }
        if ($request->exists('tanggal')) {
            $ubah['tanggal'] = $this->tanggalInput($request->input('tanggal'), 'tanggal', true);
        }
        if ($request->exists('sesi_ke')) {
            $ubah['sesi_ke'] = $this->sesiKe($request->input('sesi_ke'));
        }
        if ($request->exists('topik')) {
            $ubah['topik'] = $this->teksInput($request->input('topik'), 'topik', true, 200);
        }
        foreach (['permasalahan', 'uraian_kegiatan', 'hasil', 'rencana_tindak_lanjut'] as $kolom) {
            if ($request->exists($kolom)) {
                $ubah[$kolom] = $this->teksInput($request->input($kolom), $kolom);
            }
        }
        if ($request->exists('status')) {
            $ubah['status'] = $this->pilihan($request->input('status'), 'status', self::STATUS_PENDAMPINGAN);
        }

        $hasil = array_key_exists('hasil', $ubah) ? $ubah['hasil'] : $lama['hasil'];
        if (($ubah['status'] ?? null) === 'selesai' && ($hasil === null || $hasil === '')) {
            $this->gagal(400, 'hasil wajib diisi sebelum pendampingan ditandai selesai');
        }
        $this->pastikanOrangTua($ubah['orang_tua_id'] ?? null, self::teks($lama['siswa_id']));

        $kolom = array_filter($ubah, static fn (mixed $v, string $kunci): bool => ($lama[$kunci] ?? null) !== $v, ARRAY_FILTER_USE_BOTH);
        if ($kolom === []) {
            $this->gagal(400, 'Tidak ada yang diubah');
        }

        $this->transaksi(function () use ($request, $k, $id, $lama, $kolom): void {
            DB::table('pendampingan_ortu')->where('id', $id)->update($kolom);
            $aksi = ($kolom['status'] ?? null) === 'selesai' ? 'pendampingan_selesai' : 'ubah_pendampingan';
            $this->catat($request, $k, $aksi, 'pendampingan_ortu', $id, array_intersect_key($lama, $kolom), $kolom);
        });

        return $this->ok('Catatan pendampingan diperbarui', $this->ambil('pendampingan', $id));
    }

    // ─── Pengembalian siswa ke orang tua ─────────────────────────────

    /** GET /bk/api/pengembalian?status=&jenis=&siswa_id=&batas=&halaman= (BK dan Kepala Sekolah) */
    public function daftarPengembalian(Request $request): JsonResponse
    {
        $this->konteks($request);
        $jenis = $request->query('jenis');
        $siswa = $request->query('siswa_id');
        $jenis = $jenis !== null && $jenis !== '' ? $this->pilihan($jenis, 'jenis', self::JENIS_PENGEMBALIAN) : null;
        $siswa = $siswa !== null && $siswa !== '' ? $this->idValid($siswa, 'siswa_id') : null;
        $filter = static fn (Builder $q): Builder => $q
            ->when($jenis !== null, static fn (Builder $q) => $q->where('p.jenis', $jenis))
            ->when($siswa !== null, static fn (Builder $q) => $q->where('p.siswa_id', $siswa));

        return $this->daftarCatatan($request, 'pengembalian_siswa', self::SEL_PENGEMBALIAN, $filter, self::STATUS_PENGEMBALIAN,
            'p.tanggal_pengajuan', 'Daftar pengembalian', true);
    }

    /** GET /bk/api/pengembalian/{id} */
    public function detailPengembalian(Request $request, string $id): JsonResponse
    {
        $this->konteks($request);

        return $this->ok('Detail pengembalian', $this->ambil('pengembalian', $this->idValid($id, 'id pengembalian')));
    }

    /** GET /bk/api/pengembalian/{id}/riwayat — aktivitas pengajuan dari audit_log. */
    public function riwayatPengembalian(Request $request, string $id): JsonResponse
    {
        $this->konteks($request);
        $id = $this->idValid($id, 'id pengembalian');
        $this->ambil('pengembalian', $id);

        $data = DB::table('audit_log as a')
            ->leftJoin('users as u', 'u.id', '=', 'a.actor_user_id')
            ->where('a.service', self::SERVICE)
            ->where(static fn (Builder $w) => $w
                ->where(static fn (Builder $x) => $x->where('a.entitas', 'pengembalian_siswa')->where('a.entitas_id', $id))
                ->orWhere(static fn (Builder $x) => $x->whereIn('a.entitas', ['lampiran_bk', 'arsip_surat'])
                    ->whereRaw("a.data_baru->>'pengembalian_id' = ?", [$id])))
            ->orderBy('a.created_at')->orderBy('a.id')
            ->get(['a.id', 'a.aksi', 'a.created_at', 'a.actor_user_id', 'a.actor_username', 'u.nama_lengkap', 'a.entitas', 'a.data_lama', 'a.data_baru'])
            ->map(static fn (stdClass $a): array => [
                'id' => $a->id,
                'aksi' => $a->aksi,
                'waktu' => CarbonImmutable::parse(self::teks($a->created_at), 'UTC')->toIso8601ZuluString(),
                'pelaku_id' => $a->actor_user_id,
                'nama_pelaku' => $a->nama_lengkap ?? $a->actor_username,
                'entitas' => $a->entitas,
                'data_lama' => is_string($a->data_lama) ? json_decode($a->data_lama, true) : null,
                'data_baru' => is_string($a->data_baru) ? json_decode($a->data_baru, true) : null,
            ])->values()->all();

        return $this->ok('Riwayat aktivitas pengembalian', $data);
    }

    /** POST /bk/api/pengembalian — siswa dengan pengajuan diajukan/disetujui tidak bisa diajukan lagi. */
    public function ajukanPengembalian(Request $request): JsonResponse
    {
        $k = $this->konteks($request);
        $this->peranBk($k, 'Hanya guru BK yang dapat mengajukan pengembalian siswa');
        $data = [
            'siswa_id' => $this->idValid($request->input('siswa_id'), 'siswa_id'),
            'orang_tua_id' => $this->idOpsional($request->input('orang_tua_id'), 'orang_tua_id'),
            'nomor_surat' => $this->teksInput($request->input('nomor_surat'), 'nomor_surat', false, self::MAKS_NOMOR),
            'tanggal_pengajuan' => $this->tanggalInput($request->input('tanggal_pengajuan'), 'tanggal_pengajuan')
                ?? CarbonImmutable::now('Asia/Jakarta')->toDateString(),
            'jenis' => $this->pilihan($request->input('jenis'), 'jenis', self::JENIS_PENGEMBALIAN),
            'tanggal_mulai' => $this->tanggalInput($request->input('tanggal_mulai'), 'tanggal_mulai'),
            'tanggal_sampai' => $this->tanggalInput($request->input('tanggal_sampai'), 'tanggal_sampai'),
            'alasan' => $this->teksInput($request->input('alasan'), 'alasan', true),
            'dasar_pertimbangan' => $this->teksInput($request->input('dasar_pertimbangan'), 'dasar_pertimbangan'),
        ];
        $this->periksaPeriode($data);
        $this->pastikanSiswa($data['siswa_id']);
        $this->pastikanOrangTua($data['orang_tua_id'], $data['siswa_id']);
        $this->pastikanNomorBebas($data['nomor_surat'], 'pengembalian_siswa', null);

        $id = (string) Str::uuid();
        $this->transaksi(function () use ($request, $k, $id, $data): void {
            DB::table('siswa')->where('id', $data['siswa_id'])->lockForUpdate()->first(['id']);
            $aktif = DB::table('pengembalian_siswa')->where('siswa_id', $data['siswa_id'])
                ->whereIn('status', ['diajukan', 'disetujui'])->value('status');
            if ($aktif !== null) {
                $this->gagal(409, 'Siswa ini masih punya pengembalian berstatus '.self::teks($aktif));
            }
            DB::table('pengembalian_siswa')->insert(['id' => $id, ...$data, 'status' => 'diajukan', 'diajukan_oleh' => $k['user']->id]);
            $this->catat($request, $k, 'ajukan_pengembalian', 'pengembalian_siswa', $id, null, [...$data, 'status' => 'diajukan']);
        });

        return $this->ok('Pengembalian siswa diajukan, menunggu keputusan kepala sekolah', $this->ambil('pengembalian', $id), 201);
    }

    /** PUT /bk/api/pengembalian/{id} — hanya selama masih "diajukan". */
    public function ubahPengembalian(Request $request, string $id): JsonResponse
    {
        $k = $this->konteks($request);
        $this->peranBk($k, 'Hanya guru BK yang dapat mengubah pengajuan pengembalian');
        $id = $this->idValid($id, 'id pengembalian');
        $lama = $this->ambil('pengembalian', $id);
        if ($lama['status'] !== 'diajukan') {
            $this->gagal(409, 'Pengajuan yang sudah '.self::teks($lama['status']).' tidak dapat diubah');
        }

        $ubah = [];
        if ($request->exists('orang_tua_id')) {
            $ubah['orang_tua_id'] = $this->idOpsional($request->input('orang_tua_id'), 'orang_tua_id');
        }
        if ($request->exists('nomor_surat')) {
            $ubah['nomor_surat'] = $this->teksInput($request->input('nomor_surat'), 'nomor_surat', false, self::MAKS_NOMOR);
        }
        if ($request->exists('tanggal_pengajuan')) {
            $ubah['tanggal_pengajuan'] = $this->tanggalInput($request->input('tanggal_pengajuan'), 'tanggal_pengajuan', true);
        }
        if ($request->exists('jenis')) {
            $ubah['jenis'] = $this->pilihan($request->input('jenis'), 'jenis', self::JENIS_PENGEMBALIAN);
        }
        foreach (['tanggal_mulai', 'tanggal_sampai'] as $kolom) {
            if ($request->exists($kolom)) {
                $ubah[$kolom] = $this->tanggalInput($request->input($kolom), $kolom);
            }
        }
        if ($request->exists('alasan')) {
            $ubah['alasan'] = $this->teksInput($request->input('alasan'), 'alasan', true);
        }
        if ($request->exists('dasar_pertimbangan')) {
            $ubah['dasar_pertimbangan'] = $this->teksInput($request->input('dasar_pertimbangan'), 'dasar_pertimbangan');
        }

        // Pindah ke permanen: tanggal_sampai lama otomatis dikosongkan.
        if (($ubah['jenis'] ?? null) === 'permanen' && ! array_key_exists('tanggal_sampai', $ubah)) {
            $ubah['tanggal_sampai'] = null;
        }
        $this->periksaPeriode([...$lama, ...$ubah]);
        $this->pastikanOrangTua($ubah['orang_tua_id'] ?? null, self::teks($lama['siswa_id']));
        $this->pastikanNomorBebas($ubah['nomor_surat'] ?? null, 'pengembalian_siswa', $id);

        $kolom = array_filter($ubah, static fn (mixed $v, string $kunci): bool => ($lama[$kunci] ?? null) !== $v, ARRAY_FILTER_USE_BOTH);
        if ($kolom === []) {
            $this->gagal(400, 'Tidak ada yang diubah');
        }

        $this->transaksi(function () use ($request, $k, $id, $lama, $kolom): void {
            DB::table('pengembalian_siswa')->where('id', $id)->where('status', 'diajukan')->update($kolom);
            $this->catat($request, $k, 'ubah_pengembalian', 'pengembalian_siswa', $id, array_intersect_key($lama, $kolom), $kolom);
        });

        return $this->ok('Pengajuan pengembalian diperbarui', $this->ambil('pengembalian', $id));
    }

    /**
     * POST /bk/api/pengembalian/{id}/keputusan — { keputusan: disetujui|ditolak, catatan_keputusan }.
     * Hanya kepala sekolah, bukan akun yang mengajukan. Permanen + disetujui: status siswa
     * di rombel tahun ajaran aktif menjadi "dikembalikan".
     */
    public function putuskanPengembalian(Request $request, string $id): JsonResponse
    {
        $k = $this->konteks($request);
        if (! $k['kepsek']) {
            $this->gagal(403, 'Hanya kepala sekolah yang dapat memutuskan pengembalian siswa');
        }
        $id = $this->idValid($id, 'id pengembalian');
        $keputusan = $this->pilihan($request->input('keputusan'), 'keputusan', ['disetujui', 'ditolak']);
        $catatan = $this->teksInput($request->input('catatan_keputusan'), 'catatan_keputusan', $keputusan === 'ditolak');

        $rombel = $this->transaksi(function () use ($request, $k, $id, $keputusan, $catatan): int {
            $lama = DB::table('pengembalian_siswa')->where('id', $id)->lockForUpdate()
                ->first(['status', 'jenis', 'siswa_id', 'diajukan_oleh']);
            if ($lama === null) {
                $this->gagal(404, 'Pengembalian tidak ditemukan');
            }
            if (strtolower(self::teks($lama->diajukan_oleh)) === strtolower($k['user']->id)) {
                $this->gagal(403, 'Pengajuan tidak dapat diputuskan oleh akun yang mengajukannya');
            }
            if ($lama->status !== 'diajukan') {
                $this->gagal(409, 'Pengajuan ini sudah '.self::teks($lama->status));
            }

            DB::table('pengembalian_siswa')->where('id', $id)->update([
                'status' => $keputusan,
                'diputuskan_oleh' => $k['user']->id,
                'tanggal_keputusan' => CarbonImmutable::now('UTC')->format('Y-m-d H:i:s'),
                'catatan_keputusan' => $catatan,
            ]);

            $rombel = [];
            if ($keputusan === 'disetujui' && $lama->jenis === 'permanen') {
                $q = DB::table('siswa_kelas_tahun_ajaran')->where('siswa_id', $lama->siswa_id)
                    ->whereIn('kelas_tahun_ajaran_id', DB::table('kelas_tahun_ajaran as kta')
                        ->join('tahun_ajaran as ta', 'ta.id', '=', 'kta.tahun_ajaran_id')
                        ->where('ta.is_active', true)->select('kta.id'));
                $rombel = (clone $q)->pluck('id')->map(static fn (mixed $v): string => self::teks($v))->values()->all();
                $q->update(['status' => 'dikembalikan']);
            }

            $this->catat($request, $k, "pengembalian_{$keputusan}", 'pengembalian_siswa', $id, ['status' => 'diajukan'], [
                'status' => $keputusan,
                'catatan_keputusan' => $catatan,
                ...($rombel !== [] ? ['rombel_dikembalikan' => $rombel] : []),
            ]);

            return count($rombel);
        });

        $pesan = "Pengembalian {$keputusan}".($rombel > 0 ? '; status siswa di kelas menjadi dikembalikan' : '');

        return $this->ok($pesan, $this->ambil('pengembalian', $id));
    }

    /** POST /bk/api/pengembalian/{id}/selesai — menutup pengembalian yang sudah disetujui. */
    public function selesaikanPengembalian(Request $request, string $id): JsonResponse
    {
        $k = $this->konteks($request);
        $this->peranBk($k, 'Hanya guru BK yang dapat menyelesaikan pengembalian');
        $id = $this->idValid($id, 'id pengembalian');
        $this->ambil('pengembalian', $id);

        $this->transaksi(function () use ($request, $k, $id): void {
            $status = self::teks(DB::table('pengembalian_siswa')->where('id', $id)->lockForUpdate()->value('status'));
            if ($status !== 'disetujui') {
                $this->gagal(409, "Hanya pengembalian yang disetujui yang bisa diselesaikan (sekarang {$status})");
            }
            DB::table('pengembalian_siswa')->where('id', $id)->update(['status' => 'selesai']);
            $this->catat($request, $k, 'pengembalian_selesai', 'pengembalian_siswa', $id, ['status' => 'disetujui'], ['status' => 'selesai']);
        });

        return $this->ok('Pengembalian ditandai selesai', $this->ambil('pengembalian', $id));
    }

    // ─── Lampiran BK ─────────────────────────────────────────────────

    /** GET /bk/api/lampiran?pemanggilan_id= | pendampingan_id= | pengembalian_id= */
    public function daftarLampiran(Request $request): JsonResponse
    {
        $k = $this->konteks($request);
        [$kolom, $id] = $this->induk($request->query());
        if ($kolom !== 'pengembalian_id') {
            $this->hanyaBk($k);
        }
        $data = DB::table('lampiran_bk as l')->leftJoin('users as u', 'u.id', '=', 'l.diunggah_oleh')
            ->where("l.{$kolom}", $id)->selectRaw(self::SEL_LAMPIRAN)->orderBy('l.diunggah_pada')->orderBy('l.id')->get()
            ->map(static fn (stdClass $l): array => self::bentukLampiran($l))->values()->all();

        return $this->ok('Daftar lampiran', $data);
    }

    /** POST /bk/api/lampiran (multipart) — file PDF/JPG/PNG maks 5 MB + tepat satu induk. */
    public function unggahLampiran(Request $request): JsonResponse
    {
        $k = $this->konteks($request);
        $this->peranBk($k, 'Hanya guru BK yang dapat mengunggah lampiran');
        $berkas = $request->file('file');
        if (! $berkas instanceof UploadedFile || ! $berkas->isValid()) {
            $this->gagal(400, 'file wajib diunggah');
        }
        if ($berkas->getSize() > self::MAKS_LAMPIRAN) {
            $this->gagal(400, 'Ukuran file maksimal 5 MB');
        }
        [$mime, $ext] = self::jenisBerkas($berkas) ?? $this->gagal(400, 'File harus PDF, JPG, atau PNG');
        [$kolom, $indukId] = $this->induk($request->all());

        $path = (string) $berkas->storeAs('bk', 'bk-'.Str::uuid().$ext, 'local');
        $id = (string) Str::uuid();
        try {
            $this->transaksi(function () use ($request, $k, $id, $kolom, $indukId, $path, $mime, $berkas): void {
                DB::table('lampiran_bk')->insert([
                    'id' => $id,
                    $kolom => $indukId,
                    'file_path' => $path,
                    'file_mime' => $mime,
                    'diunggah_oleh' => $k['user']->id,
                    'diunggah_pada' => CarbonImmutable::now('UTC')->format('Y-m-d H:i:s'),
                ]);
                $this->catat($request, $k, 'unggah_lampiran_bk', 'lampiran_bk', $id, null, [
                    $kolom => $indukId, 'file_path' => $path, 'file_mime' => $mime, 'ukuran' => $berkas->getSize(),
                ]);
            });
        } catch (Throwable $e) {
            // Database gagal: jangan tinggalkan berkas yatim di disk.
            Storage::disk('local')->delete($path);
            throw $e;
        }

        return $this->ok('Lampiran diunggah', self::bentukLampiran($this->ambilLampiran($id)), 201);
    }

    /** GET /bk/api/lampiran/{id} — Kepala Sekolah hanya lampiran pengajuan pengembalian. */
    public function unduhLampiran(Request $request, string $id): StreamedResponse
    {
        $k = $this->konteks($request);
        $l = $this->ambilLampiran($this->idValid($id, 'id lampiran'));
        if ($l->pengembalian_id === null) {
            $this->hanyaBk($k);
        }
        $res = $this->kirimBerkas($request, self::teks($l->file_path), basename(self::teks($l->file_path)), self::teks($l->file_mime));
        $res->headers->set('X-Content-Type-Options', 'nosniff');
        $res->headers->set('Cache-Control', 'private, no-store');

        return $res;
    }

    // ─── Surat BK dari template + arsip read-only (K-11) ─────────────

    /** GET /bk/api/surat/pratinjau?pemanggilan_id= | pendampingan_id= | pengembalian_id= */
    public function pratinjauSurat(Request $request): JsonResponse
    {
        $surat = $this->susunSurat($this->konteks($request), $request->query());

        return $this->ok('Data pratinjau surat', $surat['data']);
    }

    /**
     * POST /bk/api/surat — { <induk>_id, tanggal_surat, nomor_surat }.
     * Disimpan ke arsip_surat (read-only); salinan isi surat disimpan sebagai berkas JSON privat.
     * Surat yang sama (induk dan nomor sama) tidak diarsipkan dua kali.
     */
    public function terbitkanSurat(Request $request): JsonResponse
    {
        $k = $this->konteks($request);
        $tanggal = (string) $this->tanggalInput($request->input('tanggal_surat'), 'tanggal_surat', true);
        $nomor = $this->teksInput($request->input('nomor_surat'), 'nomor_surat', false, self::MAKS_NOMOR);
        $surat = $this->susunSurat($k, $request->all());
        if ($nomor === null) {
            $this->gagal(400, 'Nomor surat wajib diisi sebelum surat diterbitkan');
        }
        if ($surat['kolom'] === 'pengembalian_id' && ! in_array($surat['status'], ['disetujui', 'selesai'], true)) {
            $this->gagal(409, 'Surat pengembalian baru bisa diterbitkan setelah disetujui kepala sekolah');
        }

        $awalan = "bk-surat/{$surat['jenis']}/{$surat['id']}/";
        $ada = DB::table('arsip_surat as a')->where('a.nomor_surat', $nomor)->selectRaw(self::SEL_ARSIP)->first();
        if ($ada !== null) {
            if (! str_starts_with(self::teks($ada->file_url), $awalan)) {
                $this->gagal(409, 'Nomor surat sudah dipakai');
            }

            return $this->ok('Surat sudah ada di arsip', [...self::bentukArsip($ada), 'baru' => false]);
        }

        $isi = $surat['data'];
        unset($isi['peringatan_penandatangan']);
        $isi = [...$isi, 'nomor_surat' => $nomor, 'tanggal_surat' => $tanggal];
        $id = (string) Str::uuid();
        $path = "{$awalan}{$id}.json";
        Storage::disk('local')->put($path, (string) json_encode($isi, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));
        try {
            $this->transaksi(function () use ($request, $k, $id, $surat, $nomor, $tanggal, $path): void {
                $siswa = is_array($surat['data']['siswa']) ? self::teks($surat['data']['siswa']['nama_lengkap'] ?? '') : '';
                DB::table('arsip_surat')->insert([
                    'id' => $id,
                    'nomor_surat' => $nomor,
                    'judul' => mb_substr(self::INDUK[$surat['kolom']][2].' - '.$siswa, 0, 255),
                    'kategori' => 'BK - '.mb_substr(self::INDUK[$surat['kolom']][2], 6),
                    'tanggal_surat' => $tanggal,
                    'file_url' => $path,
                    'file_name' => "{$id}.json",
                    'file_mime' => 'application/json',
                    'diunggah_oleh' => $k['user']->id,
                    'created_at' => CarbonImmutable::now('UTC')->format('Y-m-d H:i:s'),
                ]);
                $this->catat($request, $k, 'terbitkan_surat_bk', 'arsip_surat', $id, null, [
                    $surat['kolom'] => $surat['id'], 'jenis_surat' => $surat['jenis'], 'nomor_surat' => $nomor, 'tanggal_surat' => $tanggal,
                ]);
            });
        } catch (Throwable $e) {
            Storage::disk('local')->delete($path);
            throw $e;
        }

        $arsip = DB::table('arsip_surat as a')->where('a.id', $id)->selectRaw(self::SEL_ARSIP)->first();

        return $this->ok('Surat diterbitkan dan diarsipkan', [...self::bentukArsip($arsip), 'baru' => true], 201);
    }

    /** GET /bk/api/surat?pemanggilan_id= | pendampingan_id= | pengembalian_id= (opsional) */
    public function daftarSurat(Request $request): JsonResponse
    {
        $this->hanyaBk($this->konteks($request));
        $awalan = 'bk-surat/';
        $terisi = array_filter(array_keys(self::INDUK), static fn (string $kolom): bool => $request->filled($kolom));
        if ($terisi !== []) {
            [$kolom, $id] = $this->induk($request->query());
            $awalan .= self::INDUK[$kolom][0]."/{$id}/";
        }
        $data = DB::table('arsip_surat as a')->where('a.file_url', 'like', "{$awalan}%")
            ->selectRaw(self::SEL_ARSIP)->orderByDesc('a.created_at')->get()
            ->map(static fn (stdClass $a): array => self::bentukArsip($a))->values()->all();

        return $this->ok('Daftar arsip surat', $data);
    }

    /** GET /bk/api/surat/{id} — beserta salinan isi surat. */
    public function detailSurat(Request $request, string $id): JsonResponse
    {
        $this->hanyaBk($this->konteks($request));
        $id = $this->idValid($id, 'id surat');
        $a = DB::table('arsip_surat as a')->where('a.id', $id)->where('a.file_url', 'like', 'bk-surat/%')
            ->selectRaw(self::SEL_ARSIP)->first();
        if ($a === null) {
            $this->gagal(404, 'Arsip surat tidak ditemukan');
        }
        $isi = Storage::disk('local')->get(self::teks($a->file_url));

        return $this->ok('Detail arsip surat', [
            ...self::bentukArsip($a),
            'data_surat' => is_string($isi) ? json_decode($isi, true) : null,
        ]);
    }

    // ─── Bantuan: konteks dan hak akses ──────────────────────────────

    /** @return array{user: User, peran: string, kepsek: bool} */
    private function konteks(Request $request): array
    {
        $user = $request->user();
        $peran = $user instanceof User ? $user->peran() : [];
        if (! $user instanceof User || (! in_array('bk', $peran, true) && ! in_array('kepala-sekolah', $peran, true))) {
            $this->gagal(403, 'Data BK hanya dapat diakses oleh Guru BK');
        }

        return [
            'user' => $user,
            'peran' => in_array('bk', $peran, true) ? 'bk' : 'kepsek',
            'kepsek' => in_array('kepala-sekolah', $peran, true),
        ];
    }

    /** @param  array{user: User, peran: string, kepsek: bool}  $k */
    private function hanyaBk(array $k): void
    {
        if ($k['peran'] !== 'bk') {
            $this->gagal(403, 'Data BK hanya dapat diakses oleh Guru BK');
        }
    }

    /** @param  array{user: User, peran: string, kepsek: bool}  $k */
    private function bolehMenulis(array $k): void
    {
        if ($k['peran'] !== 'bk') {
            $this->gagal(403, 'Kepala Sekolah hanya dapat memutuskan pengajuan pengembalian');
        }
    }

    /** @param  array{user: User, peran: string, kepsek: bool}  $k */
    private function peranBk(array $k, string $pesan): void
    {
        if ($k['peran'] !== 'bk') {
            $this->gagal(403, $pesan);
        }
    }

    /**
     * @param  array{user: User, peran: string, kepsek: bool}  $k
     * @param  array<string, mixed>|null  $lama
     * @param  array<string, mixed>|null  $baru
     */
    private function catat(Request $request, array $k, string $aksi, string $entitas, string $id, ?array $lama, ?array $baru): void
    {
        $this->audit->catat($k['user'], self::SERVICE, $aksi, $entitas, $id, $lama, $baru, $request->ip());
    }

    /**
     * Jalankan di dalam transaksi; nomor_surat bentrok (UNIQUE) dijawab 409.
     *
     * @template T
     *
     * @param  Closure(): T  $fn
     * @return T
     */
    private function transaksi(Closure $fn): mixed
    {
        try {
            return DB::transaction($fn);
        } catch (QueryException $e) {
            if ($e->getCode() === '23505') {
                $this->gagal(409, 'Nomor surat sudah dipakai');
            }
            throw $e;
        }
    }

    // ─── Bantuan: validasi masukan ───────────────────────────────────

    private function idValid(mixed $nilai, string $nama): string
    {
        $teks = self::teks($nilai);
        if (! Str::isUuid($teks)) {
            $this->gagal(400, "{$nama} tidak valid");
        }

        return $teks;
    }

    private function idOpsional(mixed $nilai, string $nama): ?string
    {
        return $nilai === null || $nilai === '' ? null : $this->idValid($nilai, $nama);
    }

    private function teksInput(mixed $nilai, string $nama, bool $wajib = false, ?int $maks = null): ?string
    {
        if ($nilai === null || (is_scalar($nilai) && trim((string) $nilai) === '')) {
            if ($wajib) {
                $this->gagal(400, "{$nama} wajib diisi");
            }

            return null;
        }
        if (! is_string($nilai)) {
            $this->gagal(400, "{$nama} harus berupa teks");
        }
        $teks = trim($nilai);
        if ($maks !== null && mb_strlen($teks) > $maks) {
            $this->gagal(400, "{$nama} paling panjang {$maks} karakter");
        }

        return $teks;
    }

    /** @param  list<string>  $pilihan */
    private function pilihan(mixed $nilai, string $nama, array $pilihan): string
    {
        if (! is_string($nilai) || ! in_array($nilai, $pilihan, true)) {
            $this->gagal(400, "{$nama} harus salah satu dari ".implode(', ', $pilihan));
        }

        return $nilai;
    }

    private function tanggalInput(mixed $nilai, string $nama, bool $wajib = false): ?string
    {
        if ($nilai === null || $nilai === '') {
            if ($wajib) {
                $this->gagal(400, "{$nama} wajib diisi");
            }

            return null;
        }

        return $this->tanggal($nilai, $nama);
    }

    private function jam(mixed $nilai): ?string
    {
        if ($nilai === null || $nilai === '') {
            return null;
        }
        $teks = self::teks($nilai);
        if (preg_match('/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/', $teks) !== 1) {
            $this->gagal(400, 'jam harus berformat HH:MM');
        }

        return substr($teks, 0, 5);
    }

    private function sesiKe(mixed $nilai): ?int
    {
        if ($nilai === null || $nilai === '') {
            return null;
        }
        $sesi = filter_var($nilai, FILTER_VALIDATE_INT);
        if ($sesi === false || $sesi < 1 || $sesi > 999) {
            $this->gagal(400, 'sesi_ke harus bilangan bulat 1 sampai 999');
        }

        return $sesi;
    }

    /** @return array{0: int, 1: int, 2: int} batas, halaman, offset */
    private function paging(Request $request): array
    {
        $batas = min(max((int) self::teks($request->query('batas')) ?: 50, 1), 200);
        $halaman = max((int) self::teks($request->query('halaman')), 1);

        return [$batas, $halaman, ($halaman - 1) * $batas];
    }

    /** @param  array<string, mixed>  $data */
    private function periksaPeriode(array $data): void
    {
        $mulai = $data['tanggal_mulai'] ?? null;
        $sampai = $data['tanggal_sampai'] ?? null;
        if ($data['jenis'] === 'sementara') {
            if ($mulai === null || $sampai === null) {
                $this->gagal(400, 'Pengembalian sementara wajib mengisi tanggal_mulai dan tanggal_sampai');
            }
            if (self::teks($sampai) < self::teks($mulai)) {
                $this->gagal(400, 'tanggal_sampai tidak boleh sebelum tanggal_mulai');
            }
        } elseif ($sampai !== null) {
            $this->gagal(400, 'Pengembalian permanen tidak memakai tanggal_sampai');
        }
    }

    private function pastikanSiswa(string $siswaId): void
    {
        if (! DB::table('siswa')->where('id', $siswaId)->exists()) {
            $this->gagal(404, 'Siswa tidak ditemukan');
        }
    }

    private function pastikanOrangTua(mixed $orangTuaId, string $siswaId): void
    {
        if (is_string($orangTuaId) && ! DB::table('orang_tua')->where('id', $orangTuaId)->where('siswa_id', $siswaId)->exists()) {
            $this->gagal(400, 'Orang tua tersebut bukan orang tua siswa ini');
        }
    }

    /**
     * Nomor surat dicek saat pengajuan (TC QA): tidak boleh sama dengan nomor
     * pemanggilan atau pengembalian lain, maupun surat yang sudah diarsipkan.
     */
    private function pastikanNomorBebas(mixed $nomor, string $tabel, ?string $id): void
    {
        if (! is_string($nomor)) {
            return;
        }
        $dipakai = false;
        foreach (['pemanggilan_ortu', 'pengembalian_siswa'] as $t) {
            $dipakai = $dipakai || DB::table($t)->where('nomor_surat', $nomor)
                ->when($t === $tabel && $id !== null, static fn (Builder $q) => $q->where('id', '!=', $id))->exists();
        }
        $dipakai = $dipakai || DB::table('arsip_surat')->where('nomor_surat', $nomor)
            ->when($id !== null, static fn (Builder $q) => $q->where('file_url', 'not like', "bk-surat/{$tabel}/{$id}/%"))->exists();
        if ($dipakai) {
            $this->gagal(409, 'Nomor surat sudah dipakai');
        }
    }

    // ─── Bantuan: query catatan ──────────────────────────────────────

    /**
     * Filter daftar pemanggilan/pendampingan: kategori|jenis, siswa_id, dari, sampai.
     *
     * @param  list<string>  $pilihan
     * @return Closure(Builder): Builder
     */
    private function filterUmum(Request $request, string $kolomTanggal, string $kolomPilihan, array $pilihan): Closure
    {
        $nilai = $request->query($kolomPilihan);
        $pilih = $nilai !== null && $nilai !== '' ? $this->pilihan($nilai, $kolomPilihan, $pilihan) : null;
        $siswa = $request->query('siswa_id');
        $siswa = $siswa !== null && $siswa !== '' ? $this->idValid($siswa, 'siswa_id') : null;
        $dari = $this->tanggalOpsional($request, 'dari');
        $sampai = $this->tanggalOpsional($request, 'sampai');

        return static fn (Builder $q): Builder => $q
            ->when($pilih !== null, static fn (Builder $q) => $q->where("p.{$kolomPilihan}", $pilih))
            ->when($siswa !== null, static fn (Builder $q) => $q->where('p.siswa_id', $siswa))
            ->when($dari !== null, static fn (Builder $q) => $q->where($kolomTanggal, '>=', $dari))
            ->when($sampai !== null, static fn (Builder $q) => $q->where($kolomTanggal, '<=', $sampai));
    }

    /**
     * Daftar ber-halaman + ringkasan per status (semua filter kecuali status).
     *
     * @param  literal-string  $select
     * @param  Closure(Builder): Builder  $filter
     * @param  list<string>  $daftarStatus
     */
    private function daftarCatatan(
        Request $request,
        string $tabel,
        string $select,
        Closure $filter,
        array $daftarStatus,
        string $kolomUrut,
        string $pesan,
        bool $diajukanDulu = false,
    ): JsonResponse {
        [$batas, $halaman, $offset] = $this->paging($request);
        $status = $request->query('status');
        $status = $status !== null && $status !== '' ? $this->pilihan($status, 'status', $daftarStatus) : null;

        $dasar = $filter(DB::table("{$tabel} as p"));
        $ringkasan = array_fill_keys($daftarStatus, 0);
        foreach ((clone $dasar)->selectRaw('p.status AS status, COUNT(*) AS jumlah')->groupBy('p.status')->get() as $r) {
            $ringkasan[self::teks($r->status)] = (int) self::teks($r->jumlah);
        }
        $ringkasan['total'] = array_sum($ringkasan);

        $q = $dasar->when($status !== null, static fn (Builder $q) => $q->where('p.status', $status));
        $total = (clone $q)->count();
        $data = $this->joinCatatan($q, $tabel)->selectRaw($select)
            ->when($diajukanDulu, static fn (Builder $q) => $q->orderByRaw("(p.status = 'diajukan') DESC"))
            ->orderByDesc($kolomUrut)->orderByDesc('p.id')->limit($batas)->offset($offset)->get();

        return response()->json([
            'success' => true,
            'message' => $pesan,
            'data' => self::daftar($data),
            'paging' => ['halaman' => $halaman, 'batas' => $batas, 'total' => $total],
            'ringkasan' => $ringkasan,
        ]);
    }

    private function joinCatatan(Builder $q, string $tabel): Builder
    {
        $q->join('siswa as s', 's.id', '=', 'p.siswa_id')->leftJoin('orang_tua as ot', 'ot.id', '=', 'p.orang_tua_id');

        return $tabel === 'pengembalian_siswa'
            ? $q->leftJoin('users as pengaju', 'pengaju.id', '=', 'p.diajukan_oleh')->leftJoin('users as pemutus', 'pemutus.id', '=', 'p.diputuskan_oleh')
            : $q->leftJoin('users as pembuat', 'pembuat.id', '=', 'p.dibuat_oleh');
    }

    /**
     * Satu catatan BK lengkap atau 404.
     *
     * @param  'pemanggilan'|'pendampingan'|'pengembalian'  $jenis
     * @return array<string, mixed>
     */
    private function ambil(string $jenis, string $id): array
    {
        [$tabel, $select, $nama] = match ($jenis) {
            'pemanggilan' => ['pemanggilan_ortu', self::SEL_PEMANGGILAN, 'Pemanggilan'],
            'pendampingan' => ['pendampingan_ortu', self::SEL_PENDAMPINGAN, 'Pendampingan'],
            'pengembalian' => ['pengembalian_siswa', self::SEL_PENGEMBALIAN, 'Pengembalian'],
        };
        $row = $this->joinCatatan(DB::table("{$tabel} as p"), $tabel)->where('p.id', $id)->selectRaw($select)->first();
        if ($row === null) {
            $this->gagal(404, "{$nama} tidak ditemukan");
        }

        return self::baris($row);
    }

    /**
     * Tepat satu dari pemanggilan_id, pendampingan_id, pengembalian_id; induknya harus ada.
     *
     * @param  array<array-key, mixed>  $sumber
     * @return array{0: 'pemanggilan_id'|'pendampingan_id'|'pengembalian_id', 1: string}
     */
    private function induk(array $sumber): array
    {
        $terisi = array_values(array_filter(
            array_keys(self::INDUK),
            static fn (string $k): bool => isset($sumber[$k]) && $sumber[$k] !== '',
        ));
        if (count($terisi) !== 1) {
            $this->gagal(400, 'Isi tepat satu dari pemanggilan_id, pendampingan_id, atau pengembalian_id');
        }
        $kolom = $terisi[0];
        $id = $this->idValid($sumber[$kolom], $kolom);
        [$tabel, $nama] = self::INDUK[$kolom];
        if (! DB::table($tabel)->where('id', $id)->exists()) {
            $this->gagal(404, "{$nama} tidak ditemukan");
        }

        return [$kolom, $id];
    }

    private function ambilLampiran(string $id): stdClass
    {
        $l = DB::table('lampiran_bk as l')->leftJoin('users as u', 'u.id', '=', 'l.diunggah_oleh')
            ->where('l.id', $id)->selectRaw(self::SEL_LAMPIRAN)->first();

        return $l ?? $this->gagal(404, 'Lampiran tidak ditemukan');
    }

    /**
     * Data pengisi template surat untuk satu catatan BK (hanya Guru BK, K-13).
     *
     * @param  array{user: User, peran: string, kepsek: bool}  $k
     * @param  array<array-key, mixed>  $sumber
     * @return array{kolom: 'pemanggilan_id'|'pendampingan_id'|'pengembalian_id', id: string, jenis: string, status: mixed, data: array<string, mixed>}
     */
    private function susunSurat(array $k, array $sumber): array
    {
        $this->peranBk($k, 'Surat BK hanya dapat dibuat oleh Guru BK');
        [$kolom, $id] = $this->induk($sumber);
        $catatan = $this->ambil(match ($kolom) {
            'pemanggilan_id' => 'pemanggilan',
            'pendampingan_id' => 'pendampingan',
            'pengembalian_id' => 'pengembalian',
        }, $id);
        $ortu = is_string($catatan['orang_tua_id'])
            ? DB::table('orang_tua')->where('id', $catatan['orang_tua_id'])->first(['id', 'nama', 'hubungan', 'no_hp'])
            : null;
        $jenis = self::INDUK[$kolom][0];

        return [
            'kolom' => $kolom,
            'id' => $id,
            'jenis' => $jenis,
            'status' => $catatan['status'],
            'data' => [
                'jenis_surat' => $jenis,
                'nomor_surat_usulan' => null,
                'sekolah' => ['nama' => 'SMK Negeri 1 Sigumpar'],
                'siswa' => [
                    'siswa_id' => $catatan['siswa_id'],
                    'nisn' => $catatan['nisn'],
                    'nama_lengkap' => $catatan['nama_siswa'],
                    'nama_kelas' => $catatan['nama_kelas'],
                ],
                'orang_tua' => $ortu !== null ? self::baris($ortu) : null,
                'catatan' => $catatan,
                ...$this->penandatangan($k['user']),
            ],
        ];
    }

    /**
     * Penandatangan surat dari hak akses akun (K-17): Guru BK = akun ini, Kepala Sekolah =
     * satu-satunya akun aktif ber-peran kepala-sekolah yang terhubung ke Data Guru.
     *
     * @return array{penandatangan: array<string, mixed>, kepala_sekolah: array<string, mixed>|null, peringatan_penandatangan: list<string>}
     */
    private function penandatangan(User $user): array
    {
        $peringatan = [];
        $nipBk = self::nip(DB::table('guru')->where('id', $user->guru_id)->value('nip'));
        if ($nipBk === null) {
            $peringatan[] = 'NIP Guru BK belum ada. Hubungkan akun ini ke Data Guru dan isi NIP-nya.';
        }

        $kepsek = User::query()->where('is_aktif', true)->whereNotNull('guru_id')->orderBy('nama_lengkap')->get()
            ->filter(static fn (User $u): bool => in_array('kepala-sekolah', $u->peran(), true))->values();
        $kepalaSekolah = null;
        if ($kepsek->count() === 1) {
            $u = $kepsek->first();
            $kepalaSekolah = [
                'nama' => $u?->nama_lengkap,
                'nip' => self::nip(DB::table('guru')->where('id', $u?->guru_id)->value('nip')),
                'jabatan' => 'Kepala Sekolah',
            ];
            if ($kepalaSekolah['nip'] === null) {
                $peringatan[] = 'NIP Kepala Sekolah belum diisi di Data Guru.';
            }
        } elseif ($kepsek->isEmpty()) {
            $peringatan[] = 'Belum ada guru dengan hak akses Kepala Sekolah di Data Guru. Nama Kepala Sekolah dikosongkan.';
        } else {
            $peringatan[] = 'Lebih dari satu guru memegang hak akses Kepala Sekolah di Data Guru. Sisakan satu supaya nama Kepala Sekolah terisi.';
        }

        return [
            'penandatangan' => ['nama' => $user->nama_lengkap, 'nip' => $nipBk, 'jabatan' => 'Guru BK'],
            'kepala_sekolah' => $kepalaSekolah,
            'peringatan_penandatangan' => $peringatan,
        ];
    }

    // ─── Bantuan: bentuk data ────────────────────────────────────────

    private function okPaging(string $pesan, mixed $data, int $halaman, int $batas, int $total): JsonResponse
    {
        return response()->json([
            'success' => true,
            'message' => $pesan,
            'data' => $data,
            'paging' => ['halaman' => $halaman, 'batas' => $batas, 'total' => $total],
        ]);
    }

    /** @return array<string, mixed> */
    private static function baris(object $r): array
    {
        /** @var array<string, mixed> $a */
        $a = get_object_vars($r);

        return $a;
    }

    /**
     * @param  iterable<mixed>  $rows
     * @return list<array<string, mixed>>
     */
    private static function daftar(iterable $rows): array
    {
        $hasil = [];
        foreach ($rows as $r) {
            $hasil[] = is_object($r) ? self::baris($r) : [];
        }

        return $hasil;
    }

    private static function nip(mixed $nip): ?string
    {
        return is_string($nip) && trim($nip) !== '' ? trim($nip) : null;
    }

    /** @return array{0: string, 1: string}|null MIME dan ekstensi dari isi berkas (magic bytes). */
    private static function jenisBerkas(UploadedFile $berkas): ?array
    {
        $awal = (string) file_get_contents($berkas->getRealPath(), false, null, 0, 8);

        return match (true) {
            str_starts_with($awal, '%PDF-') => ['application/pdf', '.pdf'],
            str_starts_with($awal, "\x89PNG\r\n\x1a\n") => ['image/png', '.png'],
            str_starts_with($awal, "\xFF\xD8\xFF") => ['image/jpeg', '.jpg'],
            default => null,
        };
    }

    /** @return array<string, mixed> */
    private static function bentukLampiran(stdClass $l): array
    {
        return [
            'id' => $l->id,
            'pemanggilan_id' => $l->pemanggilan_id,
            'pendampingan_id' => $l->pendampingan_id,
            'pengembalian_id' => $l->pengembalian_id,
            'file_mime' => $l->file_mime,
            'nama_file' => basename(self::teks($l->file_path)),
            'diunggah_oleh' => $l->diunggah_oleh,
            'nama_pengunggah' => $l->nama_pengunggah,
            'diunggah_pada' => $l->diunggah_pada,
            'url_unduh' => '/bk/api/lampiran/'.self::teks($l->id),
        ];
    }

    /** @return array<string, mixed> */
    private static function bentukArsip(?stdClass $a): array
    {
        $bagian = explode('/', self::teks($a?->file_url));
        $jenis = $bagian[1] ?? '';
        $indukId = $bagian[2] ?? null;
        $hasil = [
            'id' => $a?->id,
            'jenis_surat' => $jenis,
            'pemanggilan_id' => null,
            'pendampingan_id' => null,
            'pengembalian_id' => null,
            'nomor_surat' => $a?->nomor_surat,
            'tanggal_surat' => $a?->tanggal_surat,
            'diterbitkan_oleh' => $a?->diunggah_oleh,
            'diterbitkan_pada' => $a?->diterbitkan_pada,
        ];
        foreach (self::INDUK as $kolom => [$tabel]) {
            if ($tabel === $jenis) {
                $hasil[$kolom] = $indukId;
            }
        }

        return $hasil;
    }
}
