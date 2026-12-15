<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Support\SharedUser;
use Illuminate\Database\Query\JoinClause;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

final class ApiNilaiController extends Controller
{
    public function daftarPengampu(Request $request): JsonResponse
    {
        $user = $this->guruUser($request);
        if ($user === null) {
            return response()->json(['success' => false, 'message' => 'Hanya guru mapel yang boleh mengakses nilai'], 403);
        }

        $rows = DB::table('pengampu as p')
            ->join('mata_pelajaran as m', 'm.id', '=', 'p.mapel_id')
            ->join('kelas_tahun_ajaran as kta', 'kta.id', '=', 'p.kelas_tahun_ajaran_id')
            ->join('kelas as k', 'k.id', '=', 'kta.kelas_id')
            ->when($user->guru_id !== null, static fn ($q) => $q->where('p.guru_id', $user->guru_id))
            ->select(['p.id', 'p.id as mapel_id', 'm.nama_mapel', 'k.nama_kelas'])
            ->orderBy('k.nama_kelas')
            ->get();

        return response()->json([
            'success' => true,
            'message' => 'Daftar pengampu',
            'data' => $rows,
        ]);
    }

    public function tabelNilai(Request $request, string $mapelId): JsonResponse
    {
        $user = $this->guruUser($request);
        if ($user === null) {
            return response()->json(['success' => false, 'message' => 'Hanya guru mapel yang boleh mengakses nilai'], 403);
        }

        $semester = $request->string('semester')->value();
        if (! in_array($semester, ['ganjil', 'genap'], true)) {
            return response()->json(['success' => false, 'message' => "semester harus 'ganjil' atau 'genap'"], 400);
        }

        $rombelId = $this->cariRombelPengampuMilikGuru($mapelId, $user);
        if ($rombelId === null) {
            return response()->json(['success' => false, 'message' => 'Pengampu tidak ditemukan'], 404);
        }

        $siswa = DB::table('siswa_kelas_tahun_ajaran as skta')
            ->join('siswa as s', 's.id', '=', 'skta.siswa_id')
            ->leftJoin('nilai_siswa as n', static function (JoinClause $join) use ($mapelId, $semester): void {
                $join->on('n.siswa_id', '=', 's.id')
                    ->where('n.pengampu_id', '=', $mapelId)
                    ->where('n.semester', '=', $semester);
            })
            ->where('skta.kelas_tahun_ajaran_id', $rombelId)
            ->where('skta.status', '!=', 'dikembalikan')
            ->select(['s.id as siswa_id', 's.nisn', 's.nama_lengkap', 'n.tugas', 'n.kuis', 'n.uts', 'n.uas', 'n.praktik', 'n.predikat_perilaku'])
            ->orderBy('s.nama_lengkap')
            ->get();

        return response()->json([
            'success' => true,
            'message' => 'Tabel nilai',
            'data' => $siswa,
        ]);
    }

