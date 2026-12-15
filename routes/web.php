<?php

use App\Http\Controllers\Academic\Api\GuruApiController;
use App\Http\Controllers\Academic\Api\JadwalApiController;
use App\Http\Controllers\Academic\Api\KelasApiController;
use App\Http\Controllers\Academic\Api\MapelApiController;
use App\Http\Controllers\Academic\Api\PengumumanArsipApiController;
use App\Http\Controllers\Academic\Api\PiketUpacaraApiController;
use App\Http\Controllers\Academic\Api\SiswaApiController;
use App\Http\Controllers\Academic\Api\TahunAjaranApiController;
use App\Http\Controllers\Academic\ArsipSuratController;
use App\Http\Controllers\Academic\GuruController;
use App\Http\Controllers\Academic\ImportMasterController;
use App\Http\Controllers\Academic\JadwalController;
use App\Http\Controllers\Academic\KelasController;
use App\Http\Controllers\Academic\MapelController;
use App\Http\Controllers\Academic\PengumumanController;
use App\Http\Controllers\Academic\PiketController;
use App\Http\Controllers\Academic\SiswaController;
use App\Http\Controllers\Academic\TahunAjaranController;
use App\Http\Controllers\Academic\UpacaraController;
use App\Http\Controllers\Auth\SessionController;
use App\Http\Controllers\Bk\BkApiController;
use App\Http\Controllers\Bk\BkController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\Guru\AbsensiGuruApiController;
use App\Http\Controllers\Guru\AbsensiGuruController;
use App\Http\Controllers\Guru\AbsensiSiswaApiController;
use App\Http\Controllers\Guru\AbsensiSiswaController;
use App\Http\Controllers\Guru\InputNilaiController;
use App\Http\Controllers\Guru\NilaiApiController;
use App\Http\Controllers\Guru\PerangkatApiController;
use App\Http\Controllers\Guru\PerangkatPembelajaranController;
use App\Http\Controllers\Kepsek\KepsekApiController;
use App\Http\Controllers\Kepsek\KepsekController;
use App\Http\Controllers\Pimpinan\PimpinanApiController;
use App\Http\Controllers\Profile\ProfileController;
use App\Http\Controllers\Vocational\PklApiController;
use App\Http\Controllers\Vocational\PklController;
use App\Http\Controllers\Vocational\PramukaApiController;
use App\Http\Controllers\Vocational\PramukaController;
use App\Http\Controllers\Vocational\UkkApiController;
use App\Http\Controllers\Vocational\UkkController;
use App\Http\Controllers\Waka\WakaApiController;
use App\Http\Controllers\Waka\WakaController;
use App\Http\Controllers\Wali\KebersihanKelasController;
use App\Http\Controllers\Wali\ParentingController;
use App\Http\Controllers\Wali\PresensiHarianController;
use App\Http\Controllers\Wali\RefleksiController;
use App\Http\Controllers\Wali\RekapNilaiController;
use App\Http\Controllers\Wali\WaliApiController;
use Illuminate\Support\Facades\Route;

Route::middleware('guest')->group(function (): void {
    Route::get('/login', [SessionController::class, 'create'])->name('login');
    Route::post('/login', [SessionController::class, 'store'])->name('login.store');
});

