import { useCallback, useEffect, useRef, useState } from 'react';
import { Head } from '@inertiajs/react';
import toast from 'react-hot-toast';

import { unduhExcel } from '@/features/bersama/Absensi';
import {
    downloadExcelTemplate,
    findByNormalizedName,
    hariIniLokal,
    normalizeDate,
    pickField,
    pickRawField,
    readExcelFile,
    summarizeImportResult,
} from '@/features/bersama/importExcel';
import PilihTahunAjaran from '@/features/bersama/PilihTahunAjaran';
import PratinjauGambar from '@/features/bersama/PratinjauGambar';
import { pesanError } from '@/features/input-nilai/api';
import { KotakCari, PageLoading } from '@/features/input-nilai/Komponen';
import MenuAksi from '@/features/input-nilai/MenuAksi';
import { type Kebersihan, waliApi } from '@/features/wali/api';
import useKelasWali from '@/features/wali/useKelasWali';
import AppLayout from '@/layouts/AppLayout';

/** Kebersihan Kelas, dipindahkan dari halaman lama `wali-kelas/KebersihanKelasPage`. */

const ASPEK = ['Meja & Kursi', 'Lantai', 'Papan Tulis', 'Jendela & Pintu', 'Sampah'] as const;
const OPSI = ['Sangat Bersih', 'Bersih', 'Cukup', 'Kotor'] as const;
const WARNA: Record<string, string> = {
    'Sangat Bersih': 'bg-green-500 text-white',
    Bersih: 'bg-blue-500 text-white',
    Cukup: 'bg-yellow-400 text-white',
    Kotor: 'bg-red-500 text-white',
};
const MAKS_FOTO = 20 * 1024 * 1024;

const kelasLabel = 'block text-xs font-bold text-gray-500 uppercase tracking-widest mb-1.5';
const kelasKontrol = 'w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500';

const formatTanggal = (t: string) => new Date(`${t}T00:00:00`).toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });

