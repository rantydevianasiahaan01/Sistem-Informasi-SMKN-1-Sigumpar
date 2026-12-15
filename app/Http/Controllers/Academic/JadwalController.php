<?php

namespace App\Http\Controllers\Academic;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

final class JadwalController extends Controller
{
    public function index(): Response
    {
        $tahunAktif = DB::table('tahun_ajaran')->where('is_active', true)->first();
        $tahunAktifId = $tahunAktif?->id;

        $pengampu = DB::table('pengampu as p')
            ->join('mata_pelajaran as m', 'm.id', '=', 'p.mapel_id')
            ->join('kelas_tahun_ajaran as kta', 'kta.id', '=', 'p.kelas_tahun_ajaran_id')
            ->join('kelas as k', 'k.id', '=', 'kta.kelas_id')
            ->join('guru as g', 'g.id', '=', 'p.guru_id')
            ->when(
                $tahunAktifId !== null,
                static fn ($q) => $q->where('kta.tahun_ajaran_id', $tahunAktifId)
            )
            ->select([
                'p.id',
                'p.mapel_id',
                'p.kelas_tahun_ajaran_id',
                'p.guru_id',
                'm.nama_mapel',
                'k.nama_kelas',
                'g.nama_lengkap as guru_nama',
            ])
            ->orderBy('k.nama_kelas')
            ->orderBy('m.nama_mapel')
            ->get()
            ->map(static fn (object $row): array => (array) $row)
            ->values()
            ->all();

        $jadwal = DB::table('jadwal_mengajar as j')
            ->join('pengampu as p', 'p.id', '=', 'j.pengampu_id')
            ->join('mata_pelajaran as m', 'm.id', '=', 'p.mapel_id')
            ->join('kelas_tahun_ajaran as kta', 'kta.id', '=', 'p.kelas_tahun_ajaran_id')
            ->join('kelas as k', 'k.id', '=', 'kta.kelas_id')
            ->join('guru as g', 'g.id', '=', 'p.guru_id')
            ->when(
                $tahunAktifId !== null,
                static fn ($q) => $q->where('kta.tahun_ajaran_id', $tahunAktifId)
            )
            ->select([
                'j.id',
                'j.pengampu_id',
                'j.hari',
                'j.jam_ke',
                'j.ruang',
                'j.waktu_mulai',
                'j.waktu_berakhir',
                'm.nama_mapel',
                'k.nama_kelas',
                'g.nama_lengkap as guru_nama',
            ])
            ->orderBy('j.hari')
            ->orderBy('j.waktu_mulai')
            ->get()
            ->map(static fn (object $row): array => (array) $row)
            ->values()
            ->all();

        $mapel = DB::table('mata_pelajaran')
            ->select(['id', 'nama_mapel'])
            ->orderBy('nama_mapel')
            ->get()
            ->map(static fn (object $row): array => (array) $row)
            ->values()
            ->all();

        $rombel = DB::table('kelas_tahun_ajaran as kta')
            ->join('kelas as k', 'k.id', '=', 'kta.kelas_id')
            ->when(
                $tahunAktifId !== null,
                static fn ($q) => $q->where('kta.tahun_ajaran_id', $tahunAktifId)
            )
            ->select(['kta.id', 'k.nama_kelas', 'k.tingkat'])
            ->orderBy('k.tingkat')
            ->orderBy('k.nama_kelas')
            ->get()
            ->map(static fn (object $row): array => (array) $row)
            ->values()
            ->all();

        $guru = DB::table('guru')
            ->select(['id', 'nama_lengkap'])
            ->orderBy('nama_lengkap')
            ->get()
            ->map(static fn (object $row): array => (array) $row)
            ->values()
            ->all();

        return Inertia::render('Academic/Jadwal/Index', [
            'pengampu' => $pengampu,
            'jadwal' => $jadwal,
            'mapel' => $mapel,
            'rombel' => $rombel,
            'guru' => $guru,
            'tahunAktif' => $tahunAktif !== null ? (array) $tahunAktif : null,
        ]);
    }

