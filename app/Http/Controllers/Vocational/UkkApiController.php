<?php

namespace App\Http\Controllers\Vocational;

use App\Http\Controllers\Concerns\ApiJson;
use App\Http\Controllers\Concerns\DataRombel;
use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Database\Query\Builder;
use Illuminate\Database\Query\JoinClause;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use stdClass;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * API JSON UKK `/vokasi/api/ukk/*` — aturan sama dengan `/api/vocational/ukk/*` sistem lama,
 * disesuaikan dengan skema PDM v2:
 *
 * - Soal UKK dibuat per rombel; progres dan nilai siswa selalu menunjuk satu soal.
 * - Bobot nilai disimpan per tahun ajaran di `pengaturan_ukk` (default 70/30) dan berlaku untuk semua penguji.
 * - Nilai akhir dihitung server dari bobot tersimpan, tidak disimpan.
 */
final class UkkApiController extends Controller
{
    use ApiJson;
    use DataRombel;

    public const BOBOT_DEFAULT = ['bobot_praktik' => 70.0, 'bobot_sikap' => 30.0];

    private const DOKUMEN_SOAL = [
        'application/pdf' => 'pdf',
        'application/msword' => 'doc',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document' => 'docx',
    ];

    private const BERKAS_SERTIFIKAT = [
        ...self::DOKUMEN_SOAL,
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp',
    ];

    private const MAKS_BERKAS = 20 * 1024 * 1024;

    // ─── Soal ─────────────────────────────────────────────────────────

    /** GET /vokasi/api/ukk/soal?tahun_ajaran_id=&kelas_id= */
    public function soal(Request $request): JsonResponse
    {
        $q = DB::table('soal_ukk as su')
            ->join('kelas_tahun_ajaran as kta', 'kta.id', '=', 'su.kelas_tahun_ajaran_id')
            ->join('kelas as k', 'k.id', '=', 'kta.kelas_id')
            ->join('tahun_ajaran as ta', 'ta.id', '=', 'kta.tahun_ajaran_id')
            ->where('kta.tahun_ajaran_id', $this->tahunAjaran($request->query('tahun_ajaran_id'))->id);
        $kelasId = self::teks($request->query('kelas_id'));
        if ($kelasId !== '') {
            $q->where('su.kelas_tahun_ajaran_id', $this->rombel($kelasId)->id);
        }
        $data = $q->orderBy('k.nama_kelas')->orderBy('su.judul_tugas')
            ->get(['su.id', 'su.kelas_tahun_ajaran_id', 'k.nama_kelas', 'ta.label', 'su.judul_tugas', 'su.instruksi', 'su.link_lampiran', 'su.file_nama', 'su.file_path'])
            ->map(static fn (stdClass $r): array => [
                'id' => self::teks($r->id),
                'kelas_id' => self::teks($r->kelas_tahun_ajaran_id),
                'nama_kelas' => self::teks($r->nama_kelas),
                'tahun_ajaran' => self::teks($r->label),
                'judul_tugas' => self::teks($r->judul_tugas),
                'instruksi' => self::teks($r->instruksi),
                'lampiran' => self::teksAtauNull($r->link_lampiran),
                'file_nama' => self::teksAtauNull($r->file_nama),
                'ada_file' => self::teks($r->file_path) !== '',
            ])->values()->all();

        return $this->ok('Soal UKK', $data);
    }

    /** POST /vokasi/api/ukk/soal (multipart: kelas_id, judul_tugas, instruksi, lampiran?, file?) */
    public function simpanSoal(Request $request): JsonResponse
    {
        $rombel = $this->rombel($request->input('kelas_id'));
        $judul = $this->teksWajib($request->input('judul_tugas'), 'Judul tugas wajib diisi', 255, 'Judul tugas');
        $instruksi = $this->teksWajib($request->input('instruksi'), 'Instruksi kerja wajib diisi', 10000, 'Instruksi');
        $link = $this->link($request->input('lampiran'), 'Link dokumen pendukung');
        $file = $this->berkasOpsional($request, 'file', self::DOKUMEN_SOAL, self::MAKS_BERKAS, 'Dokumen harus PDF, DOC, atau DOCX maksimal 20 MB');

        $id = (string) Str::uuid();
        DB::table('soal_ukk')->insert([
            'id' => $id,
            'kelas_tahun_ajaran_id' => $rombel->id,
            'judul_tugas' => $judul,
            'instruksi' => $instruksi,
            'link_lampiran' => $link,
            'file_path' => $file === null ? null : $this->simpanBerkas($file, 'ukk/soal', self::DOKUMEN_SOAL),
            'file_nama' => $file === null ? null : mb_substr($file->getClientOriginalName(), 0, 255),
            'file_mime' => $file?->getMimeType(),
        ]);

        return $this->ok('Soal UKK berhasil disimpan', ['id' => $id], 201);
    }