    public function simpanNilai(Request $request, string $mapelId): JsonResponse
    {
        $user = $this->guruUser($request);
        if ($user === null) {
            return response()->json(['success' => false, 'message' => 'Hanya guru mapel yang boleh mengakses nilai'], 403);
        }

        $rombelId = $this->cariRombelPengampuMilikGuru($mapelId, $user);
        if ($rombelId === null) {
            return response()->json(['success' => false, 'message' => 'Pengampu tidak ditemukan'], 404);
        }

        $semester = $request->string('semester')->value();
        if (! in_array($semester, ['ganjil', 'genap'], true)) {
            return response()->json(['success' => false, 'message' => "semester harus 'ganjil' atau 'genap'"], 400);
        }

        $nilaiList = $request->input('nilai');
        if (! is_array($nilaiList)) {
            return response()->json(['success' => false, 'message' => 'Daftar nilai wajib dikirim'], 400);
        }

        $komponenAngka = ['tugas', 'kuis', 'uts', 'uas', 'praktik'];
        $barisValid = [];

        foreach (array_values($nilaiList) as $idx => $item) {
            if (! is_array($item) || ! is_string($item['siswa_id'] ?? null)) {
                return response()->json(['success' => false, 'message' => 'Baris '.($idx + 1).': siswa_id tidak valid'], 400);
            }

            $payload = [];
            foreach ($komponenAngka as $k) {
                if (array_key_exists($k, $item) && $item[$k] !== null) {
                    if (! is_numeric($item[$k]) || (float) $item[$k] < 0 || (float) $item[$k] > 100) {
                        return response()->json([
                            'success' => false,
                            'message' => 'Baris '.($idx + 1).": {$k} harus angka 0 sampai 100",
                        ], 400);
                    }
                    $payload[$k] = (float) $item[$k];
                }
            }

            if (array_key_exists('predikat_perilaku', $item) && $item['predikat_perilaku'] !== null) {
                $pred = $item['predikat_perilaku'];
                if (! is_string($pred) || ! in_array($pred, ['A', 'B', 'C', 'D', 'E'], true)) {
                    return response()->json([
                        'success' => false,
                        'message' => 'Baris '.($idx + 1).': predikat_perilaku harus salah satu dari A, B, C, D, E',
                    ], 400);
                }
                $payload['predikat_perilaku'] = $pred;
            }

            $barisValid[] = ['siswa_id' => $item['siswa_id'], 'payload' => $payload];
        }

        DB::transaction(function () use ($barisValid, $mapelId, $semester): void {
            foreach ($barisValid as $b) {
                $existing = DB::table('nilai_siswa')
                    ->where('siswa_id', $b['siswa_id'])
                    ->where('pengampu_id', $mapelId)
                    ->where('semester', $semester)
                    ->first();

                if ($existing === null) {
                    DB::table('nilai_siswa')->insert([
                        'id' => (string) Str::uuid(),
                        'siswa_id' => $b['siswa_id'],
                        'pengampu_id' => $mapelId,
                        'semester' => $semester,
                        ...$b['payload'],
                        'updated_at' => now(),
                    ]);
                } else {
                    DB::table('nilai_siswa')->where('id', $existing->id)->update([
                        ...$b['payload'],
                        'updated_at' => now(),
                    ]);
                }
            }
        });

        return response()->json([
            'success' => true,
            'message' => 'Nilai '.count($barisValid).' siswa disimpan',
        ]);
    }

    public function simpanBobot(Request $request, string $mapelId): JsonResponse
    {
        $user = $this->guruUser($request);
        if ($user === null) {
            return response()->json(['success' => false, 'message' => 'Hanya guru mapel yang boleh mengakses nilai'], 403);
        }

        $rombelId = $this->cariRombelPengampuMilikGuru($mapelId, $user);
        if ($rombelId === null) {
            return response()->json(['success' => false, 'message' => 'Pengampu tidak ditemukan'], 404);
        }

        $kolom = ['bobot_harian', 'bobot_tugas', 'bobot_kuis', 'bobot_uts', 'bobot_uas', 'bobot_praktik', 'bobot_perilaku'];
        $total = 0;
        $data = [];
        foreach ($kolom as $k) {
            $val = $request->input($k);
            $angka = is_numeric($val) ? (int) $val : 0;
            $data[$k] = $angka;
            $total += $angka;
        }

        if ($total !== 100) {
            return response()->json([
                'success' => false,
                'message' => "Total bobot harus 100, sekarang {$total}",
            ], 400);
        }

        $semester = $request->string('semester')->value();
        if (! in_array($semester, ['ganjil', 'genap'], true)) {
            $semester = 'ganjil';
        }

        $existing = DB::table('bobot_nilai')
            ->where('pengampu_id', $mapelId)
            ->where('semester', $semester)
            ->first();

        if ($existing === null) {
            DB::table('bobot_nilai')->insert([
                'id' => (string) Str::uuid(),
                'pengampu_id' => $mapelId,
                'semester' => $semester,
                ...$data,
            ]);
        } else {
            DB::table('bobot_nilai')->where('id', $existing->id)->update($data);
        }

        return response()->json(['success' => true, 'message' => 'Bobot nilai disimpan']);
    }

    private function guruUser(Request $request): ?User
    {
        $user = $request->user();
        $data = SharedUser::dari($user);
        if (! $user instanceof User || $data === null || ! is_array($data['peran'] ?? null)) {
            return null;
        }

        return in_array('guru-mapel', $data['peran'], true) ? $user : null;
    }

    private function cariRombelPengampuMilikGuru(string $mapelId, User $user): ?string
    {
        if (! Str::isUuid($mapelId)) {
            return null;
        }

        $rombelId = DB::table('pengampu')
            ->where('id', $mapelId)
            ->when($user->guru_id !== null, static fn ($q) => $q->where('guru_id', $user->guru_id))
            ->value('kelas_tahun_ajaran_id');

        return is_string($rombelId) ? $rombelId : null;
    }
}