    public function storePengampu(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'mapel_id' => ['required', 'uuid', 'exists:mata_pelajaran,id'],
            'kelas_tahun_ajaran_id' => ['required', 'uuid', 'exists:kelas_tahun_ajaran,id'],
            'guru_id' => ['required', 'uuid', 'exists:guru,id'],
        ]);

        $duplikat = DB::table('pengampu')
            ->where('mapel_id', $validated['mapel_id'])
            ->where('kelas_tahun_ajaran_id', $validated['kelas_tahun_ajaran_id'])
            ->exists();

        if ($duplikat) {
            return back()->with('error', 'Mata pelajaran pada rombel tersebut sudah memiliki guru pengampu.');
        }

        DB::table('pengampu')->insert([
            'id' => (string) Str::uuid(),
            'mapel_id' => $validated['mapel_id'],
            'kelas_tahun_ajaran_id' => $validated['kelas_tahun_ajaran_id'],
            'guru_id' => $validated['guru_id'],
        ]);

        return back()->with('sukses', 'Pengampu berhasil ditambahkan.');
    }

    public function destroyPengampu(string $id): RedirectResponse
    {
        if (
            DB::table('jadwal_mengajar')->where('pengampu_id', $id)->exists()
            || DB::table('catatan_mengajar')->where('pengampu_id', $id)->exists()
            || DB::table('nilai_siswa')->where('pengampu_id', $id)->exists()
        ) {
            return back()->with('error', 'Pengampu masih digunakan pada jadwal, catatan mengajar, atau nilai.');
        }

        DB::table('pengampu')->where('id', $id)->delete();

        return back()->with('sukses', 'Pengampu berhasil dihapus.');
    }

    public function storeJadwal(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'pengampu_id' => ['required', 'uuid', 'exists:pengampu,id'],
            'hari' => ['required', Rule::in(['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'])],
            'jam_ke' => ['nullable', 'integer', 'min:1', 'max:15'],
            'ruang' => ['nullable', 'string', 'max:50'],
            'waktu_mulai' => ['required', 'date_format:H:i'],
            'waktu_berakhir' => ['required', 'date_format:H:i', 'after:waktu_mulai'],
        ]);

        DB::table('jadwal_mengajar')->insert([
            'id' => (string) Str::uuid(),
            'pengampu_id' => $validated['pengampu_id'],
            'hari' => $validated['hari'],
            'jam_ke' => $validated['jam_ke'] ?? null,
            'ruang' => $validated['ruang'] ?? null,
            'waktu_mulai' => $validated['waktu_mulai'],
            'waktu_berakhir' => $validated['waktu_berakhir'],
        ]);

        return back()->with('sukses', 'Jadwal mengajar berhasil ditambahkan.');
    }

    public function updateJadwal(Request $request, string $id): RedirectResponse
    {
        $validated = $request->validate([
            'pengampu_id' => ['required', 'uuid', 'exists:pengampu,id'],
            'hari' => ['required', Rule::in(['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'])],
            'jam_ke' => ['nullable', 'integer', 'min:1', 'max:15'],
            'ruang' => ['nullable', 'string', 'max:50'],
            'waktu_mulai' => ['required', 'date_format:H:i'],
            'waktu_berakhir' => ['required', 'date_format:H:i', 'after:waktu_mulai'],
        ]);

        DB::table('jadwal_mengajar')->where('id', $id)->update([
            'pengampu_id' => $validated['pengampu_id'],
            'hari' => $validated['hari'],
            'jam_ke' => $validated['jam_ke'] ?? null,
            'ruang' => $validated['ruang'] ?? null,
            'waktu_mulai' => $validated['waktu_mulai'],
            'waktu_berakhir' => $validated['waktu_berakhir'],
        ]);

        return back()->with('sukses', 'Jadwal mengajar berhasil diperbarui.');
    }

    public function destroyJadwal(string $id): RedirectResponse
    {
        DB::table('jadwal_mengajar')->where('id', $id)->delete();

        return back()->with('sukses', 'Jadwal mengajar berhasil dihapus.');
    }
}