    /** GET /vokasi/api/ukk/soal/{id}/berkas?unduh=1 */
    public function berkasSoal(Request $request, string $id): StreamedResponse
    {
        $r = $this->baris('soal_ukk', $id, 'Soal UKK tidak ditemukan');

        return $this->kirimBerkas($request, self::teksAtauNull($r->file_path), self::teksAtauNull($r->file_nama), self::teksAtauNull($r->file_mime));
    }

    // ─── Progres ──────────────────────────────────────────────────────

    /** GET /vokasi/api/ukk/progres?tahun_ajaran_id=&kelas_id= */
    public function progres(Request $request): JsonResponse
    {
        $q = $this->querySoalSiswa('progres_ukk as x', $request);
        $data = $q->orderByDesc('x.tanggal')->orderBy('s.nama_lengkap')
            ->get(['x.id', 'x.siswa_id', 's.nama_lengkap', 's.nisn', 'su.kelas_tahun_ajaran_id', 'k.nama_kelas', 'x.soal_id', 'su.judul_tugas', 'x.tahap', 'x.deskripsi', 'x.link_bukti', 'x.tanggal'])
            ->map(static fn (stdClass $r): array => [
                ...self::petaSiswaSoal($r),
                'tahap' => self::teks($r->tahap),
                'deskripsi' => self::teksAtauNull($r->deskripsi),
                'link_bukti' => self::teksAtauNull($r->link_bukti),
                'tanggal' => substr(self::teks($r->tanggal), 0, 10),
            ])->values()->all();

        return $this->ok('Progres UKK', $data);
    }

    /** POST /vokasi/api/ukk/progres {kelas_id, siswa_id, soal_id, tahap, deskripsi, link_bukti?, tanggal?} */
    public function simpanProgres(Request $request): JsonResponse
    {
        [$siswaId, $soalId] = $this->siswaDanSoal($request);
        $tahap = $this->teksWajib($request->input('tahap'), 'Tahap / kegiatan wajib diisi', 255, 'Tahap');
        $deskripsi = $this->teksWajib($request->input('deskripsi'), 'Deskripsi progres wajib diisi', 5000, 'Deskripsi');
        $link = $this->link($request->input('link_bukti'), 'Link bukti');
        $tanggal = self::teks($request->input('tanggal')) === '' ? now()->toDateString() : $this->tanggal($request->input('tanggal'));

        $id = (string) Str::uuid();
        DB::table('progres_ukk')->insert(['id' => $id, 'siswa_id' => $siswaId, 'soal_id' => $soalId, 'tahap' => $tahap, 'deskripsi' => $deskripsi, 'link_bukti' => $link, 'tanggal' => $tanggal]);

        return $this->ok('Progres UKK berhasil disimpan', ['id' => $id], 201);
    }

    /** DELETE /vokasi/api/ukk/progres/{id} */
    public function hapusProgres(string $id): JsonResponse
    {
        $this->baris('progres_ukk', $id, 'Progres UKK tidak ditemukan');
        DB::table('progres_ukk')->where('id', $id)->delete();

        return $this->ok('Progres UKK berhasil dihapus', null);
    }

    // ─── Bobot & nilai ────────────────────────────────────────────────

    /** GET /vokasi/api/ukk/bobot?tahun_ajaran_id= */
    public function bobot(Request $request): JsonResponse
    {
        return $this->ok('Bobot UKK', self::bobotTahun(self::teks($this->tahunAjaran($request->query('tahun_ajaran_id'))->id)));
    }

