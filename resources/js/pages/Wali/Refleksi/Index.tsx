import { useCallback, useEffect, useState } from 'react';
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
import { pesanError } from '@/features/input-nilai/api';
import { KotakCari, PageLoading } from '@/features/input-nilai/Komponen';
import MenuAksi from '@/features/input-nilai/MenuAksi';
import { type Refleksi, waliApi } from '@/features/wali/api';
import useKelasWali from '@/features/wali/useKelasWali';
import AppLayout from '@/layouts/AppLayout';

/** Refleksi mingguan wali kelas, dipindahkan dari halaman lama `wali-kelas/RefleksiPage`. */

const TEMPLATE = [
    { id: 'capaian', label: 'Capaian Pembelajaran Minggu Ini', placeholder: 'Apa yang berhasil dicapai siswa minggu ini?' },
    { id: 'tantangan', label: 'Tantangan yang Dihadapi', placeholder: 'Apa kesulitan atau hambatan yang ditemui?' },
    { id: 'rencana', label: 'Rencana Tindak Lanjut', placeholder: 'Apa langkah selanjutnya untuk meningkatkan pembelajaran?' },
] as const;
type Kolom = (typeof TEMPLATE)[number]['id'];

const kelasLabel = 'block text-xs font-bold text-gray-500 uppercase tracking-widest mb-1.5';
const kelasKontrol = 'w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500';