Route::middleware('auth')->group(function (): void {
    // Daftar tahun ajaran untuk filter halaman (semua peran).
    Route::get('/tahun-ajaran/daftar', [NilaiApiController::class, 'daftarTahunAjaran'])->name('tahun-ajaran.daftar');

    Route::get('/', [DashboardController::class, 'index'])->name('dashboard');
    Route::get('/ganti-password', [SessionController::class, 'showForceChangePassword'])->name('password.force');
    Route::post('/ganti-password', [SessionController::class, 'updatePassword'])->name('password.update');
    Route::post('/logout', [SessionController::class, 'destroy'])->name('logout');

    Route::get('/profile', [ProfileController::class, 'show'])->name('profile');
    Route::post('/profile/foto', [ProfileController::class, 'uploadFoto'])->name('profile.foto.upload');
    Route::delete('/profile/foto', [ProfileController::class, 'deleteFoto'])->name('profile.foto.delete');
    Route::get('/pengumuman/{id}', [PengumumanController::class, 'show'])->name('pengumuman.show');

    Route::middleware('role:tata-usaha')->prefix('/academic')->group(function (): void {
        Route::get('/tahun-ajaran', [TahunAjaranController::class, 'index'])->name('academic.tahun-ajaran.index');
        Route::get('/kelas', [KelasController::class, 'index'])->name('academic.kelas.index');
        Route::get('/mapel', [MapelController::class, 'index'])->name('academic.mapel.index');
        Route::get('/guru', [GuruController::class, 'index'])->name('academic.guru.index');
        Route::get('/siswa', [SiswaController::class, 'index'])->name('academic.siswa.index');

        // API JSON data master TU (kontrak `academicApi` sistem lama, sesi Laravel).
        Route::prefix('/api')->name('academic.api.')->group(function (): void {
            Route::get('/tahun-ajaran', [TahunAjaranApiController::class, 'index'])->name('tahun-ajaran.index');
            Route::post('/tahun-ajaran', [TahunAjaranApiController::class, 'simpan'])->name('tahun-ajaran.simpan');
            Route::put('/tahun-ajaran/{id}', [TahunAjaranApiController::class, 'ubah'])->name('tahun-ajaran.ubah');
            Route::put('/tahun-ajaran/{id}/aktifkan', [TahunAjaranApiController::class, 'aktifkan'])->name('tahun-ajaran.aktifkan');
            Route::delete('/tahun-ajaran/{id}', [TahunAjaranApiController::class, 'hapus'])->name('tahun-ajaran.hapus');

            Route::get('/kelas', [KelasApiController::class, 'index'])->name('kelas.index');
            Route::get('/guru/opsi', [KelasApiController::class, 'opsiGuru'])->name('guru.opsi');
            Route::post('/kelas', [KelasApiController::class, 'simpan'])->name('kelas.simpan');
            Route::put('/kelas/{id}', [KelasApiController::class, 'ubah'])->name('kelas.ubah');
            Route::delete('/kelas/{id}', [KelasApiController::class, 'hapus'])->name('kelas.hapus');

            Route::get('/mapel', [MapelApiController::class, 'index'])->name('mapel.index');
            Route::post('/mapel', [MapelApiController::class, 'simpan'])->name('mapel.simpan');
            Route::put('/mapel/{id}', [MapelApiController::class, 'ubah'])->name('mapel.ubah');
            Route::delete('/mapel/{id}', [MapelApiController::class, 'hapus'])->name('mapel.hapus');

            Route::get('/guru', [GuruApiController::class, 'index'])->name('guru.index');
            Route::get('/peran', [GuruApiController::class, 'peran'])->name('peran');
            Route::post('/guru', [GuruApiController::class, 'simpan'])->name('guru.simpan');
            Route::put('/guru/{id}', [GuruApiController::class, 'ubah'])->name('guru.ubah');
            Route::delete('/guru/{id}', [GuruApiController::class, 'hapus'])->name('guru.hapus');

            Route::get('/siswa', [SiswaApiController::class, 'index'])->name('siswa.index');
            Route::post('/siswa', [SiswaApiController::class, 'simpan'])->name('siswa.simpan');
            Route::put('/siswa/{id}', [SiswaApiController::class, 'ubah'])->name('siswa.ubah');
            Route::post('/siswa/{id}/pindah-kelas', [SiswaApiController::class, 'pindahKelas'])->name('siswa.pindah-kelas');
            Route::delete('/siswa/{id}', [SiswaApiController::class, 'hapus'])->name('siswa.hapus');

            Route::get('/jadwal', [JadwalApiController::class, 'index'])->name('jadwal.index');
            Route::get('/jadwal/pengampu', [JadwalApiController::class, 'pengampu'])->name('jadwal.pengampu');
            Route::post('/jadwal', [JadwalApiController::class, 'simpan'])->name('jadwal.simpan');
            Route::put('/jadwal/{id}', [JadwalApiController::class, 'ubah'])->name('jadwal.ubah');
            Route::delete('/jadwal/{id}', [JadwalApiController::class, 'hapus'])->name('jadwal.hapus');

            Route::get('/piket', [PiketUpacaraApiController::class, 'daftarPiket'])->name('piket.index');
            Route::post('/piket', [PiketUpacaraApiController::class, 'simpanPiket'])->name('piket.simpan');
            Route::put('/piket/{id}', [PiketUpacaraApiController::class, 'ubahPiket'])->name('piket.ubah');
            Route::delete('/piket/{id}', [PiketUpacaraApiController::class, 'hapusPiket'])->name('piket.hapus');

            Route::get('/upacara', [PiketUpacaraApiController::class, 'daftarUpacara'])->name('upacara.index');
            Route::post('/upacara', [PiketUpacaraApiController::class, 'simpanUpacara'])->name('upacara.simpan');
            Route::put('/upacara/{id}', [PiketUpacaraApiController::class, 'ubahUpacara'])->name('upacara.ubah');
            Route::delete('/upacara/{id}', [PiketUpacaraApiController::class, 'hapusUpacara'])->name('upacara.hapus');

            Route::get('/pengumuman', [PengumumanArsipApiController::class, 'daftarPengumuman'])->name('pengumuman.index');
            Route::post('/pengumuman', [PengumumanArsipApiController::class, 'simpanPengumuman'])->name('pengumuman.simpan');
            Route::put('/pengumuman/{id}', [PengumumanArsipApiController::class, 'ubahPengumuman'])->name('pengumuman.ubah');
            Route::delete('/pengumuman/{id}', [PengumumanArsipApiController::class, 'hapusPengumuman'])->name('pengumuman.hapus');

            // Arsip surat read-only: tidak ada ubah/hapus, perbaikan = arsip baru (menggantikan_id).
            Route::get('/arsip-surat', [PengumumanArsipApiController::class, 'daftarArsip'])->name('arsip-surat.index');
            Route::post('/arsip-surat', [PengumumanArsipApiController::class, 'simpanArsip'])->name('arsip-surat.simpan');
            Route::get('/arsip-surat/{id}/berkas', [PengumumanArsipApiController::class, 'berkasArsip'])->name('arsip-surat.berkas');
        });

        Route::get('/pengumuman', [PengumumanController::class, 'index'])->name('academic.pengumuman.index');
        Route::get('/arsip-surat', [ArsipSuratController::class, 'index'])->name('academic.arsip-surat.index');
        Route::get('/jadwal', [JadwalController::class, 'index'])->name('academic.jadwal.index');
        Route::get('/piket', [PiketController::class, 'index'])->name('academic.piket.index');
        Route::get('/upacara', [UpacaraController::class, 'index'])->name('academic.upacara.index');

        Route::get('/{entitas}/template', [ImportMasterController::class, 'template'])
            ->whereIn('entitas', ['siswa', 'guru', 'mapel', 'kelas', 'pengampu', 'jadwal', 'piket'])
            ->name('academic.import.template');
        Route::post('/{entitas}/import', [ImportMasterController::class, 'import'])
            ->whereIn('entitas', ['siswa', 'guru', 'mapel', 'kelas', 'pengampu', 'jadwal', 'piket'])
            ->name('academic.import.store');
    });

    Route::middleware('role:guru-mapel')->group(function (): void {
        Route::get('/input-nilai', [InputNilaiController::class, 'index'])->name('guru.input-nilai.index');
        Route::get('/input-nilai/template', [InputNilaiController::class, 'template'])->name('guru.input-nilai.template');
        Route::post('/input-nilai/import', [InputNilaiController::class, 'import'])->name('guru.input-nilai.import');
        Route::post('/input-nilai/bobot', [InputNilaiController::class, 'simpanBobot'])->name('guru.input-nilai.bobot');
        Route::post('/input-nilai/konversi', [InputNilaiController::class, 'simpanKonversi'])->name('guru.input-nilai.konversi');
        Route::post('/input-nilai/nilai', [InputNilaiController::class, 'simpanNilai'])->name('guru.input-nilai.nilai');
        Route::post('/input-nilai/harian', [InputNilaiController::class, 'tambahHarian'])->name('guru.input-nilai.harian');
        Route::get('/input-nilai/harian/template', [InputNilaiController::class, 'templateHarian'])->name('guru.input-nilai.harian.template');
        Route::post('/input-nilai/harian/import', [InputNilaiController::class, 'importHarian'])->name('guru.input-nilai.harian.import');

        // API JSON Input Nilai (kontrak sama dengan /api/student/nilai sistem lama).
        Route::prefix('/guru/nilai')->name('guru.nilai.')->group(function (): void {
            Route::get('/tahun-ajaran', [NilaiApiController::class, 'daftarTahunAjaran'])->name('tahun-ajaran');
            Route::get('/pengampu', [NilaiApiController::class, 'daftarPengampu'])->name('pengampu');
            Route::get('/pengampu/{id}', [NilaiApiController::class, 'tabelNilai'])->name('tabel');
            Route::put('/pengampu/{id}', [NilaiApiController::class, 'simpanNilai'])->name('simpan');
            Route::put('/pengampu/{id}/bobot', [NilaiApiController::class, 'simpanBobot'])->name('bobot');
            Route::put('/pengampu/{id}/konversi-perilaku', [NilaiApiController::class, 'simpanKonversi'])->name('konversi');
            Route::get('/pengampu/{id}/riwayat', [NilaiApiController::class, 'riwayat'])->name('riwayat');
            Route::get('/pengampu/{id}/harian', [NilaiApiController::class, 'daftarHarian'])->name('harian.daftar');
            Route::post('/pengampu/{id}/harian', [NilaiApiController::class, 'buatHarian'])->name('harian.buat');
            Route::get('/harian/{id}', [NilaiApiController::class, 'detailHarian'])->name('harian.detail');
            Route::put('/harian/{id}', [NilaiApiController::class, 'simpanHarian'])->name('harian.simpan');
            Route::delete('/harian/{id}', [NilaiApiController::class, 'hapusHarian'])->name('harian.hapus');
        });

        Route::get('/absensi-siswa', [AbsensiSiswaController::class, 'index'])->name('guru.absensi-siswa.index');
        Route::post('/absensi-siswa', [AbsensiSiswaController::class, 'simpan'])->name('guru.absensi-siswa.simpan');
        Route::prefix('/guru/absensi-siswa')->name('guru.absensi-siswa.api.')->group(function (): void {
            Route::get('/jadwal', [AbsensiSiswaApiController::class, 'daftarJadwal'])->name('jadwal');
            Route::get('/pengampu', [AbsensiSiswaApiController::class, 'daftarPengampu'])->name('pengampu');
            Route::get('/siswa', [AbsensiSiswaApiController::class, 'daftarSiswa'])->name('siswa');
            Route::get('/data', [AbsensiSiswaApiController::class, 'daftarAbsensi'])->name('data');
            Route::post('/data', [AbsensiSiswaApiController::class, 'simpan'])->name('simpan');
            Route::get('/rekap', [AbsensiSiswaApiController::class, 'rekap'])->name('rekap');
        });

        Route::get('/absensi-guru', [AbsensiGuruController::class, 'index'])->name('guru.absensi-guru.index');
        Route::post('/absensi-guru', [AbsensiGuruController::class, 'simpan'])->name('guru.absensi-guru.simpan');
        Route::prefix('/guru/absensi-guru')->name('guru.absensi-guru.api.')->group(function (): void {
            Route::get('/data', [AbsensiGuruApiController::class, 'riwayat'])->name('riwayat');
            Route::post('/data', [AbsensiGuruApiController::class, 'simpan'])->name('simpan');
            Route::get('/foto/{id}/{jenis}', [AbsensiGuruApiController::class, 'foto'])->name('foto');
        });

        Route::get('/perangkat-pembelajaran', [PerangkatPembelajaranController::class, 'index'])->name('guru.perangkat.index');
        Route::post('/perangkat-pembelajaran', [PerangkatPembelajaranController::class, 'store'])->name('guru.perangkat.store');
        Route::delete('/perangkat-pembelajaran/{id}', [PerangkatPembelajaranController::class, 'destroy'])->name('guru.perangkat.destroy');
        Route::prefix('/guru/perangkat')->name('guru.perangkat.api.')->group(function (): void {
            Route::get('/data', [PerangkatApiController::class, 'daftar'])->name('daftar');
            Route::post('/data', [PerangkatApiController::class, 'unggah'])->name('unggah');
            Route::get('/{id}/berkas', [PerangkatApiController::class, 'berkas'])->name('berkas');
            Route::delete('/{id}', [PerangkatApiController::class, 'hapus'])->name('hapus');
        });
    });

    Route::middleware('role:wali-kelas')->prefix('/wali')->group(function (): void {
        Route::get('/absensi-siswa', [PresensiHarianController::class, 'index'])->name('wali.absensi.index');
        Route::get('/absensi-siswa/template', [PresensiHarianController::class, 'template'])->name('wali.absensi.template');
        Route::post('/absensi-siswa/import', [PresensiHarianController::class, 'import'])->name('wali.absensi.import');
        Route::post('/absensi-siswa', [PresensiHarianController::class, 'simpan'])->name('wali.absensi.simpan');

        Route::get('/rekap-nilai', [RekapNilaiController::class, 'index'])->name('wali.rekap-nilai.index');

        Route::get('/parenting', [ParentingController::class, 'index'])->name('wali.parenting.index');
        Route::post('/parenting', [ParentingController::class, 'store'])->name('wali.parenting.store');
        Route::delete('/parenting/{id}', [ParentingController::class, 'destroy'])->name('wali.parenting.destroy');

        Route::get('/kebersihan-kelas', [KebersihanKelasController::class, 'index'])->name('wali.kebersihan.index');
        Route::post('/kebersihan-kelas', [KebersihanKelasController::class, 'store'])->name('wali.kebersihan.store');
        Route::delete('/kebersihan-kelas/{id}', [KebersihanKelasController::class, 'destroy'])->name('wali.kebersihan.destroy');

        Route::get('/refleksi', [RefleksiController::class, 'index'])->name('wali.refleksi.index');
        Route::post('/refleksi', [RefleksiController::class, 'store'])->name('wali.refleksi.store');
        Route::delete('/refleksi/{id}', [RefleksiController::class, 'destroy'])->name('wali.refleksi.destroy');

        Route::prefix('/api')->name('wali.api.')->group(function (): void {
            Route::get('/kelas', [WaliApiController::class, 'kelas'])->name('kelas');
            Route::get('/kelas/{id}/mapel', [WaliApiController::class, 'mapelKelas'])->name('kelas.mapel');
            Route::get('/presensi/siswa', [WaliApiController::class, 'siswaPresensi'])->name('presensi.siswa');
            Route::get('/presensi/rekap', [WaliApiController::class, 'rekapPresensi'])->name('presensi.rekap');
            Route::get('/presensi/rekap-mapel', [WaliApiController::class, 'rekapMapel'])->name('presensi.rekap-mapel');
            Route::get('/presensi', [WaliApiController::class, 'presensi'])->name('presensi');
            Route::post('/presensi', [WaliApiController::class, 'simpanPresensi'])->name('presensi.simpan');
            Route::get('/rekap-nilai', [WaliApiController::class, 'rekapNilai'])->name('rekap-nilai');
            Route::get('/refleksi', [WaliApiController::class, 'refleksi'])->name('refleksi');
            Route::post('/refleksi', [WaliApiController::class, 'simpanRefleksi'])->name('refleksi.simpan');
            Route::get('/parenting', [WaliApiController::class, 'parenting'])->name('parenting');
            Route::post('/parenting', [WaliApiController::class, 'simpanParenting'])->name('parenting.simpan');
            Route::get('/parenting/{id}/dokumentasi', [WaliApiController::class, 'dokumentasiParenting'])->name('parenting.dokumentasi');
            Route::get('/kebersihan', [WaliApiController::class, 'kebersihan'])->name('kebersihan');
            Route::post('/kebersihan', [WaliApiController::class, 'simpanKebersihan'])->name('kebersihan.simpan');
            Route::get('/kebersihan/{id}/foto', [WaliApiController::class, 'fotoKebersihan'])->name('kebersihan.foto');
        });
    });

    Route::middleware('role:pramuka')->group(function (): void {
        Route::get('/vocational/absensi', [PramukaController::class, 'absensi'])->name('pramuka.absensi.index');
        Route::post('/vocational/absensi', [PramukaController::class, 'simpanAbsensi'])->name('pramuka.absensi.simpan');
        Route::get('/pramuka/silabus', [PramukaController::class, 'silabus'])->name('pramuka.silabus.index');
        Route::post('/pramuka/silabus', [PramukaController::class, 'storeSilabus'])->name('pramuka.silabus.store');
        Route::delete('/pramuka/silabus/{id}', [PramukaController::class, 'destroySilabus'])->name('pramuka.silabus.destroy');
        Route::get('/pramuka/laporan', [PramukaController::class, 'laporan'])->name('pramuka.laporan.index');
        Route::post('/pramuka/laporan', [PramukaController::class, 'storeLaporan'])->name('pramuka.laporan.store');
        Route::delete('/pramuka/laporan/{id}', [PramukaController::class, 'destroyLaporan'])->name('pramuka.laporan.destroy');

        Route::prefix('/pramuka/api')->name('pramuka.api.')->group(function (): void {
            Route::get('/kelas', [PramukaApiController::class, 'kelas'])->name('kelas');
            Route::get('/siswa', [PramukaApiController::class, 'siswa'])->name('siswa');
            Route::get('/absensi/rekap', [PramukaApiController::class, 'rekap'])->name('absensi.rekap');
            Route::get('/absensi', [PramukaApiController::class, 'absensi'])->name('absensi');
            Route::post('/absensi', [PramukaApiController::class, 'simpanAbsensi'])->name('absensi.simpan');
            Route::get('/silabus', [PramukaApiController::class, 'silabus'])->name('silabus');
            Route::post('/silabus', [PramukaApiController::class, 'simpanSilabus'])->name('silabus.simpan');
            Route::get('/silabus/{id}/berkas', [PramukaApiController::class, 'berkasSilabus'])->name('silabus.berkas');
            Route::delete('/silabus/{id}', [PramukaApiController::class, 'hapusSilabus'])->name('silabus.hapus');
            Route::get('/laporan', [PramukaApiController::class, 'laporan'])->name('laporan');
            Route::post('/laporan', [PramukaApiController::class, 'simpanLaporan'])->name('laporan.simpan');
            Route::get('/laporan/{id}/berkas', [PramukaApiController::class, 'berkasLaporan'])->name('laporan.berkas');
            Route::delete('/laporan/{id}', [PramukaApiController::class, 'hapusLaporan'])->name('laporan.hapus');
        });
    });

    Route::middleware('role:vokasi')->prefix('/vokasi')->group(function (): void {
        Route::get('/lokasi-pkl', [PklController::class, 'lokasi'])->name('vokasi.pkl.lokasi');
        Route::post('/lokasi-pkl/perusahaan', [PklController::class, 'storePerusahaan'])->name('vokasi.pkl.perusahaan.store');
        Route::delete('/lokasi-pkl/perusahaan/{id}', [PklController::class, 'destroyPerusahaan'])->name('vokasi.pkl.perusahaan.destroy');
        Route::post('/lokasi-pkl/penempatan', [PklController::class, 'storePenempatan'])->name('vokasi.pkl.penempatan.store');

        Route::get('/progres-pkl', [PklController::class, 'progres'])->name('vokasi.pkl.progres');
        Route::post('/progres-pkl', [PklController::class, 'storeProgres'])->name('vokasi.pkl.progres.store');

        Route::get('/nilai-pkl', [PklController::class, 'nilai'])->name('vokasi.pkl.nilai');
        Route::post('/nilai-pkl', [PklController::class, 'storeNilai'])->name('vokasi.pkl.nilai.store');

        Route::get('/perpindahan-pkl', [PklController::class, 'perpindahan'])->name('vokasi.pkl.perpindahan');
        Route::post('/perpindahan-pkl', [PklController::class, 'storePerpindahan'])->name('vokasi.pkl.perpindahan.store');

        Route::get('/soal-ukk', [UkkController::class, 'soal'])->name('vokasi.ukk.soal');
        Route::post('/soal-ukk', [UkkController::class, 'storeSoal'])->name('vokasi.ukk.soal.store');
        Route::delete('/soal-ukk/{id}', [UkkController::class, 'destroySoal'])->name('vokasi.ukk.soal.destroy');

        Route::get('/progres-ukk', [UkkController::class, 'progres'])->name('vokasi.ukk.progres');
        Route::post('/progres-ukk', [UkkController::class, 'storeProgres'])->name('vokasi.ukk.progres.store');

        Route::get('/nilai-ukk', [UkkController::class, 'nilai'])->name('vokasi.ukk.nilai');
        Route::post('/nilai-ukk', [UkkController::class, 'storeNilai'])->name('vokasi.ukk.nilai.store');

        Route::get('/sertifikat-ukk', [UkkController::class, 'sertifikat'])->name('vokasi.ukk.sertifikat');
        Route::post('/sertifikat-ukk', [UkkController::class, 'storeSertifikat'])->name('vokasi.ukk.sertifikat.store');

        // API JSON Vokasi (kontrak sama dengan /api/vocational/pkl|ukk sistem lama, skema PDM v2).
        Route::prefix('/api')->name('vokasi.api.')->group(function (): void {
            Route::get('/kelas', [PklApiController::class, 'kelas'])->name('kelas');
            Route::get('/siswa', [PklApiController::class, 'siswa'])->name('siswa');

            Route::get('/pkl/lokasi', [PklApiController::class, 'lokasi'])->name('pkl.lokasi');
            Route::post('/pkl/lokasi', [PklApiController::class, 'simpanLokasi'])->name('pkl.lokasi.simpan');
            Route::post('/pkl/lokasi/{id}', [PklApiController::class, 'ubahLokasi'])->name('pkl.lokasi.ubah');
            Route::delete('/pkl/lokasi/{id}', [PklApiController::class, 'hapusLokasi'])->name('pkl.lokasi.hapus');
            Route::get('/pkl/lokasi/{id}/foto', [PklApiController::class, 'fotoLokasi'])->name('pkl.lokasi.foto');
            Route::get('/pkl/perpindahan', [PklApiController::class, 'perpindahan'])->name('pkl.perpindahan');
            Route::post('/pkl/perpindahan', [PklApiController::class, 'simpanPerpindahan'])->name('pkl.perpindahan.simpan');
            Route::get('/pkl/perpindahan/{id}/dokumen', [PklApiController::class, 'dokumenPerpindahan'])->name('pkl.perpindahan.dokumen');
            Route::get('/pkl/progres', [PklApiController::class, 'progres'])->name('pkl.progres');
            Route::post('/pkl/progres', [PklApiController::class, 'simpanProgres'])->name('pkl.progres.simpan');
            Route::put('/pkl/progres/{id}', [PklApiController::class, 'ubahProgres'])->name('pkl.progres.ubah');
            Route::delete('/pkl/progres/{id}', [PklApiController::class, 'hapusProgres'])->name('pkl.progres.hapus');
            Route::get('/pkl/nilai', [PklApiController::class, 'nilai'])->name('pkl.nilai');
            Route::post('/pkl/nilai', [PklApiController::class, 'simpanNilai'])->name('pkl.nilai.simpan');

            Route::get('/ukk/soal', [UkkApiController::class, 'soal'])->name('ukk.soal');
            Route::post('/ukk/soal', [UkkApiController::class, 'simpanSoal'])->name('ukk.soal.simpan');
            Route::get('/ukk/soal/{id}/berkas', [UkkApiController::class, 'berkasSoal'])->name('ukk.soal.berkas');
            Route::get('/ukk/progres', [UkkApiController::class, 'progres'])->name('ukk.progres');
            Route::post('/ukk/progres', [UkkApiController::class, 'simpanProgres'])->name('ukk.progres.simpan');
            Route::delete('/ukk/progres/{id}', [UkkApiController::class, 'hapusProgres'])->name('ukk.progres.hapus');
            Route::get('/ukk/bobot', [UkkApiController::class, 'bobot'])->name('ukk.bobot');
            Route::put('/ukk/bobot', [UkkApiController::class, 'simpanBobot'])->name('ukk.bobot.simpan');
            Route::get('/ukk/nilai', [UkkApiController::class, 'nilai'])->name('ukk.nilai');
            Route::post('/ukk/nilai', [UkkApiController::class, 'simpanNilai'])->name('ukk.nilai.simpan');
            Route::delete('/ukk/nilai/{id}', [UkkApiController::class, 'hapusNilai'])->name('ukk.nilai.hapus');
            Route::get('/ukk/sertifikat', [UkkApiController::class, 'sertifikat'])->name('ukk.sertifikat');
            Route::post('/ukk/sertifikat', [UkkApiController::class, 'simpanSertifikat'])->name('ukk.sertifikat.simpan');
            Route::get('/ukk/sertifikat/{id}/berkas', [UkkApiController::class, 'berkasSertifikat'])->name('ukk.sertifikat.berkas');
            Route::delete('/ukk/sertifikat/{id}', [UkkApiController::class, 'hapusSertifikat'])->name('ukk.sertifikat.hapus');
        });
    });

    Route::middleware('role:bk')->prefix('/bk')->group(function (): void {
        Route::get('/pemanggilan', [BkController::class, 'pemanggilan'])->name('bk.pemanggilan.index');
        Route::get('/pemanggilan/riwayat', [BkController::class, 'riwayatPemanggilan'])->name('bk.pemanggilan.riwayat');
        Route::post('/pemanggilan', [BkController::class, 'storePemanggilan'])->name('bk.pemanggilan.store');
        Route::put('/pemanggilan/{id}', [BkController::class, 'updatePemanggilan'])->name('bk.pemanggilan.update');

        Route::get('/pendampingan', [BkController::class, 'pendampingan'])->name('bk.pendampingan.index');
        Route::get('/pendampingan/riwayat', [BkController::class, 'riwayatPendampingan'])->name('bk.pendampingan.riwayat');
        Route::post('/pendampingan', [BkController::class, 'storePendampingan'])->name('bk.pendampingan.store');
        Route::post('/pendampingan/{id}/selesai', [BkController::class, 'selesaikanPendampingan'])->name('bk.pendampingan.selesai');

        Route::get('/pengembalian', [BkController::class, 'pengembalian'])->name('bk.pengembalian.index');
        Route::get('/pengembalian/riwayat', [BkController::class, 'riwayatPengembalian'])->name('bk.pengembalian.riwayat');
        Route::post('/pengembalian', [BkController::class, 'storePengembalian'])->name('bk.pengembalian.store');

        Route::post('/orang-tua', [BkController::class, 'storeOrangTua'])->name('bk.orang-tua.store');
        Route::post('/lampiran', [BkController::class, 'uploadLampiran'])->name('bk.lampiran.store');
    });

    // API JSON BK (meniru /api/student/bk sistem lama). Hak akses rinci diperiksa di controller.
    Route::middleware('role:bk,kepala-sekolah')->prefix('/bk/api')->name('bk.api.')->group(function (): void {
        Route::get('/siswa', [BkApiController::class, 'cariSiswa'])->name('siswa');
        Route::get('/siswa/{id}', [BkApiController::class, 'profilSiswa'])->name('siswa.profil');
        Route::post('/siswa/{id}/orang-tua', [BkApiController::class, 'simpanOrangTua'])->name('siswa.orang-tua');

        Route::get('/pemanggilan', [BkApiController::class, 'daftarPemanggilan'])->name('pemanggilan');
        Route::post('/pemanggilan', [BkApiController::class, 'buatPemanggilan'])->name('pemanggilan.buat');
        Route::get('/pemanggilan/{id}', [BkApiController::class, 'detailPemanggilan'])->name('pemanggilan.detail');
        Route::put('/pemanggilan/{id}', [BkApiController::class, 'ubahPemanggilan'])->name('pemanggilan.ubah');

        Route::get('/pendampingan', [BkApiController::class, 'daftarPendampingan'])->name('pendampingan');
        Route::post('/pendampingan', [BkApiController::class, 'buatPendampingan'])->name('pendampingan.buat');
        Route::get('/pendampingan/{id}', [BkApiController::class, 'detailPendampingan'])->name('pendampingan.detail');
        Route::put('/pendampingan/{id}', [BkApiController::class, 'ubahPendampingan'])->name('pendampingan.ubah');

        Route::get('/pengembalian', [BkApiController::class, 'daftarPengembalian'])->name('pengembalian');
        Route::post('/pengembalian', [BkApiController::class, 'ajukanPengembalian'])->name('pengembalian.ajukan');
        Route::get('/pengembalian/{id}', [BkApiController::class, 'detailPengembalian'])->name('pengembalian.detail');
        Route::get('/pengembalian/{id}/riwayat', [BkApiController::class, 'riwayatPengembalian'])->name('pengembalian.riwayat');
        Route::put('/pengembalian/{id}', [BkApiController::class, 'ubahPengembalian'])->name('pengembalian.ubah');
        Route::post('/pengembalian/{id}/keputusan', [BkApiController::class, 'putuskanPengembalian'])->name('pengembalian.keputusan');
        Route::post('/pengembalian/{id}/selesai', [BkApiController::class, 'selesaikanPengembalian'])->name('pengembalian.selesai');

        Route::get('/lampiran', [BkApiController::class, 'daftarLampiran'])->name('lampiran');
        Route::post('/lampiran', [BkApiController::class, 'unggahLampiran'])->name('lampiran.unggah');
        Route::get('/lampiran/{id}', [BkApiController::class, 'unduhLampiran'])->name('lampiran.unduh');

        Route::get('/surat/pratinjau', [BkApiController::class, 'pratinjauSurat'])->name('surat.pratinjau');
        Route::get('/surat', [BkApiController::class, 'daftarSurat'])->name('surat');
        Route::post('/surat', [BkApiController::class, 'terbitkanSurat'])->name('surat.terbitkan');
        Route::get('/surat/{id}', [BkApiController::class, 'detailSurat'])->name('surat.detail');
    });

    Route::middleware('role:kepala-sekolah')->prefix('/kepsek')->group(function (): void {
        Route::get('/absensi-guru', [KepsekController::class, 'absensiGuru'])->name('kepsek.absensi-guru');
        Route::get('/absensi-siswa', [KepsekController::class, 'absensiSiswa'])->name('kepsek.absensi-siswa');
        Route::get('/perangkat-ajar', [KepsekController::class, 'perangkatAjar'])->name('kepsek.perangkat');
        Route::get('/evaluasi-kinerja', [KepsekController::class, 'evaluasiKinerja'])->name('kepsek.evaluasi');
        Route::get('/evaluasi-kinerja/template', [KepsekController::class, 'templateEvaluasi'])->name('kepsek.evaluasi.template');
        Route::post('/evaluasi-kinerja/import', [KepsekController::class, 'importEvaluasi'])->name('kepsek.evaluasi.import');
        Route::get('/pkl', [KepsekController::class, 'pkl'])->name('kepsek.pkl');
        Route::get('/ukk', [KepsekController::class, 'ukk'])->name('kepsek.ukk');
        Route::get('/persetujuan-pengembalian', [KepsekController::class, 'persetujuanPengembalian'])->name('kepsek.pengembalian');
        Route::get('/persetujuan-pengembalian/{id}', [KepsekController::class, 'tinjauPengembalian'])->name('kepsek.pengembalian.tinjau');
        Route::get('/rekap-nilai-final', [KepsekController::class, 'rekapNilaiFinal'])->name('kepsek.rekap-nilai');

        // API JSON Pemeriksaan Perangkat & Evaluasi Kinerja (daftar/berkas/review perangkat memakai WakaApiController).
        Route::prefix('/api')->name('kepsek.api.')->group(function (): void {
            Route::get('/perangkat', [WakaApiController::class, 'perangkat'])->name('perangkat');
            Route::get('/perangkat/{id}/berkas', [WakaApiController::class, 'berkasPerangkat'])->name('perangkat.berkas');
            Route::post('/perangkat/{id}/review', [WakaApiController::class, 'reviewPerangkat'])->name('perangkat.review');
            Route::get('/perangkat/{id}/riwayat', [KepsekApiController::class, 'riwayatPerangkat'])->name('perangkat.riwayat');
            Route::get('/evaluasi/guru', [KepsekApiController::class, 'guruEvaluasi'])->name('evaluasi.guru');
            Route::get('/evaluasi', [KepsekApiController::class, 'evaluasi'])->name('evaluasi');
            Route::post('/evaluasi', [KepsekApiController::class, 'simpanEvaluasi'])->name('evaluasi.simpan');
        });
    });

    // API baca bersama Kepala Sekolah & Waka: rekap kelas/nilai (WaliApiController tanpa batas wali) dan absensi guru.
    Route::middleware('role:kepala-sekolah,waka-sekolah')->prefix('/pimpinan/api')->name('pimpinan.api.')->group(function (): void {
        Route::get('/kelas', [WaliApiController::class, 'kelas'])->name('kelas');
        Route::get('/kelas/{id}/mapel', [WaliApiController::class, 'mapelKelas'])->name('kelas.mapel');
        Route::get('/presensi/rekap-mapel', [WaliApiController::class, 'rekapMapel'])->name('rekap-mapel');
        Route::get('/rekap-nilai', [WaliApiController::class, 'rekapNilai'])->name('rekap-nilai');
        Route::get('/absensi-guru', [PimpinanApiController::class, 'absensiGuru'])->name('absensi-guru');
        Route::get('/absensi-guru/{id}/foto/{jenis}', [PimpinanApiController::class, 'fotoAbsensiGuru'])->name('absensi-guru.foto');

        // Monitoring PKL & UKK: endpoint baca milik Vokasi (tanpa ubah/hapus).
        Route::prefix('/vokasi')->name('vokasi.')->group(function (): void {
            Route::get('/kelas', [PklApiController::class, 'kelas'])->name('kelas');
            Route::get('/siswa', [PklApiController::class, 'siswa'])->name('siswa');
            Route::get('/pkl/lokasi', [PklApiController::class, 'lokasi'])->name('pkl.lokasi');
            Route::get('/pkl/lokasi/{id}/foto', [PklApiController::class, 'fotoLokasi'])->name('pkl.lokasi.foto');
            Route::get('/pkl/progres', [PklApiController::class, 'progres'])->name('pkl.progres');
            Route::get('/pkl/nilai', [PklApiController::class, 'nilai'])->name('pkl.nilai');
            Route::get('/ukk/soal', [UkkApiController::class, 'soal'])->name('ukk.soal');
            Route::get('/ukk/soal/{id}/berkas', [UkkApiController::class, 'berkasSoal'])->name('ukk.soal.berkas');
            Route::get('/ukk/progres', [UkkApiController::class, 'progres'])->name('ukk.progres');
            Route::get('/ukk/nilai', [UkkApiController::class, 'nilai'])->name('ukk.nilai');
            Route::get('/ukk/sertifikat', [UkkApiController::class, 'sertifikat'])->name('ukk.sertifikat');
            Route::get('/ukk/sertifikat/{id}/berkas', [UkkApiController::class, 'berkasSertifikat'])->name('ukk.sertifikat.berkas');
        });
    });

    Route::middleware('role:waka-sekolah')->prefix('/waka')->group(function (): void {
        Route::get('/kurikulum', [WakaController::class, 'kurikulum'])->name('waka.kurikulum');
        Route::post('/kurikulum/program', [WakaController::class, 'storeProgram'])->name('waka.kurikulum.program');
        Route::put('/kurikulum/program/{id}', [WakaController::class, 'updateProgram'])->name('waka.kurikulum.program.update');
        Route::delete('/kurikulum/program/{id}', [WakaController::class, 'destroyProgram'])->name('waka.kurikulum.program.destroy');
        Route::post('/kurikulum/supervisi', [WakaController::class, 'storeSupervisi'])->name('waka.kurikulum.supervisi');
        Route::put('/kurikulum/supervisi/{id}', [WakaController::class, 'updateSupervisi'])->name('waka.kurikulum.supervisi.update');
        Route::delete('/kurikulum/supervisi/{id}', [WakaController::class, 'destroySupervisi'])->name('waka.kurikulum.supervisi.destroy');
        Route::get('/jadwal', [WakaController::class, 'jadwal'])->name('waka.jadwal');
        Route::get('/absensi-guru', [WakaController::class, 'absensiGuru'])->name('waka.absensi-guru');
        Route::get('/perangkat', [WakaController::class, 'perangkat'])->name('waka.perangkat');
        Route::post('/perangkat/{id}/review', [WakaController::class, 'reviewPerangkat'])->name('waka.perangkat.review');
        Route::get('/parenting', [WakaController::class, 'parenting'])->name('waka.parenting');

        // API JSON monitoring Waka (data halaman monitoring Waka sistem lama, skema PDM v2).
        Route::prefix('/api')->name('waka.api.')->group(function (): void {
            Route::get('/kelas', [WakaApiController::class, 'kelas'])->name('kelas');
            Route::get('/absensi-guru', [WakaApiController::class, 'absensiGuru'])->name('absensi-guru');
            Route::get('/absensi-guru/{id}/foto', [WakaApiController::class, 'fotoAbsensi'])->name('absensi-guru.foto');
            Route::get('/perangkat', [WakaApiController::class, 'perangkat'])->name('perangkat');
            Route::get('/perangkat/{id}/berkas', [WakaApiController::class, 'berkasPerangkat'])->name('perangkat.berkas');
            Route::post('/perangkat/{id}/review', [WakaApiController::class, 'reviewPerangkat'])->name('perangkat.review');
            Route::get('/parenting', [WakaApiController::class, 'parenting'])->name('parenting');
            Route::get('/parenting/{id}/dokumentasi', [WakaApiController::class, 'dokumentasiParenting'])->name('parenting.dokumentasi');
        });
    });
});
