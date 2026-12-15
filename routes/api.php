<?php

use App\Http\Controllers\Api\ApiAuthController;
use App\Http\Controllers\Api\ApiBkController;
use App\Http\Controllers\Api\ApiNilaiController;
use App\Http\Controllers\Api\ApiVocationalController;
use App\Http\Middleware\ApiBearerAuth;
use Illuminate\Support\Facades\Route;

Route::post('/auth/login', [ApiAuthController::class, 'login'])->name('api.auth.login');

Route::middleware(ApiBearerAuth::class)->group(function (): void {
    // Student — Nilai
    Route::get('/student/nilai/pengampu', [ApiNilaiController::class, 'daftarPengampu']);
    Route::get('/student/nilai/pengampu/{mapel_id}', [ApiNilaiController::class, 'tabelNilai']);
    Route::put('/student/nilai/pengampu/{mapel_id}', [ApiNilaiController::class, 'simpanNilai']);
    Route::put('/student/nilai/pengampu/{mapel_id}/bobot', [ApiNilaiController::class, 'simpanBobot']);

    // Student — BK
    Route::get('/student/bk/siswa', [ApiBkController::class, 'siswa']);
    Route::get('/student/bk/pemanggilan', [ApiBkController::class, 'daftarPemanggilan']);
    Route::get('/student/bk/pemanggilan/{id}', [ApiBkController::class, 'detailPemanggilan']);
    Route::post('/student/bk/pemanggilan', [ApiBkController::class, 'storePemanggilan']);
    Route::put('/student/bk/pemanggilan/{id}', [ApiBkController::class, 'updatePemanggilan']);

    Route::get('/student/bk/pendampingan', [ApiBkController::class, 'daftarPendampingan']);
    Route::post('/student/bk/pendampingan', [ApiBkController::class, 'storePendampingan']);
    Route::put('/student/bk/pendampingan/{id}', [ApiBkController::class, 'updatePendampingan']);

    Route::get('/student/bk/pengembalian', [ApiBkController::class, 'daftarPengembalian']);
    Route::post('/student/bk/pengembalian', [ApiBkController::class, 'storePengembalian']);
    Route::post('/student/bk/pengembalian/{id}/keputusan', [ApiBkController::class, 'keputusanPengembalian']);
    Route::post('/student/bk/pengembalian/{id}/selesai', [ApiBkController::class, 'selesaiPengembalian']);

    Route::get('/student/bk/lampiran/{id}', [ApiBkController::class, 'lampiran']);
    Route::get('/student/bk/surat', [ApiBkController::class, 'daftarSurat']);
    Route::get('/student/bk/surat/pratinjau', [ApiBkController::class, 'pratinjauSurat']);
    Route::post('/student/bk/surat', [ApiBkController::class, 'storeSurat']);

    // Vocational — PKL
    Route::get('/vocational/pkl/perpindahan', [ApiVocationalController::class, 'riwayatPerpindahan']);
    Route::post('/vocational/pkl/perpindahan', [ApiVocationalController::class, 'storePerpindahan']);
});