export default function WaliRefleksiIndex() {
    const { ta, kelasList, kelasId, setKelasId } = useKelasWali();
    const [minggu, setMinggu] = useState(hariIniLokal());
    const [isi, setIsi] = useState<Record<Kolom, string>>({ capaian: '', tantangan: '', rencana: '' });
    const [saving, setSaving] = useState(false);
    const [riwayat, setRiwayat] = useState<Refleksi[]>([]);
    const [loading, setLoading] = useState(false);
    const [importing, setImporting] = useState(false);
    const [cari, setCari] = useState('');

    const muat = useCallback(async () => {
        if (!kelasId) {
            setRiwayat([]);
            return;
        }
        setLoading(true);
        try {
            setRiwayat((await waliApi.getRefleksi(kelasId)).data);
        } catch (err) {
            toast.error(pesanError(err, 'Gagal memuat riwayat refleksi'));
            setRiwayat([]);
        } finally {
            setLoading(false);
        }
    }, [kelasId]);

    useEffect(() => {
        void muat();
    }, [muat]);

    const q = cari.trim().toLowerCase();
    const filtered = riwayat.filter((r) => !q || [r.capaian, r.tantangan, r.rencana, r.tanggal].some((t) => (t ?? '').toLowerCase().includes(q)));

    const handleSimpan = async () => {
        if (!kelasId) {
            toast.error('Pilih kelas terlebih dahulu');
            return;
        }
        if (!TEMPLATE.some((t) => isi[t.id].trim())) {
            toast.error('Isi minimal satu kolom refleksi');
            return;
        }
        setSaving(true);
        try {
            await waliApi.simpanRefleksi({ kelas_id: kelasId, tanggal: minggu, ...isi });
            setIsi({ capaian: '', tantangan: '', rencana: '' });
            toast.success('Refleksi berhasil disimpan!');
            void muat();
        } catch (err) {
            toast.error(pesanError(err, 'Gagal menyimpan refleksi'));
        } finally {
            setSaving(false);
        }
    };

    const handleImport = async (file: File) => {
        setImporting(true);
        try {
            const rows = await readExcelFile(file);
            if (!rows.length) {
                toast.error('File Excel kosong atau tidak berisi data');
                return;
            }
            let berhasil = 0;
            const pesanGagal: string[] = [];
            for (const [i, row] of rows.entries()) {
                const isiBaris = {
                    capaian: pickField(row, ['Capaian', 'capaian']),
                    tantangan: pickField(row, ['Tantangan', 'tantangan']),
                    rencana: pickField(row, ['Rencana', 'rencana']),
                };
                try {
                    if (!isiBaris.capaian && !isiBaris.tantangan && !isiBaris.rencana) throw new Error('Minimal satu kolom refleksi wajib diisi');
                    const namaKelas = pickField(row, ['Kelas', 'nama kelas']);
                    const kelas = findByNormalizedName(kelasList, namaKelas, [(k) => k.nama_kelas]) ?? kelasList.find((k) => k.id === kelasId);
                    if (!kelas) throw new Error(`Kelas "${namaKelas}" tidak ditemukan`);
                    await waliApi.simpanRefleksi({
                        kelas_id: kelas.id,
                        tanggal: normalizeDate(pickRawField(row, ['Tanggal'])) || hariIniLokal(),
                        ...isiBaris,
                    });
                    berhasil += 1;
                } catch (err) {
                    pesanGagal.push(`Baris ${i + 2}: ${pesanError(err, (err as Error).message)}`);
                }
            }
            summarizeImportResult(toast, { berhasil, gagal: pesanGagal.length, pesanGagal, label: 'refleksi' });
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
            <Head title="Refleksi" />
            <div className="w-full">
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 px-4 md:px-6 py-5 mb-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h1 className="text-2xl font-bold text-gray-800 tracking-tight">REFLEKSI</h1>
                            <p className="text-sm text-gray-500 mt-0.5">Catatan refleksi pembelajaran mingguan wali kelas</p>
                        </div>
                        <MenuAksi
                            tambahLabel="Tambah Data"
                            onTambah={() => document.getElementById('form-aksi')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                            onExport={() =>
                                unduhExcel(
                                    filtered.map((r, i) => ({
                                        No: i + 1,
                                        Tanggal: r.tanggal,
                                        ...Object.fromEntries(TEMPLATE.map((t) => [t.label, r[t.id] ?? '-'])),
                                    })),
                                    'Refleksi',
                                    'refleksi-wali-kelas',
                                )
                            }
                            exportDisabled={filtered.length === 0}
                            importProps={{
                                onFile: handleImport,
                                loading: importing,
                                onDownloadTemplate: () =>
                                    downloadExcelTemplate({
                                        headers: ['Kelas', 'Tanggal', 'Capaian', 'Tantangan', 'Rencana'],
                                        sampleRows: [['XII RPL 1', '2026-08-01', 'Siswa menyelesaikan modul 3', 'Beberapa siswa kurang fokus', 'Pendampingan individu minggu depan']],
                                        sheetName: 'Template Refleksi',
                                        fileName: 'template-import-refleksi',
                                    }),
                                title: 'Import Excel Refleksi',
                                hint: 'Kolom: Kelas, Tanggal, Capaian, Tantangan, Rencana',
                            }}
                        />
                    </div>
                </div>

                <div className="space-y-6">
                    <div id="form-aksi" className="bg-white rounded-2xl shadow-sm border border-gray-200 p-4 md:p-5 space-y-4">
                        <div className="grid grid-cols-2 gap-4">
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
                                <span className={kelasLabel}>Tanggal Minggu Ini</span>
                                <input type="date" value={minggu} onChange={(e) => setMinggu(e.target.value)} aria-label="Tanggal" className={kelasKontrol} />
                            </label>
                        </div>
                        {TEMPLATE.map((t) => (
                            <label key={t.id} className="block">
                                <span className={kelasLabel}>{t.label}</span>
                                <textarea
                                    value={isi[t.id]}
                                    onChange={(e) => setIsi((p) => ({ ...p, [t.id]: e.target.value }))}
                                    placeholder={t.placeholder}
                                    rows={3}
                                    className={`${kelasKontrol} resize-none`}
                                />
                            </label>
                        ))}
                        <div className="flex justify-end">
                            <button
                                type="button"
                                onClick={() => void handleSimpan()}
                                disabled={saving}
                                className="px-8 py-2.5 bg-[var(--smk-primary)] hover:bg-[var(--smk-primary-dark)] disabled:opacity-60 text-white font-bold text-sm rounded-xl shadow-sm transition-all"
                            >
                                {saving ? 'Menyimpan...' : 'Simpan Refleksi'}
                            </button>
                        </div>
                    </div>

                    <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-4 md:p-5">
                        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                            <h3 className="font-bold text-gray-700 text-sm uppercase tracking-wide">Riwayat Refleksi</h3>
                            <PilihTahunAjaran
                                nilai={ta.tahunAjaranId}
                                onUbah={ta.setTahunAjaranId}
                                daftar={ta.daftar}
                                label={null}
                                className="min-w-40"
                                kelasPilihan="w-full border border-gray-200 rounded-lg px-3 py-1.5 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-blue-400 disabled:bg-gray-100"
                            />
                        </div>
                        <KotakCari nilai={cari} onUbah={setCari} placeholder="Cari capaian, tantangan, atau rencana..." />
                        {loading ? (
                            <PageLoading label="Memuat riwayat refleksi..." />
                        ) : !kelasId ? (
                            <div className="py-8 text-center text-gray-400 text-sm">Pilih kelas terlebih dahulu</div>
                        ) : filtered.length === 0 ? (
                            <div className="py-8 text-center text-gray-400 text-sm">{cari ? 'Tidak ada refleksi yang cocok' : 'Belum ada riwayat refleksi'}</div>
                        ) : (
                            <div className="space-y-3 mt-3">
                                {filtered.map((r) => (
                                    <div key={r.id} className="border border-gray-100 rounded-xl p-4 bg-gray-50">
                                        <p className="text-xs font-semibold text-blue-600 mb-2">{r.tanggal}</p>
                                        {TEMPLATE.map(
                                            (t) =>
                                                r[t.id] && (
                                                    <p key={t.id} className="text-sm text-gray-700 mb-1">
                                                        <span className="font-semibold">{t.label}:</span> {r[t.id]}
                                                    </p>
                                                ),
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
