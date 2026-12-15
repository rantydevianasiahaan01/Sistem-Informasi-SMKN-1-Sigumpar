<?php

namespace App\Http\Controllers\Academic;

use App\Http\Controllers\Controller;
use Illuminate\Database\Query\JoinClause;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

final class KelasController extends Controller
{
    public function index(): Response
    {
        $tahunAktif = DB::table('tahun_ajaran')->where('is_active', true)->first();

        $kelas = DB::table('kelas')
            ->leftJoin('kelas_tahun_ajaran as kta', function (JoinClause $join) use ($tahunAktif): void {
                $join->on('kta.kelas_id', '=', 'kelas.id')
                    ->where('kta.tahun_ajaran_id', '=', $tahunAktif?->id);
            })
            ->leftJoin('guru', 'guru.id', '=', 'kta.wali_kelas_guru_id')
            ->select([
                'kelas.id',
                'kelas.nama_kelas',
                'kelas.tingkat',
                'kelas.jurusan',
                'kta.id as rombel_id',
                'kta.wali_kelas_guru_id',
                'guru.nama_lengkap as wali_kelas_nama',
            ])
            ->orderBy('kelas.tingkat')
            ->orderBy('kelas.nama_kelas')
            ->get()
            ->map(static fn (object $row): array => (array) $row)
            ->values()
            ->all();

        $guru = DB::table('guru')
            ->select(['id', 'nama_lengkap', 'nip'])
            ->orderBy('nama_lengkap')
            ->get()
            ->map(static fn (object $row): array => (array) $row)
            ->values()
            ->all();

        return Inertia::render('Academic/Kelas/Index', [
            'kelas' => $kelas,
            'guru' => $guru,
            'tahunAktif' => $tahunAktif !== null ? (array) $tahunAktif : null,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'nama_kelas' => ['required', 'string', 'max:50'],
            'tingkat' => ['required', 'string', 'max:10'],
            'jurusan' => ['nullable', 'string', 'max:100'],
            'wali_kelas_guru_id' => ['nullable', 'uuid', 'exists:guru,id'],
        ]);

        DB::transaction(function () use ($request, $validated): void {
            $kelasId = (string) Str::uuid();
            DB::table('kelas')->insert([
                'id' => $kelasId,
                'nama_kelas' => $request->string('nama_kelas')->trim()->value(),
                'tingkat' => $request->string('tingkat')->trim()->value(),
                'jurusan' => $validated['jurusan'] ?? null,
            ]);

            $tahunAktifId = DB::table('tahun_ajaran')->where('is_active', true)->value('id');
            if ($tahunAktifId !== null) {
                DB::table('kelas_tahun_ajaran')->insert([
                    'id' => (string) Str::uuid(),
                    'kelas_id' => $kelasId,
                    'tahun_ajaran_id' => $tahunAktifId,
                    'wali_kelas_guru_id' => $validated['wali_kelas_guru_id'] ?? null,
                ]);
            }
        });

        return back()->with('sukses', 'Data kelas berhasil ditambahkan.');
    }

    public function update(Request $request, string $id): RedirectResponse
    {
        $validated = $request->validate([
            'nama_kelas' => ['required', 'string', 'max:50'],
            'tingkat' => ['required', 'string', 'max:10'],
            'jurusan' => ['nullable', 'string', 'max:100'],
            'wali_kelas_guru_id' => ['nullable', 'uuid', 'exists:guru,id'],
        ]);

        DB::transaction(function () use ($request, $validated, $id): void {
            DB::table('kelas')->where('id', $id)->update([
                'nama_kelas' => $request->string('nama_kelas')->trim()->value(),
                'tingkat' => $request->string('tingkat')->trim()->value(),
                'jurusan' => $validated['jurusan'] ?? null,
            ]);

            $tahunAktifId = DB::table('tahun_ajaran')->where('is_active', true)->value('id');
            if ($tahunAktifId !== null) {
                $rombel = DB::table('kelas_tahun_ajaran')
                    ->where('kelas_id', $id)
                    ->where('tahun_ajaran_id', $tahunAktifId)
                    ->first();

                if ($rombel === null) {
                    DB::table('kelas_tahun_ajaran')->insert([
                        'id' => (string) Str::uuid(),
                        'kelas_id' => $id,
                        'tahun_ajaran_id' => $tahunAktifId,
                        'wali_kelas_guru_id' => $validated['wali_kelas_guru_id'] ?? null,
                    ]);
                } else {
                    DB::table('kelas_tahun_ajaran')->where('id', $rombel->id)->update([
                        'wali_kelas_guru_id' => $validated['wali_kelas_guru_id'] ?? null,
                    ]);
                }
            }
        });

        return back()->with('sukses', 'Data kelas berhasil diperbarui.');
    }

    public function destroy(string $id): RedirectResponse
    {
        if (DB::table('kelas_tahun_ajaran')->where('kelas_id', $id)->exists()) {
            return back()->with('error', 'Kelas masih terhubung dengan rombel tahun ajaran.');
        }

        DB::table('kelas')->where('id', $id)->delete();

        return back()->with('sukses', 'Data kelas berhasil dihapus.');
    }
}
