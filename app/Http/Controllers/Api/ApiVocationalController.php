<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Support\SharedUser;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

final class ApiVocationalController extends Controller
{
    public function riwayatPerpindahan(Request $request): JsonResponse
    {
        $data = SharedUser::dari($request->user());
        $peran = $data !== null && is_array($data['peran'] ?? null) ? $data['peran'] : [];
        $boleh = in_array('vokasi', $peran, true)
            || in_array('kepala-sekolah', $peran, true)
            || in_array('waka-sekolah', $peran, true);

        if (! $boleh) {
            return response()->json([
                'success' => false,
                'message' => 'Anda tidak berhak melihat data perpindahan PKL',
            ], 403);
        }

        $rows = DB::table('perpindahan_pkl')->orderByDesc('tanggal_pindah')->get();

        return response()->json(['success' => true, 'data' => $rows]);
    }

    public function storePerpindahan(Request $request): JsonResponse
    {
        $user = $request->user();
        $data = SharedUser::dari($user);
        if (! $user instanceof User || $data === null || ! is_array($data['peran'] ?? null) || ! in_array('vokasi', $data['peran'], true)) {
            return response()->json([
                'success' => false,
                'message' => 'Hanya petugas vokasi yang boleh mencatat perpindahan PKL',
            ], 403);
        }

        $alasan = trim($request->string('alasan')->value());
        if ($alasan === '') {
            return response()->json(['success' => false, 'message' => 'Alasan perpindahan wajib diisi'], 400);
        }

        $tanggal = $request->string('tanggal_pindah')->value();
        $dt = \DateTimeImmutable::createFromFormat('Y-m-d', $tanggal);
        $lastErrors = \DateTimeImmutable::getLastErrors();
        if ($dt === false || ($lastErrors !== false && ($lastErrors['warning_count'] > 0 || $lastErrors['error_count'] > 0))) {
            return response()->json([
                'success' => false,
                'message' => 'Tanggal pindah wajib diisi dengan format YYYY-MM-DD',
            ], 400);
        }

        $penyetuju = $request->string('disetujui_oleh')->value();
        $sahPenyetuju = ['koordinator_pkl', 'waka_humas', 'kepala_sekolah'];
        if (! in_array($penyetuju, $sahPenyetuju, true)) {
            return response()->json([
                'success' => false,
                'message' => 'Pihak penyetuju harus salah satu dari: '.implode(', ', $sahPenyetuju),
            ], 400);
        }

        $penempatanId = $request->string('penempatan_id')->value();
        $perusahaanTujuanId = $request->string('perusahaan_tujuan_id')->value();
        if (! Str::isUuid($penempatanId) || ! Str::isUuid($perusahaanTujuanId)) {
            return response()->json([
                'success' => false,
                'message' => 'penempatan_id dan perusahaan_tujuan_id wajib UUID valid',
            ], 400);
        }

        $asal = DB::table('penempatan_pkl')->where('id', $penempatanId)->first();
        $id = (string) Str::uuid();
        $tujuanId = (string) Str::uuid();

        if ($asal !== null) {
            DB::table('penempatan_pkl')->where('id', $asal->id)->update(['status' => 'pindah']);
            DB::table('penempatan_pkl')->insert([
                'id' => $tujuanId,
                'siswa_id' => $asal->siswa_id,
                'perusahaan_id' => $perusahaanTujuanId,
                'tahun_ajaran_id' => $asal->tahun_ajaran_id,
                'tanggal_mulai' => $tanggal,
                'status' => 'aktif',
            ]);
        }

        $maxUrutan = DB::table('perpindahan_pkl')->where('penempatan_asal_id', $penempatanId)->max('urutan');
        $urutan = (is_numeric($maxUrutan) ? (int) $maxUrutan : 0) + 1;

        DB::table('perpindahan_pkl')->insert([
            'id' => $id,
            'penempatan_asal_id' => $penempatanId,
            'penempatan_tujuan_id' => $tujuanId,
            'urutan' => $urutan,
            'tanggal_pindah' => $tanggal,
            'alasan' => $alasan,
            'disetujui_oleh' => $penyetuju,
            'dicatat_oleh' => $user->id,
            'dicatat_pada' => now(),
        ]);

        return response()->json(['success' => true, 'data' => ['id' => $id]], 201);
    }
}