    /** PUT /vokasi/api/ukk/bobot {tahun_ajaran_id?, bobot_praktik, bobot_sikap} */
    public function simpanBobot(Request $request): JsonResponse
    {
        $ta = self::teks($this->tahunAjaran($request->input('tahun_ajaran_id'))->id);
        $praktik = $this->nilai100($request->input('bobot_praktik'), 'bobot_praktik dan bobot_sikap wajib berupa angka 0 sampai 100');
        $sikap = $this->nilai100($request->input('bobot_sikap'), 'bobot_praktik dan bobot_sikap wajib berupa angka 0 sampai 100');
        $total = $praktik + $sikap;
        if (abs($total - 100) > 0.001) {
            $this->gagal(400, 'Total bobot harus 100%, diterima '.$total.'%');
        }
        /** @var User $user */
        $user = $request->user();
        DB::table('pengaturan_ukk')->upsert(
            [['tahun_ajaran_id' => $ta, 'bobot_praktik' => $praktik, 'bobot_sikap' => $sikap, 'updated_by' => $user->id]],
            ['tahun_ajaran_id'],
            ['bobot_praktik', 'bobot_sikap', 'updated_by'],
        );

        return $this->ok('Bobot UKK tersimpan', self::bobotTahun($ta));
    }

    /** GET /vokasi/api/ukk/nilai?tahun_ajaran_id=&kelas_id= */
    public function nilai(Request $request): JsonResponse
    {
        $ta = self::teks($this->tahunAjaran($request->query('tahun_ajaran_id'))->id);
        $bobot = self::bobotTahun($ta);
        $q = $this->querySoalSiswa('nilai_ukk as x', $request);
        $data = $q->orderBy('s.nama_lengkap')->orderBy('su.judul_tugas')
            ->get(['x.id', 'x.siswa_id', 's.nama_lengkap', 's.nisn', 'su.kelas_tahun_ajaran_id', 'k.nama_kelas', 'x.soal_id', 'su.judul_tugas', 'x.nilai_praktik', 'x.nilai_sikap', 'x.catatan_penguji'])
            ->map(static fn (stdClass $r): array => [
                ...self::petaSiswaSoal($r),
                'nilai_praktik' => self::angka($r->nilai_praktik),
                'nilai_sikap' => self::angka($r->nilai_sikap),
                'bobot_praktik' => $bobot['bobot_praktik'],
                'bobot_sikap' => $bobot['bobot_sikap'],
                'nilai_akhir' => self::akhir($r, $bobot),
                'catatan_penguji' => self::teksAtauNull($r->catatan_penguji),
            ])->values()->all();

        return $this->ok('Nilai UKK', $data);
    }

    /** POST /vokasi/api/ukk/nilai {kelas_id, siswa_id, soal_id, nilai_praktik, nilai_sikap, catatan_penguji?} — siswa+soal sama memperbarui. */
    public function simpanNilai(Request $request): JsonResponse
    {
        [$siswaId, $soalId] = $this->siswaDanSoal($request);
        $praktik = $this->nilai100($request->input('nilai_praktik'), 'Nilai praktik dan sikap harus angka 0 sampai 100');
        $sikap = $this->nilai100($request->input('nilai_sikap'), 'Nilai praktik dan sikap harus angka 0 sampai 100');
        $catatan = $this->teksOpsional($request->input('catatan_penguji'), 2000, 'Catatan penguji');

        /** @var User $user */
        $user = $request->user();
        DB::table('nilai_ukk')->upsert(
            [['id' => (string) Str::uuid(), 'siswa_id' => $siswaId, 'soal_id' => $soalId, 'nilai_praktik' => $praktik, 'nilai_sikap' => $sikap, 'catatan_penguji' => $catatan, 'dinilai_oleh' => $user->id]],
            ['siswa_id', 'soal_id'],
            ['nilai_praktik', 'nilai_sikap', 'catatan_penguji', 'dinilai_oleh'],
        );
        $ta = self::teks(DB::table('soal_ukk as su')->join('kelas_tahun_ajaran as kta', 'kta.id', '=', 'su.kelas_tahun_ajaran_id')->where('su.id', $soalId)->value('kta.tahun_ajaran_id'));
        $bobot = self::bobotTahun($ta);

        return $this->ok('Nilai UKK berhasil disimpan', ['nilai_akhir' => round(($praktik * $bobot['bobot_praktik'] + $sikap * $bobot['bobot_sikap']) / 100, 2)], 201);
    }

    /** DELETE /vokasi/api/ukk/nilai/{id} */
    public function hapusNilai(string $id): JsonResponse
    {
        $this->baris('nilai_ukk', $id, 'Nilai UKK tidak ditemukan');
        DB::table('nilai_ukk')->where('id', $id)->delete();

        return $this->ok('Nilai UKK berhasil dihapus', null);
    }