export default function WaliKebersihanIndex() {
    const { ta, kelasList, kelasId, setKelasId, namaKelas } = useKelasWali();
    const [tanggal, setTanggal] = useState(hariIniLokal());
    const [penilaian, setPenilaian] = useState<Record<string, string>>({});
    const [catatan, setCatatan] = useState('');
    const [file, setFile] = useState<File | null>(null);
    const [histori, setHistori] = useState<Kebersihan[]>([]);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [importing, setImporting] = useState(false);
    const [cari, setCari] = useState('');
    const [pratinjau, setPratinjau] = useState<{ src: string; nama: string } | null>(null);
    const fileRef = useRef<HTMLInputElement>(null);

    const muat = useCallback(async () => {
        if (!kelasId) {
            setHistori([]);
            return;
        }
        setLoading(true);
        try {
            setHistori((await waliApi.getKebersihan(kelasId)).data);
        } catch (err) {
            toast.error(pesanError(err, 'Gagal mengambil riwayat kebersihan kelas'));
            setHistori([]);
        } finally {
            setLoading(false);
        }
    }, [kelasId]);

    useEffect(() => {
        void muat();
    }, [muat]);

    const q = cari.trim().toLowerCase();
    const filtered = histori.filter(
        (h) => !q || [h.catatan ?? '', h.tanggal, JSON.stringify(h.penilaian)].some((t) => t.toLowerCase().includes(q)),
    );

    const pilihFile = (input: HTMLInputElement) => {
        const f = input.files?.[0] ?? null;
        if (f && !f.type.startsWith('image/')) {
            toast.error('Dokumentasi harus berupa file gambar');
            input.value = '';
            setFile(null);
            return;
        }
        if (f && f.size > MAKS_FOTO) {
            toast.error('Ukuran foto maksimal 20MB');
            input.value = '';
            setFile(null);
            return;
        }
        setFile(f);
    };

    const resetForm = () => {
        setPenilaian({});
        setCatatan('');
        setFile(null);
        setTanggal(hariIniLokal());
        fileRef.current!.value = '';
    };

    const handleSimpan = async () => {
        if (!kelasId) {
            toast.error('Pilih kelas terlebih dahulu');
            return;
        }
        if (!tanggal) {
            toast.error('Tanggal wajib diisi');
            return;
        }
        if (Object.keys(penilaian).length === 0) {
            toast.error('Isi minimal satu aspek penilaian');
            return;
        }
        setSaving(true);
        try {
            await waliApi.simpanKebersihan({ kelas_id: kelasId, tanggal, penilaian, catatan, foto: file });
            toast.success('Data kebersihan kelas berhasil disimpan');
            resetForm();
            await muat();
        } catch (err) {
            toast.error(pesanError(err, 'Gagal menyimpan data kebersihan kelas'));
        } finally {
            setSaving(false);
        }
    };

    const handleImport = async (fileImport: File) => {
        setImporting(true);
        try {
            const rows = await readExcelFile(fileImport);
            if (!rows.length) {
                toast.error('File Excel kosong atau tidak berisi data');
                return;
            }
            let berhasil = 0;
            const pesanGagal: string[] = [];
            for (const [i, row] of rows.entries()) {
                try {
                    const nilai: Record<string, string> = {};
                    ASPEK.forEach((a) => {
                        const n = pickField(row, [a]);
                        if (n) nilai[a] = n;
                    });
                    if (Object.keys(nilai).length === 0) throw new Error('Minimal satu aspek penilaian wajib diisi');
                    const namaKelasRow = pickField(row, ['Kelas', 'nama kelas']);
                    const kelas = findByNormalizedName(kelasList, namaKelasRow, [(k) => k.nama_kelas]) ?? kelasList.find((k) => k.id === kelasId);
                    if (!kelas) throw new Error(`Kelas "${namaKelasRow}" tidak ditemukan`);
                    await waliApi.simpanKebersihan({
                        kelas_id: kelas.id,
                        tanggal: normalizeDate(pickRawField(row, ['Tanggal'])) || hariIniLokal(),
                        penilaian: nilai,
                        catatan: pickField(row, ['Catatan']),
                    });
                    berhasil += 1;
                } catch (err) {
                    pesanGagal.push(`Baris ${i + 2}: ${pesanError(err, (err as Error).message)}`);
                }
            }
            summarizeImportResult(toast, { berhasil, gagal: pesanGagal.length, pesanGagal, label: 'kebersihan' });
            if (berhasil > 0) await muat();
        } catch (err) {
            toast.error('Gagal membaca file Excel');
            throw err;
        } finally {
            setImporting(false);
        }
    };

    return (
        <AppLayout>
            <Head title="Kebersihan Kelas" />
            <div className="w-full">
                {pratinjau && <PratinjauGambar src={pratinjau.src} nama={pratinjau.nama} onClose={() => setPratinjau(null)} />}

                <div className="bg-white rounded-xl shadow-sm border border-gray-200 px-4 md:px-6 py-5 mb-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h1 className="text-2xl font-bold text-gray-800 tracking-tight">KEBERSIHAN KELAS</h1>
                            <p className="text-sm text-gray-500 mt-0.5">Penilaian kebersihan, catatan umum, dan dokumentasi kelas</p>
                        </div>
                        <MenuAksi
                            tambahLabel="Tambah Data"
                            onTambah={() => document.getElementById('form-aksi')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                            onExport={() =>
                                unduhExcel(
                                    filtered.map((h, i) => ({
                                        No: i + 1,
                                        Tanggal: formatTanggal(h.tanggal),
                                        Kelas: namaKelas,
                                        ...h.penilaian,
                                        Catatan: h.catatan ?? '-',
                                    })),
                                    'Kebersihan Kelas',
                                    'kebersihan-kelas',
                                )
                            }
                            exportDisabled={filtered.length === 0}
                            importProps={{
                                onFile: handleImport,
                                loading: importing,
                                onDownloadTemplate: () =>
                                    downloadExcelTemplate({
                                        headers: ['Kelas', 'Tanggal', 'Catatan', ...ASPEK],
                                        sampleRows: [['XII RPL 1', '2026-08-01', 'Kelas sudah bersih', 'Bersih', 'Bersih', 'Cukup', 'Bersih', 'Sangat Bersih']],
                                        sheetName: 'Template Kebersihan',
                                        fileName: 'template-import-kebersihan',
                                    }),
                                title: 'Import Excel Kebersihan',
                                hint: 'Tanpa foto. Kolom: Kelas, Tanggal, Catatan, dan aspek penilaian',
                            }}
                        />
                    </div>
                </div>

                <div className="space-y-6">
                    <div id="form-aksi" className="bg-white rounded-2xl shadow-sm border border-gray-200 p-4 md:p-5">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-5">
                            <label className="block">
                                <span className={kelasLabel}>Kelas</span>
                                <select value={kelasId} onChange={(e) => setKelasId(e.target.value)} aria-label="Kelas" className={kelasKontrol}>
                                    <option value="">-- Pilih Kelas --</option>
                                    {kelasList.map((k) => (
                                        <option key={k.id} value={k.id}>
                                            {k.nama_kelas}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <label className="block">
                                <span className={kelasLabel}>Tanggal</span>
                                <input type="date" value={tanggal} onChange={(e) => setTanggal(e.target.value)} aria-label="Tanggal" className={kelasKontrol} />
                            </label>
                        </div>

                        {namaKelas && (
                            <div className="mb-5 rounded-xl bg-blue-50 border border-blue-100 px-4 py-3">
                                <p className="text-sm text-blue-700">
                                    Kelas yang sedang dinilai: <span className="font-bold">{namaKelas}</span>
                                </p>
                            </div>
                        )}

                        <div className="mb-5">
                            <h3 className="font-bold text-gray-700 mb-3 text-sm">Penilaian Per Aspek</h3>
                            <div className="space-y-3">
                                {ASPEK.map((aspek) => (
                                    <div
                                        key={aspek}
                                        role="group"
                                        aria-label={aspek}
                                        className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 border border-gray-100 rounded-xl px-4 py-3"
                                    >
                                        <span className="text-sm font-medium text-gray-700">{aspek}</span>
                                        <div className="flex flex-wrap gap-2">
                                            {OPSI.map((nilai) => (
                                                <button
                                                    key={nilai}
                                                    type="button"
                                                    aria-pressed={penilaian[aspek] === nilai}
                                                    onClick={() => setPenilaian((p) => ({ ...p, [aspek]: nilai }))}
                                                    className={`text-xs font-semibold px-3 py-1 rounded-lg border transition-all ${
                                                        penilaian[aspek] === nilai ? WARNA[nilai] : 'border-gray-200 text-gray-500 hover:bg-gray-50'
                                                    }`}
                                                >
                                                    {nilai}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <label className="block mb-5">
                            <span className={kelasLabel}>Catatan Umum</span>
                            <textarea
                                value={catatan}
                                onChange={(e) => setCatatan(e.target.value)}
                                rows={3}
                                placeholder="Contoh: Kelas sudah cukup bersih, tetapi bagian sudut belakang masih perlu diperhatikan."
                                className={`${kelasKontrol} resize-none`}
                            />
                        </label>

                        <label className="block mb-5">
                            <span className={kelasLabel}>
                                Dokumentasi Foto <span className="font-normal normal-case text-gray-400">(Opsional)</span>
                            </span>
                            <input ref={fileRef} type="file" accept="image/*" onChange={(e) => pilihFile(e.target)} className={kelasKontrol} />
                        </label>
                        {file && (
                            <div className="-mt-2 mb-5 flex items-center justify-between gap-3 rounded-xl bg-gray-50 border border-gray-200 px-4 py-3">
                                <div className="min-w-0">
                                    <p className="text-xs font-semibold text-gray-700 truncate">{file.name}</p>
                                    <p className="text-xs text-gray-400">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setFile(null);
                                        fileRef.current!.value = '';
                                    }}
                                    className="text-xs font-semibold text-red-600 hover:text-red-700"
                                >
                                    Hapus
                                </button>
                            </div>
                        )}

                        <div className="flex justify-end gap-3">
                            <button
                                type="button"
                                onClick={resetForm}
                                disabled={saving}
                                className="px-6 py-2.5 bg-gray-100 hover:bg-gray-200 disabled:opacity-60 text-gray-700 font-bold text-sm rounded-xl"
                            >
                                Reset
                            </button>
                            <button
                                type="button"
                                onClick={() => void handleSimpan()}
                                disabled={saving}
                                className="px-8 py-2.5 bg-[var(--smk-primary)] hover:bg-[var(--smk-primary-dark)] disabled:opacity-60 text-white font-bold text-sm rounded-xl shadow-sm"
                            >
                                {saving ? 'Menyimpan...' : 'Simpan Penilaian'}
                            </button>
                        </div>
                    </div>

                    <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
                        <div className="px-4 md:px-6 py-4 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h2 className="font-bold text-gray-800 text-sm uppercase tracking-wide">Riwayat Penilaian</h2>
                                <p className="text-xs text-gray-400 mt-1">Riwayat kebersihan untuk kelas {namaKelas || '-'}</p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <PilihTahunAjaran
                                    nilai={ta.tahunAjaranId}
                                    onUbah={ta.setTahunAjaranId}
                                    daftar={ta.daftar}
                                    label={null}
                                    className="min-w-40"
                                    kelasPilihan="w-full border border-gray-200 rounded-lg px-3 py-1.5 text-xs bg-white"
                                />
                                <button
                                    type="button"
                                    onClick={() => void muat()}
                                    disabled={loading}
                                    className="px-4 py-2 text-xs font-bold rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 disabled:opacity-60"
                                >
                                    {loading ? 'Memuat...' : 'Refresh'}
                                </button>
                            </div>
                        </div>
                        <div className="px-4 md:px-6 pt-4">
                            <KotakCari nilai={cari} onUbah={setCari} placeholder="Cari catatan, tanggal, atau penilaian..." />
                        </div>
                        {loading ? (
                            <PageLoading label="Memuat riwayat..." />
                        ) : !kelasId ? (
                            <div className="py-10 text-center text-gray-400 text-sm">Pilih kelas terlebih dahulu</div>
                        ) : filtered.length === 0 ? (
                            <div className="py-10 text-center text-gray-400 text-sm">{cari ? 'Tidak ada riwayat yang cocok' : 'Belum ada riwayat penilaian'}</div>
                        ) : (
                            <div className="divide-y divide-gray-50">
                                {filtered.map((h) => (
                                    <div key={h.id} className="px-4 md:px-6 py-4">
                                        <div className="flex items-start justify-between gap-4 mb-2">
                                            <p className="text-xs font-semibold text-blue-600">{formatTanggal(h.tanggal)}</p>
                                            {h.foto_url ? (
                                                <button
                                                    type="button"
                                                    onClick={() => setPratinjau({ src: h.foto_url!, nama: `Foto Kebersihan — ${formatTanggal(h.tanggal)}` })}
                                                    aria-label={`Lihat foto ${h.tanggal}`}
                                                >
                                                    <img src={h.foto_url} alt="Foto Kebersihan" className="w-14 h-14 object-cover rounded-lg border border-gray-200 hover:opacity-80" />
                                                </button>
                                            ) : (
                                                <div className="w-14 h-14 bg-gray-100 rounded-lg flex items-center justify-center text-gray-300 text-lg" title="Tidak ada foto">
                                                    📷
                                                </div>
                                            )}
                                        </div>
                                        <div className="flex flex-wrap gap-1.5 mb-2">
                                            {Object.entries(h.penilaian).map(([aspek, nilai]) => (
                                                <span key={aspek} className={`text-xs font-semibold px-2 py-0.5 rounded-full ${WARNA[nilai] ?? 'bg-gray-100 text-gray-500'}`}>
                                                    {aspek}: {nilai}
                                                </span>
                                            ))}
                                        </div>
                                        {h.catatan ? (
                                            <p className="text-xs text-gray-500 leading-relaxed">{h.catatan}</p>
                                        ) : (
                                            <p className="text-xs text-gray-300 italic">Tidak ada catatan umum</p>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
