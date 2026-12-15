import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Head } from '@inertiajs/react';
import axios from 'axios';
import toast from 'react-hot-toast';
import * as XLSX from 'xlsx';

import { absensiGuruApi, type BarisAbsensiGuru, type JenisAbsenGuru } from '@/features/absensi-guru/api';
import { inputNilaiApi, pesanError } from '@/features/input-nilai/api';
import { KotakCari, PageLoading, Paginasi } from '@/features/input-nilai/Komponen';
import MenuAksi from '@/features/input-nilai/MenuAksi';
import type { TahunAjaran } from '@/features/input-nilai/tipe';
import usePagination from '@/hooks/usePagination';
import AppLayout from '@/layouts/AppLayout';

/**
 * Absensi Guru (absen masuk/pulang dengan foto), dipindahkan dari halaman lama
 * `guru-mapel/AbsensiGuruPage`. API: `/guru/absensi-guru/*` (AbsensiGuruApiController).
 * Batas absen masuk 07.30 WIB; lewat dari itu guru bisa memilih "Kirim Terlambat".
 */

type JenisModal = 'success' | 'error' | 'warning' | 'info';

interface ModalAlert {
    title: string;
    message: string;
    type: JenisModal;
    forceLate?: boolean;
}

const IKON: Record<JenisModal, string> = { success: '✓', error: '✕', warning: '!', info: 'ℹ' };
const WARNA_IKON: Record<JenisModal, string> = {
    success: 'bg-green-100 text-green-600',
    error: 'bg-red-100 text-red-600',
    warning: 'bg-yellow-100 text-yellow-600',
    info: 'bg-blue-100 text-blue-600',
};

const formatJam = (iso: string | null): string =>
    iso ? `${new Date(iso).toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit' })} WIB` : '-';

function bacaSebagaiDataUrl(berkas: Blob): Promise<string> {
    return new Promise((selesai) => {
        const pembaca = new FileReader();
        pembaca.onloadend = () => selesai(String(pembaca.result));
        pembaca.readAsDataURL(berkas);
    });
}