    // ─── Sertifikat ───────────────────────────────────────────────────

    /** GET /vokasi/api/ukk/sertifikat?tahun_ajaran_id=&kelas_id= — sertifikat siswa yang terdaftar di rombel tahun ajaran itu. */
    public function sertifikat(Request $request): JsonResponse
    {
        $ta = $this->tahunAjaran($request->query('tahun_ajaran_id'));
        $q = DB::table('sertifikat_ukk as x')
            ->join('siswa as s', 's.id', '=', 'x.siswa_id')
            ->joinSub($this->kelasSiswa(), 'ks', static fn (JoinClause $j): JoinClause => $j->on('ks.siswa_id', '=', 'x.siswa_id'))
            ->where('ks.tahun_ajaran_id', $ta->id);
        $kelasId = self::teks($request->query('kelas_id'));
        if ($kelasId !== '') {
            $q->where('ks.kelas_id', $this->rombel($kelasId)->id);
        }
        $data = $q->orderByDesc('x.tanggal_terbit')->orderBy('s.nama_lengkap')
            ->get(['x.id', 'x.siswa_id', 's.nama_lengkap', 's.nisn', 'ks.kelas_id', 'ks.nama_kelas', 'x.nomor_sertifikat', 'x.tanggal_terbit', 'x.predikat', 'x.catatan', 'x.file_nama', 'x.file_path'])
            ->map(static fn (stdClass $r): array => [
                'id' => self::teks($r->id),
                'siswa_id' => self::teks($r->siswa_id),
                'nama_siswa' => self::teks($r->nama_lengkap),
                'nisn' => self::teksAtauNull($r->nisn),
                'kelas_id' => self::teks($r->kelas_id),
                'nama_kelas' => self::teks($r->nama_kelas),
                'nomor_sertifikat' => self::teks($r->nomor_sertifikat),
                'tanggal_terbit' => self::teksAtauNull($r->tanggal_terbit),
                'predikat' => self::teksAtauNull($r->predikat),
                'catatan' => self::teksAtauNull($r->catatan),
                'file_nama' => self::teksAtauNull($r->file_nama),
                'ada_file' => self::teks($r->file_path) !== '',
            ])->values()->all();

        return $this->ok('Sertifikat UKK', $data);
    }

    /** POST /vokasi/api/ukk/sertifikat (multipart: kelas_id, siswa_id, nomor_sertifikat, catatan?, file?) */
    public function simpanSertifikat(Request $request): JsonResponse
    {
        $rombel = $this->rombel($request->input('kelas_id'));
        $siswaId = $this->siswaDiRombel(self::teks($rombel->id), $request->input('siswa_id'));
        $nomor = $this->teksWajib($request->input('nomor_sertifikat'), 'Nomor sertifikat wajib diisi', 100, 'Nomor sertifikat');
        if (DB::table('sertifikat_ukk')->whereRaw('LOWER(nomor_sertifikat) = LOWER(?)', [$nomor])->exists()) {
            $this->gagal(409, 'Nomor sertifikat sudah dipakai');
        }
        $tanggal = self::teks($request->input('tanggal_terbit')) === '' ? now()->toDateString() : $this->tanggal($request->input('tanggal_terbit'), 'Tanggal terbit');
        $file = $this->berkasOpsional($request, 'file', self::BERKAS_SERTIFIKAT, self::MAKS_BERKAS, 'Berkas harus PDF, DOC, DOCX, JPG, PNG, atau WEBP maksimal 20 MB');

        $id = (string) Str::uuid();
        DB::table('sertifikat_ukk')->insert([
            'id' => $id,
            'siswa_id' => $siswaId,
            'nomor_sertifikat' => $nomor,
            'tanggal_terbit' => $tanggal,
            'predikat' => $this->teksOpsional($request->input('predikat'), 50, 'Predikat'),
            'catatan' => $this->teksOpsional($request->input('catatan'), 2000, 'Catatan'),
            'file_path' => $file === null ? null : $this->simpanBerkas($file, 'ukk/sertifikat', self::BERKAS_SERTIFIKAT),
            'file_nama' => $file === null ? null : mb_substr($file->getClientOriginalName(), 0, 255),
            'file_mime' => $file?->getMimeType(),
        ]);

        return $this->ok('Sertifikat UKK berhasil disimpan', ['id' => $id], 201);
    }

