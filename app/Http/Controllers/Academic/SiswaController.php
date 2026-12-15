<?php

namespace App\Http\Controllers\Academic;

use App\Http\Controllers\Controller;
use Illuminate\Database\Query\Builder;
use Illuminate\Database\Query\JoinClause;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

final class SiswaController extends Controller
{
    public function index(): Response
    {
        $tahunAktifId = DB::table('tahun_ajaran')->where('is_active', true)->value('id');

        $siswa = DB::table('siswa')
            ->leftJoin('siswa_kelas_tahun_ajaran as skta', 'skta.siswa_id', '=', 'siswa.id')
            ->leftJoin('kelas_tahun_ajaran as kta', function (JoinClause $join) use ($tahunAktifId): void {
                $join->on('kta.id', '=', 'skta.kelas_tahun_ajaran_id')
                    ->where('kta.tahun_ajaran_id', '=', $tahunAktifId);
            })
            ->leftJoin('kelas', 'kelas.id', '=', 'kta.kelas_id')
            ->select([
                'siswa.id',
                'siswa.nisn',
                'siswa.nama_lengkap',
                'siswa.jenis_kelamin',
                'skta.kelas_tahun_ajaran_id',
                'skta.status as status_rombel',
                'kelas.nama_kelas',
            ])
            ->where(function (Builder $q): void {
                $q->whereNull('skta.status')->orWhere('skta.status', '!=', 'dikembalikan');
            })
            ->orderBy('siswa.nama_lengkap')
            ->get()
            ->map(static fn (object $row): array => (array) $row)
            ->values()
            ->all();

        $rombel = DB::table('kelas_tahun_ajaran as kta')
            ->join('kelas', 'kelas.id', '=', 'kta.kelas_id')
            ->select(['kta.id', 'kelas.nama_kelas', 'kelas.tingkat'])
            ->where('kta.tahun_ajaran_id', $tahunAktifId)
            ->orderBy('kelas.tingkat')
            ->orderBy('kelas.nama_kelas')
            ->get()
            ->map(static fn (object $row): array => (array) $row)
            ->values()
            ->all();

        return Inertia::render('Academic/Siswa/Index', [
            'siswa' => $siswa,
            'rombel' => $rombel,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'nisn' => ['required', 'string', 'max:20', 'unique:siswa,nisn'],
            'nama_lengkap' => ['required', 'string', 'max:150'],
            'jenis_kelamin' => ['nullable', 'in:L,P'],
            'kelas_tahun_ajaran_id' => ['nullable', 'uuid', 'exists:kelas_tahun_ajaran,id'],
        ]);

        DB::transaction(function () use ($request, $validated): void {
            $siswaId = (string) Str::uuid();
            DB::table('siswa')->insert([
                'id' => $siswaId,
                'nisn' => $request->string('nisn')->trim()->value(),
                'nama_lengkap' => $request->string('nama_lengkap')->trim()->value(),
                'jenis_kelamin' => $validated['jenis_kelamin'] ?? null,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            if (! empty($validated['kelas_tahun_ajaran_id'])) {
                DB::table('siswa_kelas_tahun_ajaran')->insert([
                    'id' => (string) Str::uuid(),
                    'siswa_id' => $siswaId,
                    'kelas_tahun_ajaran_id' => $validated['kelas_tahun_ajaran_id'],
                    'status' => 'aktif',
                ]);
            }
        });

        return back()->with('sukses', 'Data siswa berhasil ditambahkan.');
    }

    public function update(Request $request, string $id): RedirectResponse
    {
        $validated = $request->validate([
            'nisn' => ['required', 'string', 'max:20', Rule::unique('siswa', 'nisn')->ignore($id)],
            'nama_lengkap' => ['required', 'string', 'max:150'],
            'jenis_kelamin' => ['nullable', 'in:L,P'],
            'kelas_tahun_ajaran_id' => ['nullable', 'uuid', 'exists:kelas_tahun_ajaran,id'],
        ]);

        DB::transaction(function () use ($request, $validated, $id): void {
            DB::table('siswa')->where('id', $id)->update([
                'nisn' => $request->string('nisn')->trim()->value(),
                'nama_lengkap' => $request->string('nama_lengkap')->trim()->value(),
                'jenis_kelamin' => $validated['jenis_kelamin'] ?? null,
                'updated_at' => now(),
            ]);

            if (! empty($validated['kelas_tahun_ajaran_id'])) {
                $exists = DB::table('siswa_kelas_tahun_ajaran')
                    ->where('siswa_id', $id)
                    ->where('kelas_tahun_ajaran_id', $validated['kelas_tahun_ajaran_id'])
                    ->exists();

                if (! $exists) {
                    DB::table('siswa_kelas_tahun_ajaran')->insert([
                        'id' => (string) Str::uuid(),
                        'siswa_id' => $id,
                        'kelas_tahun_ajaran_id' => $validated['kelas_tahun_ajaran_id'],
                        'status' => 'aktif',
                    ]);
                }
            }
        });

        return back()->with('sukses', 'Data siswa berhasil diperbarui.');
    }

    public function destroy(string $id): RedirectResponse
    {
        if (DB::table('nilai_siswa')->where('siswa_id', $id)->exists() || DB::table('pemanggilan_ortu')->where('siswa_id', $id)->exists()) {
            return back()->with('error', 'Siswa masih memiliki riwayat nilai atau catatan BK.');
        }

        DB::table('siswa_kelas_tahun_ajaran')->where('siswa_id', $id)->delete();
        DB::table('siswa')->where('id', $id)->delete();

        return back()->with('sukses', 'Data siswa berhasil dihapus.');
    }
}