function KotakPesan({ alert, onTutup, onKirimTerlambat }: { alert: ModalAlert; onTutup: () => void; onKirimTerlambat: () => void }) {
    return (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
            <div role="alertdialog" aria-label={alert.title} className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-xl text-center">
                <div className={`mx-auto flex items-center justify-center h-12 w-12 rounded-full mb-4 font-bold text-lg ${WARNA_IKON[alert.type]}`}>
                    {IKON[alert.type]}
                </div>
                <h3 className="text-lg font-bold text-gray-800 mb-2">{alert.title}</h3>
                <p className="text-sm text-gray-600 mb-6">{alert.message}</p>
                <div className="flex flex-col gap-2">
                    {alert.forceLate && (
                        <button
                            type="button"
                            onClick={onKirimTerlambat}
                            className="w-full bg-amber-600 hover:bg-amber-700 text-white font-medium py-2.5 rounded-xl transition shadow-sm"
                        >
                            ⏰ Kirim Terlambat
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={onTutup}
                        className={`w-full py-2.5 rounded-xl font-medium transition ${
                            alert.forceLate
                                ? 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                                : 'bg-[var(--smk-primary)] hover:bg-[var(--smk-primary-dark)] text-white'
                        }`}
                    >
                        {alert.forceLate ? 'Batal' : 'Tutup'}
                    </button>
                </div>
            </div>
        </div>
    );
}

function SelFoto({ url, alt, onBuka }: { url: string | null; alt: string; onBuka: (url: string) => void }) {
    if (!url) return <>-</>;
    return (
        <button type="button" onClick={() => onBuka(url)} aria-label={`Lihat ${alt}`} className="block">
            <img src={url} alt={alt} className="w-16 h-16 object-cover rounded-lg border cursor-pointer hover:opacity-80" />
        </button>
    );
}

export default function AbsensiGuruIndex() {
    const [foto, setFoto] = useState<Blob | null>(null);
    const [preview, setPreview] = useState('');
    const [keterangan, setKeterangan] = useState('');
    const [riwayat, setRiwayat] = useState<BarisAbsensiGuru[]>([]);
    const [hariIni, setHariIni] = useState('');
    const [loading, setLoading] = useState(false);
    const [loadingRiwayat, setLoadingRiwayat] = useState(true);
    const [previewRiwayat, setPreviewRiwayat] = useState<string | null>(null);
    const [jenis, setJenis] = useState<JenisAbsenGuru>('Masuk');
    const [fileKey, setFileKey] = useState(0);
    const [searchQuery, setSearchQuery] = useState('');
    const [modalAlert, setModalAlert] = useState<ModalAlert | null>(null);

    const [daftarTahunAjaran, setDaftarTahunAjaran] = useState<TahunAjaran[]>([]);
    const [tahunAjaranId, setTahunAjaranId] = useState<string | null>(null);

    const [isCameraOpen, setIsCameraOpen] = useState(false);
    const [showPhotoOptions, setShowPhotoOptions] = useState(false);
    const videoRef = useRef<HTMLVideoElement>(null);
    const mediaStreamRef = useRef<MediaStream | null>(null);
    const galleryRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        inputNilaiApi
            .getTahunAjaran()
            .then((res) => {
                setDaftarTahunAjaran(res.data);
                setTahunAjaranId(res.data.find((t) => t.is_active)?.id ?? '');
            })
            .catch(() => setTahunAjaranId(''));
    }, []);

    const loadAbsensi = useCallback(async () => {
        if (tahunAjaranId === null) return;
        setLoadingRiwayat(true);
        try {
            const res = await absensiGuruApi.getRiwayat(tahunAjaranId ? { tahun_ajaran_id: tahunAjaranId } : {});
            setRiwayat(res.data.riwayat);
            setHariIni(res.data.hari_ini);
        } catch (err) {
            toast.error(pesanError(err, 'Gagal memuat riwayat absensi'));
        } finally {
            setLoadingRiwayat(false);
        }
    }, [tahunAjaranId]);

    useEffect(() => {
        void loadAbsensi();
    }, [loadAbsensi]);

    const stopStream = () => {
        mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;
    };

    useEffect(() => stopStream, []);

    const absensiHariIni = riwayat.find((item) => item.tanggal === hariIni);
    const sudahMasuk = Boolean(absensiHariIni);
    const sudahPulang = Boolean(absensiHariIni?.jam_keluar);
    const selesai = sudahMasuk && sudahPulang;

    useEffect(() => {
        setJenis(sudahMasuk && !sudahPulang ? 'Pulang' : 'Masuk');
    }, [sudahMasuk, sudahPulang]);

    const pakaiFoto = async (berkas: Blob) => {
        setFoto(berkas);
        setPreview(await bacaSebagaiDataUrl(berkas));
    };

    const handleFotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const berkas = e.target.files?.[0];
        if (berkas) void pakaiFoto(berkas);
    };

    const startCamera = async () => {
        setShowPhotoOptions(false);
        setIsCameraOpen(true);
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
            mediaStreamRef.current = stream;
            if (videoRef.current) videoRef.current.srcObject = stream;
        } catch {
            setModalAlert({
                title: 'Akses Kamera Ditolak',
                message: 'Tidak dapat mengakses kamera. Pastikan izin browser sudah diaktifkan.',
                type: 'error',
            });
            setIsCameraOpen(false);
        }
    };

    const stopCamera = () => {
        stopStream();
        setIsCameraOpen(false);
    };

    const capturePhoto = () => {
        const video = videoRef.current!;
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth || 640;
        canvas.height = video.videoHeight || 480;
        canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(
            (blob) => {
                if (blob) void pakaiFoto(blob);
            },
            'image/jpeg',
            0.9,
        );
        stopCamera();
    };

    const executeSubmit = async (forceTerlambat: boolean) => {
        setLoading(true);
        try {
            await absensiGuruApi.simpan({ jenis, foto: foto!, keterangan, forceTerlambat });
            setModalAlert({
                title: 'Berhasil',
                message: `Absensi ${jenis.toLowerCase()} ${forceTerlambat ? '(Terlambat) ' : ''}berhasil disimpan.`,
                type: 'success',
            });
            setFoto(null);
            setPreview('');
            setKeterangan('');
            setFileKey((k) => k + 1);
            await loadAbsensi();
        } catch (err) {
            const data: unknown = axios.isAxiosError(err) ? err.response?.data : null;
            const terlambat = typeof data === 'object' && data !== null && (data as { canForceLate?: boolean }).canForceLate === true;
            setModalAlert({
                title: terlambat ? 'Peringatan Waktu' : 'Gagal Menyimpan Absensi',
                message: pesanError(err, 'Gagal menyimpan absensi guru'),
                type: terlambat ? 'warning' : 'error',
                forceLate: terlambat,
            });
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        if (!foto) {
            setModalAlert({ title: 'Peringatan', message: 'Foto absensi wajib diunggah.', type: 'warning' });
            return;
        }
        void executeSubmit(false);
    };

    const q = searchQuery.trim().toLowerCase();
    const filtered = riwayat.filter(
        (item) =>
            !q ||
            [item.tanggal, formatJam(item.jam_masuk), formatJam(item.jam_keluar), item.status, item.keterangan ?? ''].some((t) =>
                t.toLowerCase().includes(q),
            ),
    );

    const handleExportExcel = () => {
        const rows = filtered.map((item, index) => ({
            No: index + 1,
            Tanggal: item.tanggal,
            'Jam Masuk': formatJam(item.jam_masuk),
            'Jam Keluar': formatJam(item.jam_keluar),
            Status: item.status,
            Keterangan: item.keterangan || '-',
        }));
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Absensi Guru');
        XLSX.writeFile(wb, 'riwayat-absensi-guru.xlsx');
    };

    const scrollToForm = () => {
        document.getElementById('form-aksi')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };

    const pg = usePagination(filtered);

    return (
        <AppLayout>
            <Head title="Absensi Guru" />
            <div className="w-full">
                {modalAlert && (
                    <KotakPesan
                        alert={modalAlert}
                        onTutup={() => setModalAlert(null)}
                        onKirimTerlambat={() => {
                            setModalAlert(null);
                            void executeSubmit(true);
                        }}
                    />
                )}

                {isCameraOpen && (
                    <div className="fixed inset-0 bg-black z-50">
                        <div className="relative w-full h-full flex flex-col items-center justify-center">
                            <h3 className="absolute top-0 inset-x-0 z-10 px-4 py-4 text-center font-semibold text-white bg-black/40">
                                Ambil Foto Kamera
                            </h3>
                            <div className="w-full h-full bg-black overflow-hidden flex items-center justify-center">
                                <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
                            </div>
                            <div className="absolute bottom-0 inset-x-0 z-10 flex gap-3 p-4 bg-black/40">
                                <button
                                    type="button"
                                    onClick={capturePhoto}
                                    className="flex-1 bg-[var(--smk-primary)] hover:bg-[var(--smk-primary-dark)] text-white py-3 rounded-lg font-medium transition"
                                >
                                    Ambil Foto
                                </button>
                                <button
                                    type="button"
                                    onClick={stopCamera}
                                    className="flex-1 bg-white/90 hover:bg-white text-gray-800 py-3 rounded-lg font-medium transition"
                                >
                                    Batal
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {showPhotoOptions && (
                    <div
                        className="fixed inset-0 bg-black/60 z-40 flex items-center justify-center p-4"
                        onClick={() => setShowPhotoOptions(false)}
                    >
                        <div
                            role="dialog"
                            aria-label="Tambah Foto Absensi"
                            className="bg-white rounded-xl p-5 max-w-sm w-full shadow-2xl"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <h3 className="font-semibold text-gray-800 text-center mb-4">Tambah Foto Absensi</h3>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <button
                                    type="button"
                                    onClick={() => void startCamera()}
                                    className="py-3 border border-blue-200 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold text-sm transition"
                                >
                                    Buka Kamera
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowPhotoOptions(false);
                                        galleryRef.current?.click();
                                    }}
                                    className="py-3 border border-green-200 rounded-lg bg-green-50 hover:bg-green-100 text-green-700 font-semibold text-sm transition"
                                >
                                    Pilih Gambar/File
                                </button>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowPhotoOptions(false)}
                                className="w-full mt-3 py-2 text-sm text-gray-500 hover:text-gray-700"
                            >
                                Batal
                            </button>
                        </div>
                    </div>
                )}

                {previewRiwayat && (
                    <div
                        className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4"
                        onClick={() => setPreviewRiwayat(null)}
                    >
                        <div
                            role="dialog"
                            aria-label="Foto Absensi"
                            className="bg-white rounded-xl p-4 max-w-3xl max-h-[90vh]"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="flex justify-between items-center mb-3">
                                <h3 className="font-semibold text-gray-800">Foto Absensi</h3>
                                <button
                                    type="button"
                                    onClick={() => setPreviewRiwayat(null)}
                                    className="px-3 py-1 rounded bg-gray-100 hover:bg-gray-200"
                                >
                                    Tutup
                                </button>
                            </div>
                            <img src={previewRiwayat} alt="Preview Foto Absensi" className="max-w-full max-h-[75vh] object-contain rounded-lg" />
                        </div>
                    </div>
                )}

                <div className="bg-white rounded-xl shadow-sm border border-gray-200 px-4 md:px-6 py-5 mb-6 flex flex-wrap justify-between items-start gap-3">
                    <div>
                        <h1 className="text-2xl font-bold text-gray-800 mb-2">Absensi Guru</h1>
                        <p className="text-gray-600">Guru mapel melakukan absensi masuk dan pulang menggunakan foto.</p>
                    </div>
                    <MenuAksi
                        tambahLabel="Tambah Absensi"
                        onTambah={scrollToForm}
                        onExport={handleExportExcel}
                        exportDisabled={filtered.length === 0}
                        onImportUnavailable={() =>
                            toast.error('Import Excel tidak tersedia. Absensi guru dilakukan secara interaktif dengan foto.')
                        }
                    />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <form id="form-aksi" onSubmit={handleSubmit} className="bg-white rounded-xl shadow p-4 md:p-6" aria-label="Form Absensi">
                        <h2 className="text-lg font-semibold mb-4">Form Absensi</h2>

                        <label className="block mb-4">
                            <span className="block font-medium mb-2">Jenis Absensi</span>
                            <select
                                value={jenis}
                                onChange={(e) => setJenis(e.target.value as JenisAbsenGuru)}
                                disabled={selesai}
                                className="w-full border rounded-lg p-2 disabled:bg-gray-100 disabled:cursor-not-allowed"
                            >
                                <option value="Masuk" disabled={sudahMasuk}>
                                    Clock In — Absen Masuk{sudahMasuk ? ' (sudah tercatat)' : ''}
                                </option>
                                <option value="Pulang" disabled={sudahPulang}>
                                    Clock Out — Absen Pulang{sudahPulang ? ' (sudah tercatat)' : ''}
                                </option>
                            </select>
                        </label>

                        <div className="mb-4">
                            <span className="block font-medium mb-2">Foto Absensi {selesai ? '' : jenis}</span>
                            <input
                                key={`gal-${fileKey}`}
                                ref={galleryRef}
                                type="file"
                                accept="image/*"
                                onChange={handleFotoChange}
                                aria-label="Berkas foto absensi"
                                className="hidden"
                            />
                            <button
                                type="button"
                                onClick={() => setShowPhotoOptions(true)}
                                disabled={selesai}
                                className="w-full min-h-32 border-2 border-dashed border-blue-300 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold text-sm transition disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                                {preview ? 'Ganti Foto Absensi' : 'Tambah Foto Absensi'}
                                <span className="block mt-1 text-xs font-normal text-blue-600">Klik untuk memilih kamera atau gambar/file</span>
                            </button>
                        </div>

                        {preview && (
                            <div className="mb-4">
                                <img src={preview} alt="Preview absensi" className="w-48 h-48 object-cover rounded-lg border" />
                            </div>
                        )}

                        <label className="block mb-4">
                            <span className="block font-medium mb-2">Keterangan</span>
                            <textarea
                                value={keterangan}
                                onChange={(e) => setKeterangan(e.target.value)}
                                rows={3}
                                disabled={selesai}
                                className="w-full border rounded-lg p-2 disabled:bg-gray-100"
                                placeholder="Opsional"
                            />
                        </label>

                        <button
                            type="submit"
                            disabled={loading || selesai}
                            className="bg-[var(--smk-primary)] hover:bg-[var(--smk-primary-dark)] text-white px-4 py-2 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {loading ? 'Menyimpan...' : selesai ? 'Absensi hari ini sudah lengkap' : `Simpan Absensi ${jenis}`}
                        </button>

                        {sudahMasuk && !sudahPulang && (
                            <p className="text-xs text-gray-500 mt-3">
                                Absensi masuk sudah tercatat pukul {formatJam(absensiHariIni!.jam_masuk)}. Pilih Clock Out lalu unggah foto untuk
                                absen pulang.
                            </p>
                        )}
                    </form>

                    <div className="bg-white rounded-xl shadow p-4 md:p-6">
                        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                            <h2 className="text-lg font-semibold">Riwayat Absensi</h2>
                            <label className="block min-w-40">
                                <span className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-1.5">Tahun Ajaran</span>
                                <select
                                    value={tahunAjaranId ?? ''}
                                    onChange={(e) => setTahunAjaranId(e.target.value)}
                                    aria-label="Tahun Ajaran"
                                    className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm bg-white"
                                >
                                    <option value="">Semua tahun ajaran</option>
                                    {daftarTahunAjaran.map((t) => (
                                        <option key={t.id} value={t.id}>
                                            {t.label}
                                            {t.is_active ? ' (aktif)' : ''}
                                        </option>
                                    ))}
                                </select>
                            </label>
                        </div>

                        <div className="mb-3">
                            <KotakCari nilai={searchQuery} onUbah={setSearchQuery} placeholder="Cari tanggal, status, atau keterangan..." />
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full border text-sm">
                                <thead>
                                    <tr className="bg-gray-100">
                                        <th className="border p-2 text-left">Foto Masuk</th>
                                        <th className="border p-2 text-left">Foto Pulang</th>
                                        <th className="border p-2 text-left">Tanggal</th>
                                        <th className="border p-2 text-left">Jam Masuk</th>
                                        <th className="border p-2 text-left">Jam Keluar</th>
                                        <th className="border p-2 text-left">Status</th>
                                        <th className="border p-2 text-left">Keterangan</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {loadingRiwayat ? (
                                        <tr>
                                            <td colSpan={7} className="border p-4">
                                                <PageLoading label="Memuat riwayat absensi..." />
                                            </td>
                                        </tr>
                                    ) : filtered.length === 0 ? (
                                        <tr>
                                            <td colSpan={7} className="border p-6 text-center text-gray-500">
                                                {searchQuery ? 'Tidak ada riwayat yang cocok' : 'Belum ada riwayat absensi.'}
                                            </td>
                                        </tr>
                                    ) : (
                                        pg.items.map((item) => (
                                            <tr key={item.id}>
                                                <td className="border p-2">
                                                    <SelFoto url={item.foto_url} alt="Foto Absensi Masuk" onBuka={setPreviewRiwayat} />
                                                </td>
                                                <td className="border p-2">
                                                    <SelFoto url={item.foto_pulang_url} alt="Foto Absensi Pulang" onBuka={setPreviewRiwayat} />
                                                </td>
                                                <td className="border p-2">{item.tanggal}</td>
                                                <td className="border p-2">{formatJam(item.jam_masuk)}</td>
                                                <td className="border p-2">{formatJam(item.jam_keluar)}</td>
                                                <td className="border p-2">{item.status}</td>
                                                <td className="border p-2">{item.keterangan || '-'}</td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                        <div className="pt-3">
                            <Paginasi pagination={pg} label="riwayat" />
                        </div>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