    /** GET /vokasi/api/ukk/sertifikat/{id}/berkas?unduh=1 */
    public function berkasSertifikat(Request $request, string $id): StreamedResponse
    {
        $r = $this->baris('sertifikat_ukk', $id, 'Sertifikat tidak ditemukan');

        return $this->kirimBerkas($request, self::teksAtauNull($r->file_path), self::teksAtauNull($r->file_nama), self::teksAtauNull($r->file_mime));
    }

    /** DELETE /vokasi/api/ukk/sertifikat/{id} */
    public function hapusSertifikat(string $id): JsonResponse
    {
        $r = $this->baris('sertifikat_ukk', $id, 'Sertifikat tidak ditemukan');
        DB::table('sertifikat_ukk')->where('id', $id)->delete();
        $this->hapusBerkas(self::teksAtauNull($r->file_path));

        return $this->ok('Sertifikat berhasil dihapus', null);
    }

    // ─── Bantuan ──────────────────────────────────────────────────────

    /** @return array{bobot_praktik: float, bobot_sikap: float, tersimpan: bool} */
    public static function bobotTahun(string $tahunAjaranId): array
    {
        $r = DB::table('pengaturan_ukk')->where('tahun_ajaran_id', $tahunAjaranId)->first();

        return $r === null ? [...self::BOBOT_DEFAULT, 'tersimpan' => false] : [
            'bobot_praktik' => (float) self::teks($r->bobot_praktik),
            'bobot_sikap' => (float) self::teks($r->bobot_sikap),
            'tersimpan' => true,
        ];
    }

    /** @param array{bobot_praktik: float, bobot_sikap: float, tersimpan: bool} $bobot */
    public static function akhir(stdClass $r, array $bobot): float
    {
        return round(((self::angka($r->nilai_praktik) ?? 0) * $bobot['bobot_praktik'] + (self::angka($r->nilai_sikap) ?? 0) * $bobot['bobot_sikap']) / 100, 2);
    }

    /** Query progres/nilai dengan siswa, soal, dan kelas soal; disaring tahun ajaran (dan kelas) dari request. */
    public function querySoalSiswa(string $tabel, Request $request): Builder
    {
        $q = DB::table($tabel)
            ->join('siswa as s', 's.id', '=', 'x.siswa_id')
            ->join('soal_ukk as su', 'su.id', '=', 'x.soal_id')
            ->join('kelas_tahun_ajaran as kta', 'kta.id', '=', 'su.kelas_tahun_ajaran_id')
            ->join('kelas as k', 'k.id', '=', 'kta.kelas_id')
            ->where('kta.tahun_ajaran_id', $this->tahunAjaran($request->query('tahun_ajaran_id'))->id);
        $kelasId = self::teks($request->query('kelas_id'));
        if ($kelasId !== '') {
            $q->where('su.kelas_tahun_ajaran_id', $this->rombel($kelasId)->id);
        }

        return $q;
    }

    /** @return array<string, mixed> */
    public static function petaSiswaSoal(stdClass $r): array
    {
        return [
            'id' => self::teks($r->id),
            'siswa_id' => self::teks($r->siswa_id),
            'nama_siswa' => self::teks($r->nama_lengkap),
            'nisn' => self::teksAtauNull($r->nisn),
            'kelas_id' => self::teks($r->kelas_tahun_ajaran_id),
            'nama_kelas' => self::teks($r->nama_kelas),
            'soal_id' => self::teks($r->soal_id),
            'judul_tugas' => self::teks($r->judul_tugas),
        ];
    }

    /** @return array{0: string, 1: string} siswa aktif rombel + soal milik rombel itu */
    private function siswaDanSoal(Request $request): array
    {
        $rombel = $this->rombel($request->input('kelas_id'));
        $siswaId = $this->siswaDiRombel(self::teks($rombel->id), $request->input('siswa_id'));
        $soalId = self::teks($request->input('soal_id'));
        if ($soalId === '') {
            $this->gagal(400, 'Soal UKK wajib dipilih');
        }
        $soal = $this->baris('soal_ukk', $soalId, 'Soal UKK tidak ditemukan');
        if ($soal->kelas_tahun_ajaran_id !== $rombel->id) {
            $this->gagal(400, 'Soal UKK tidak sesuai dengan kelas yang dipilih');
        }

        return [$siswaId, $soalId];
    }
}
