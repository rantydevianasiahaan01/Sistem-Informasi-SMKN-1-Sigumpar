import { type FormEvent, type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { Head } from '@inertiajs/react';
import { Download, Eye, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';

import { BarisKosong, BarisMemuat, unduhExcel } from '@/features/bersama/Absensi';
import { downloadExcelTemplate, hariIniLokal, normalizeDate, pickRawField, readExcelFile, summarizeImportResult } from '@/features/bersama/importExcel';
import type { BarisExcel } from '@/features/bersama/importExcel';
import PilihTahunAjaran from '@/features/bersama/PilihTahunAjaran';
import useTahunAjaran from '@/features/bersama/useTahunAjaran';
import { pesanError } from '@/features/input-nilai/api';
import { KotakCari, Paginasi } from '@/features/input-nilai/Komponen';
import MenuAksi from '@/features/input-nilai/MenuAksi';
import usePagination from '@/hooks/usePagination';
import AppLayout from '@/layouts/AppLayout';

import { type KelasPramuka, pramukaApi, urlBerkasPramuka } from './api';

/**
 * Kerangka bersama halaman Silabus dan Laporan Kegiatan pramuka (sistem lama: SilabusKegiatanPage, LaporanKegiatanPage):
 * form unggah + lampiran opsional, daftar dengan lihat/unduh/hapus, filter tahun ajaran, cari, ekspor, impor metadata dari Excel.
 */

export interface BarisBerkas {
    id: string;
    judul: string;
    tanggal: string;
    file_nama: string | null;
    ada_file: boolean;
    kelas_id?: string;
    nama_kelas?: string;
    deskripsi?: string | null;
}

export interface IsianForm {
    kelas_id: string;
    judul: string;
    deskripsi: string;
    tanggal: string;
    file: File | null;
}

interface Konfigurasi {
    jenis: 'silabus' | 'laporan';
    judulHalaman: string;
    subjudul: string;
    label: string;
    /** Silabus memilih kelas; laporan punya deskripsi. */
    pakaiKelas: boolean;
    placeholderJudul: string;
    muat: (tahunAjaranId: string) => Promise<BarisBerkas[]>;
    simpan: (isi: IsianForm) => Promise<void>;
    hapus: (id: string) => Promise<void>;
    /** Kolom template Excel dan cara membaca satu baris menjadi isian (tanpa berkas). */
    template: { headers: string[]; contoh: string[] };
    bacaBaris: (row: BarisExcel, kelasList: KelasPramuka[]) => Omit<IsianForm, 'file'>;
}

const ACCEPT = '.pdf,.docx,.doc,.jpg,.jpeg,.png,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/*';
const kelasLabel = 'block text-xs font-semibold text-gray-500 uppercase mb-1';
const kelasKontrol = 'w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-400';
const kelasIkon = 'inline-flex items-center justify-center w-8 h-8 rounded-lg text-xs font-semibold transition-colors';

export const tanggalDariBaris = (row: BarisExcel): string => normalizeDate(pickRawField(row, ['Tanggal'])) || hariIniLokal();

export default function HalamanBerkas(k: Konfigurasi) {
    const ta = useTahunAjaran();
    const [daftar, setDaftar] = useState<BarisBerkas[]>([]);
    const [kelasList, setKelasList] = useState<KelasPramuka[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [importing, setImporting] = useState(false);
    const [filterKelas, setFilterKelas] = useState('');
    const [cari, setCari] = useState('');
    const kosong: IsianForm = { kelas_id: '', judul: '', deskripsi: '', tanggal: hariIniLokal(), file: null };
    const [isi, setIsi] = useState<IsianForm>(kosong);
    const fileRef = useRef<HTMLInputElement>(null);

    const muat = useCallback(async () => {
        if (!ta.siap) return;
        setLoading(true);
        try {
            setDaftar(await k.muat(ta.tahunAjaranId));
        } catch (err) {
            toast.error(pesanError(err, `Gagal memuat data ${k.label}`));
        } finally {
            setLoading(false);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ta.siap, ta.tahunAjaranId]);

    useEffect(() => {
        void muat();
    }, [muat]);

    useEffect(() => {
        if (!ta.siap || !k.pakaiKelas) return;
        pramukaApi
            .getKelas(ta.tahunAjaranId ? { tahun_ajaran_id: ta.tahunAjaranId } : {})
            .then((res) => setKelasList(res.data))
            .catch((err: unknown) => toast.error(pesanError(err, 'Gagal memuat data kelas')));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ta.siap, ta.tahunAjaranId]);

    const handleSimpan = async (e: FormEvent) => {
        e.preventDefault();
        if (k.pakaiKelas && !isi.kelas_id) {
            toast.error('Pilih kelas terlebih dahulu');
            return;
        }
        if (!isi.judul.trim()) {
            toast.error(`Judul ${k.pakaiKelas ? 'kegiatan' : 'laporan'} wajib diisi`);
            return;
        }
        setSaving(true);
        try {
            await k.simpan({ ...isi, judul: isi.judul.trim() });
            toast.success(`${k.judulHalaman.split(' ')[0]} berhasil disimpan!`);
            setIsi(kosong);
            fileRef.current!.value = '';
            void muat();
        } catch (err) {
            toast.error(pesanError(err, `Gagal menyimpan ${k.label}`));
        } finally {
            setSaving(false);
        }
    };

    const handleHapus = async (id: string) => {
        if (!window.confirm(`Hapus ${k.label} ini?`)) return;
        try {
            await k.hapus(id);
            toast.success(`${k.judulHalaman.split(' ')[0]} berhasil dihapus`);
            void muat();
        } catch (err) {
            toast.error(pesanError(err, 'Gagal menghapus'));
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
                try {
                    await k.simpan({ ...k.bacaBaris(row, kelasList), file: null });
                    berhasil += 1;
                } catch (err) {
                    pesanGagal.push(`Baris ${i + 2}: ${pesanError(err, (err as Error).message)}`);
                }
            }
            summarizeImportResult(toast, { berhasil, gagal: pesanGagal.length, pesanGagal, label: k.label });
            if (berhasil > 0) await muat();
        } catch (err) {
            toast.error('Gagal membaca file Excel');
            throw err;
        } finally {
            setImporting(false);
        }
    };

    const q = cari.trim().toLowerCase();
    const filtered = daftar.filter(
        (d) =>
            (!filterKelas || d.kelas_id === filterKelas) &&
            (!q || [d.judul, d.nama_kelas ?? '', d.deskripsi ?? '', d.file_nama ?? '', d.tanggal].some((t) => t.toLowerCase().includes(q))),
    );
    const pg = usePagination(filtered);
    const kolom = 5;

    let isiTabel: ReactNode = null;
    if (loading) isiTabel = <BarisMemuat kolom={kolom} label="Memuat data..." />;
    else if (filtered.length === 0) isiTabel = <BarisKosong kolom={kolom} ikon="📁" pesan={cari ? `Tidak ada ${k.label} yang cocok` : `Belum ada ${k.label}`} />;

    return (
        <AppLayout>
            <Head title={k.judulHalaman} />
            <div className="w-full">
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 px-4 md:px-6 py-5 mb-6 flex flex-wrap justify-between items-start gap-3">
                    <div>
                        <h1 className="text-2xl font-bold text-gray-800">{k.judulHalaman}</h1>
                        <p className="text-sm text-gray-500 mt-0.5">{k.subjudul}</p>
                    </div>
                    <div className="flex flex-wrap items-end gap-3">
                        <PilihTahunAjaran nilai={ta.tahunAjaranId} onUbah={ta.setTahunAjaranId} daftar={ta.daftar} label={null} className="min-w-40" />
                        <MenuAksi
                            tambahLabel={`Tambah ${k.pakaiKelas ? 'Silabus' : 'Laporan'}`}
                            onTambah={() => document.getElementById('form-aksi')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                            onExport={() =>
                                unduhExcel(
                                    filtered.map((d, i) => ({
                                        No: i + 1,
                                        ...(k.pakaiKelas ? { Kelas: d.nama_kelas! } : {}),
                                        [k.pakaiKelas ? 'Judul Kegiatan' : 'Judul']: d.judul,
                                        ...(k.pakaiKelas ? {} : { Deskripsi: d.deskripsi ?? '-' }),
                                        Tanggal: d.tanggal,
                                        File: d.file_nama ?? '-',
                                    })),
                                    k.judulHalaman,
                                    `${k.jenis}-kegiatan-pramuka`,
                                )
                            }
                            exportDisabled={filtered.length === 0}
                            importProps={{
                                onFile: handleImport,
                                loading: importing,
                                onDownloadTemplate: () =>
                                    downloadExcelTemplate({
                                        headers: k.template.headers,
                                        sampleRows: [k.template.contoh],
                                        sheetName: `Template ${k.judulHalaman}`,
                                        fileName: `template-import-${k.jenis}`,
                                    }),
                                title: `Import Excel ${k.pakaiKelas ? 'Silabus' : 'Laporan'}`,
                                hint: `Import metadata saja (${k.template.headers.join(', ')}). File lampiran diunggah manual lewat form.`,
                            }}
                        />
                    </div>
                </div>

                <div id="form-aksi" className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 md:p-6 mb-6">
                    <h2 className="text-lg font-semibold text-gray-700 mb-4">Tambah {k.pakaiKelas ? 'Silabus Kegiatan' : 'Laporan Kegiatan'}</h2>
                    <form onSubmit={(e) => void handleSimpan(e)} aria-label={`Form ${k.label}`}>
                        <div className={`grid grid-cols-1 gap-4 mb-4 ${k.pakaiKelas ? 'md:grid-cols-4' : 'md:grid-cols-3'}`}>
                            {k.pakaiKelas && (
                                <label className="block">
                                    <span className={kelasLabel}>Kelas</span>
                                    <select value={isi.kelas_id} onChange={(e) => setIsi((p) => ({ ...p, kelas_id: e.target.value }))} className={kelasKontrol}>
                                        <option value="">-- Pilih Kelas --</option>
                                        {kelasList.map((kl) => (
                                            <option key={kl.id} value={kl.id}>
                                                {kl.nama_kelas}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                            )}
                            <label className="block">
                                <span className={kelasLabel}>{k.pakaiKelas ? 'Judul Kegiatan' : 'Judul Laporan'}</span>
                                <input
                                    type="text"
                                    value={isi.judul}
                                    onChange={(e) => setIsi((p) => ({ ...p, judul: e.target.value }))}
                                    placeholder={k.placeholderJudul}
                                    className={kelasKontrol}
                                />
                            </label>
                            <label className="block">
                                <span className={kelasLabel}>Tanggal</span>
                                <input type="date" value={isi.tanggal} onChange={(e) => setIsi((p) => ({ ...p, tanggal: e.target.value }))} className={kelasKontrol} />
                            </label>
                            <label className="block">
                                <span className={kelasLabel}>File (Opsional)</span>
                                <input
                                    ref={fileRef}
                                    type="file"
                                    accept={ACCEPT}
                                    onChange={(e) => setIsi((p) => ({ ...p, file: e.target.files?.[0] ?? null }))}
                                    className={kelasKontrol}
                                />
                            </label>
                        </div>
                        {!k.pakaiKelas && (
                            <label className="block mb-4">
                                <span className={kelasLabel}>Deskripsi</span>
                                <textarea
                                    value={isi.deskripsi}
                                    onChange={(e) => setIsi((p) => ({ ...p, deskripsi: e.target.value }))}
                                    rows={3}
                                    placeholder="Ringkasan kegiatan..."
                                    className={`${kelasKontrol} resize-none`}
                                />
                            </label>
                        )}
                        <div className="flex justify-end">
                            <button
                                type="submit"
                                disabled={saving}
                                className="bg-[var(--smk-primary)] hover:bg-[var(--smk-primary-dark)] text-white px-6 py-2 rounded-lg text-sm font-semibold disabled:opacity-60"
                            >
                                {saving ? 'Menyimpan...' : 'Simpan'}
                            </button>
                        </div>
                    </form>
                </div>

                <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                    <div className="flex items-center justify-between px-4 md:px-6 py-4 border-b border-gray-100 flex-wrap gap-3">
                        <h2 className="text-lg font-semibold text-gray-700">Daftar {k.pakaiKelas ? 'Silabus' : 'Laporan'}</h2>
                        <div className="flex items-center gap-2 flex-wrap">
                            {k.pakaiKelas && (
                                <select
                                    value={filterKelas}
                                    onChange={(e) => setFilterKelas(e.target.value)}
                                    aria-label="Saring kelas"
                                    className="border border-gray-200 rounded-lg px-3 py-1.5 text-sm bg-white"
                                >
                                    <option value="">Semua Kelas</option>
                                    {kelasList.map((kl) => (
                                        <option key={kl.id} value={kl.id}>
                                            {kl.nama_kelas}
                                        </option>
                                    ))}
                                </select>
                            )}
                            <span className="text-xs font-semibold text-gray-400 bg-gray-100 px-3 py-1 rounded-full">{filtered.length} FILE</span>
                        </div>
                    </div>
                    <div className="px-4 md:px-6 pt-4">
                        <KotakCari nilai={cari} onUbah={setCari} placeholder={`Cari judul, ${k.pakaiKelas ? 'kelas' : 'deskripsi'}, atau nama file...`} />
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className="bg-gray-50 text-gray-500 text-xs uppercase font-semibold">
                                <tr>
                                    <th className="px-4 md:px-6 py-3 text-left">{k.pakaiKelas ? 'Kelas' : 'Judul'}</th>
                                    <th className="px-4 md:px-6 py-3 text-left">{k.pakaiKelas ? 'Judul Kegiatan' : 'Deskripsi'}</th>
                                    <th className="px-4 md:px-6 py-3 text-left">Tanggal</th>
                                    <th className="px-4 md:px-6 py-3 text-left">File</th>
                                    <th className="px-4 md:px-6 py-3 text-center">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {isiTabel ??
                                    pg.items.map((d) => (
                                        <tr key={d.id} className="hover:bg-gray-50">
                                            <td className="px-4 md:px-6 py-4 font-semibold text-gray-800">{k.pakaiKelas ? d.nama_kelas : d.judul}</td>
                                            <td className="px-4 md:px-6 py-4 text-gray-600">{k.pakaiKelas ? d.judul : (d.deskripsi ?? '—')}</td>
                                            <td className="px-4 md:px-6 py-4 text-gray-500 text-xs">{d.tanggal}</td>
                                            <td className="px-4 md:px-6 py-4 text-xs text-gray-500">{d.file_nama ?? <span className="text-gray-300">—</span>}</td>
                                            <td className="px-4 md:px-6 py-4">
                                                <div className="flex items-center justify-center gap-1.5">
                                                    {d.ada_file && (
                                                        <>
                                                            <a
                                                                href={urlBerkasPramuka(k.jenis, d.id)}
                                                                target="_blank"
                                                                rel="noreferrer"
                                                                aria-label={`Lihat ${d.judul}`}
                                                                className={`${kelasIkon} bg-blue-50 text-blue-600 hover:bg-blue-100`}
                                                            >
                                                                <Eye size={14} />
                                                            </a>
                                                            <a
                                                                href={urlBerkasPramuka(k.jenis, d.id, true)}
                                                                aria-label={`Download ${d.judul}`}
                                                                className={`${kelasIkon} bg-green-50 text-green-600 hover:bg-green-100`}
                                                            >
                                                                <Download size={14} />
                                                            </a>
                                                        </>
                                                    )}
                                                    <button
                                                        type="button"
                                                        onClick={() => void handleHapus(d.id)}
                                                        aria-label={`Hapus ${d.judul}`}
                                                        className={`${kelasIkon} bg-red-50 text-red-500 hover:bg-red-100 border border-red-200`}
                                                    >
                                                        <Trash2 size={14} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                            </tbody>
                        </table>
                    </div>
                    <div className="px-4 md:px-6 py-3">
                        <Paginasi pagination={pg} label={k.label} />
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
