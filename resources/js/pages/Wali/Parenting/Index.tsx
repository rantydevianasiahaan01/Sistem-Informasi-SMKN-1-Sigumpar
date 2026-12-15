import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Head, usePage } from '@inertiajs/react';
import toast from 'react-hot-toast';

import { BarisKosong, BarisMemuat, unduhExcel } from '@/features/bersama/Absensi';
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
import { KotakCari, Paginasi } from '@/features/input-nilai/Komponen';
import MenuAksi from '@/features/input-nilai/MenuAksi';
import { type Parenting, waliApi } from '@/features/wali/api';
import useKelasWali from '@/features/wali/useKelasWali';
import usePagination from '@/hooks/usePagination';
import AppLayout from '@/layouts/AppLayout';
import type { SharedProps } from '@/types';

/** Parenting kelas massal, dipindahkan dari halaman lama `wali-kelas/ParentingPage`. */

const kelasLabel = 'block text-xs font-bold text-gray-500 uppercase tracking-widest mb-1.5';
const kelasKontrol = 'w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500';

interface Pratinjau {
    src: string;
    nama: string;
    pdf: boolean;
}

export default function WaliParentingIndex() {
    const { auth } = usePage<SharedProps>().props;
    const namaWali = auth.user?.nama_lengkap ?? 'Wali Kelas';
    const { ta, kelasList, kelasId, setKelasId, namaKelas } = useKelasWali();

    const [tanggal, setTanggal] = useState(hariIniLokal());
    const [kehadiran, setKehadiran] = useState('');
    const [agenda, setAgenda] = useState('');
    const [ringkasan, setRingkasan] = useState('');
    const [file, setFile] = useState<File | null>(null);
    const [fotoPreview, setFotoPreview] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const [histori, setHistori] = useState<Parenting[]>([]);
    const [loading, setLoading] = useState(false);
    const [pratinjau, setPratinjau] = useState<Pratinjau | null>(null);
    const [importing, setImporting] = useState(false);
    const [cari, setCari] = useState('');
    const fileRef = useRef<HTMLInputElement>(null);

    const muat = useCallback(async () => {
        if (!kelasId) {
            setHistori([]);
            return;
        }
        setLoading(true);
        try {
            setHistori((await waliApi.getParenting(kelasId)).data);
        } catch (err) {
            toast.error(pesanError(err, 'Gagal memuat riwayat pertemuan'));
            setHistori([]);
        } finally {
            setLoading(false);
        }
    }, [kelasId]);

    useEffect(() => {
        void muat();
    }, [muat]);

    const q = cari.trim().toLowerCase();
    const filtered = histori.filter((h) => !q || [h.agenda, h.ringkasan, h.tanggal].some((t) => (t ?? '').toLowerCase().includes(q)));
    const pg = usePagination(filtered);

    const pilihFoto = (f: File | undefined) => {
        if (!f) return;
        setFile(f);
        const reader = new FileReader();
        reader.onloadend = () => setFotoPreview(String(reader.result));
        reader.readAsDataURL(f);
    };

    const hapusFoto = () => {
        setFile(null);
        setFotoPreview(null);
        fileRef.current!.value = '';
    };

    const handleSimpan = async (e: FormEvent) => {
        e.preventDefault();
        if (!kelasId) {
            toast.error('Pilih kelas terlebih dahulu');
            return;
        }
        if (!agenda.trim()) {
            toast.error('Agenda utama wajib diisi');
            return;
        }
        setSaving(true);
        try {
            await waliApi.simpanParenting({ kelas_id: kelasId, tanggal, kehadiran_ortu: kehadiran || '0', agenda, ringkasan, foto: file });
            toast.success('Laporan parenting berhasil disimpan!');
            setAgenda('');
            setRingkasan('');
            setKehadiran('');
            hapusFoto();
            await muat();
        } catch (err) {
            toast.error(pesanError(err, 'Gagal menyimpan laporan'));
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
                    const agendaRow = pickField(row, ['Agenda']);
                    if (!agendaRow) throw new Error('Agenda wajib diisi');
                    const namaKelasRow = pickField(row, ['Kelas', 'nama kelas']);
                    const kelas = findByNormalizedName(kelasList, namaKelasRow, [(k) => k.nama_kelas]) ?? kelasList.find((k) => k.id === kelasId);
                    if (!kelas) throw new Error(`Kelas "${namaKelasRow}" tidak ditemukan`);
                    await waliApi.simpanParenting({
                        kelas_id: kelas.id,
                        tanggal: normalizeDate(pickRawField(row, ['Tanggal'])) || hariIniLokal(),
                        kehadiran_ortu: pickField(row, ['Kehadiran Ortu', 'kehadiran']) || '0',
                        agenda: agendaRow,
                        ringkasan: pickField(row, ['Ringkasan', 'ringkasan hasil']),
                    });
                    berhasil += 1;
                } catch (err) {
                    pesanGagal.push(`Baris ${i + 2}: ${pesanError(err, (err as Error).message)}`);
                }
            }
            summarizeImportResult(toast, { berhasil, gagal: pesanGagal.length, pesanGagal, label: 'parenting' });
            if (berhasil > 0) await muat();
        } catch (err) {
            toast.error('Gagal membaca file Excel');
            throw err;
        } finally {
            setImporting(false);
        }
    };

    const fotoPdf = file?.type === 'application/pdf';

    return (
        <AppLayout>
            <Head title="Parenting" />
            <div className="w-full">
                {pratinjau && <PratinjauGambar src={pratinjau.src} nama={pratinjau.nama} pdf={pratinjau.pdf} onClose={() => setPratinjau(null)} />}

                <div className="bg-white rounded-xl shadow-sm border border-gray-200 px-4 md:px-6 py-5 mb-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h1 className="text-2xl font-bold text-gray-800 tracking-tight">PARENTING KELAS MASSAL</h1>
                            {kelasId && (
                                <p className="text-sm text-blue-600 mt-0.5 font-medium">
                                    Wali Kelas: {namaWali} | {namaKelas}
                                </p>
                            )}
                        </div>
                        <MenuAksi
                            tambahLabel="Tambah Data"
                            onTambah={() => document.getElementById('form-aksi')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                            onExport={() =>
                                unduhExcel(
                                    filtered.map((h, i) => ({
                                        No: i + 1,
                                        Tanggal: h.tanggal,
                                        Agenda: h.agenda,
                                        'Kehadiran Orangtua': h.kehadiran_ortu,
                                        'Ringkasan Hasil': h.ringkasan ?? '-',
                                    })),
                                    'Parenting',
                                    'parenting-kelas',
                                )
                            }
                            exportDisabled={filtered.length === 0}
                            importProps={{
                                onFile: handleImport,
                                loading: importing,
                                onDownloadTemplate: () =>
                                    downloadExcelTemplate({
                                        headers: ['Kelas', 'Tanggal', 'Agenda', 'Ringkasan', 'Kehadiran Ortu'],
                                        sampleRows: [['XII RPL 1', '2026-08-01', 'Sosialisasi kurikulum', 'Orangtua hadir dan berdiskusi', '25']],
                                        sheetName: 'Template Parenting',
                                        fileName: 'template-import-parenting',
                                    }),
                                title: 'Import Excel Parenting',
                                hint: 'Tanpa foto. Kolom: Kelas, Tanggal, Agenda, Ringkasan, Kehadiran Ortu',
                            }}
                        />
                    </div>
                </div>

                <div className="space-y-6">
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-4 md:p-5">
                        <label className="block max-w-xs">
                            <span className={kelasLabel}>Pilih Kelas</span>
                            <select value={kelasId} onChange={(e) => setKelasId(e.target.value)} aria-label="Pilih Kelas" className={`${kelasKontrol} bg-white`}>
                                <option value="">-- Pilih Kelas --</option>
                                {kelasList.map((k) => (
                                    <option key={k.id} value={k.id}>
                                        {k.nama_kelas}
                                    </option>
                                ))}
                            </select>
                        </label>
                    </div>

                    <form
                        id="form-aksi"
                        onSubmit={(e) => void handleSimpan(e)}
                        aria-label="Catat Pertemuan"
                        className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden"
                    >
                        <div className="flex items-center gap-3 px-4 md:px-6 py-4 bg-blue-50 border-b border-blue-100">
                            <div className="w-10 h-10 rounded-full bg-[var(--smk-primary)] flex items-center justify-center text-white text-lg">👨‍👩‍👧</div>
                            <h2 className="font-bold text-gray-800 uppercase tracking-wide text-sm">Catat Pertemuan &amp; Upload Dokumentasi</h2>
                        </div>
                        <div className="p-4 md:p-6">
                            <div className="flex flex-col md:flex-row gap-6">
                                <div className="flex-1 space-y-4">
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                        <label className="block">
                                            <span className={kelasLabel}>Tanggal Pertemuan</span>
                                            <input type="date" value={tanggal} onChange={(e) => setTanggal(e.target.value)} className={kelasKontrol} />
                                        </label>
                                        <label className="block">
                                            <span className={kelasLabel}>Kehadiran Orang Tua</span>
                                            <input
                                                type="number"
                                                min="0"
                                                value={kehadiran}
                                                onChange={(e) => setKehadiran(e.target.value)}
                                                placeholder="Jml Hadir"
                                                className={kelasKontrol}
                                            />
                                        </label>
                                        <label className="block">
                                            <span className={kelasLabel}>Agenda Utama</span>
                                            <input type="text" value={agenda} onChange={(e) => setAgenda(e.target.value)} placeholder="Judul rapat..." className={kelasKontrol} />
                                        </label>
                                    </div>
                                    <label className="block">
                                        <span className={kelasLabel}>Hasil Keputusan / Catatan Penting</span>
                                        <textarea
                                            value={ringkasan}
                                            onChange={(e) => setRingkasan(e.target.value)}
                                            placeholder="Ringkasan hasil pertemuan..."
                                            rows={5}
                                            className={`${kelasKontrol} resize-none`}
                                        />
                                    </label>
                                    <button
                                        type="submit"
                                        disabled={saving}
                                        className="w-full py-3 bg-[var(--smk-primary)] hover:bg-[var(--smk-primary-dark)] disabled:opacity-60 text-white font-bold text-sm rounded-xl shadow-sm uppercase tracking-wider"
                                    >
                                        {saving ? 'Menyimpan...' : 'Simpan Laporan & Lampiran'}
                                    </button>
                                </div>

                                <div className="order-first md:order-none w-full md:w-56 flex flex-col gap-3">
                                    <span className="block text-xs font-bold text-gray-500 uppercase tracking-widest">Foto / Dokumen</span>
                                    {fotoPreview ? (
                                        <button
                                            type="button"
                                            onClick={() => setPratinjau({ src: fotoPreview, nama: 'Preview Lampiran Parenting', pdf: fotoPdf })}
                                            className="flex-1 min-h-48 border-2 border-blue-300 rounded-xl overflow-hidden"
                                            aria-label="Preview lampiran"
                                        >
                                            {fotoPdf ? (
                                                <span className="flex h-full items-center justify-center text-sm text-gray-600">📄 {file!.name}</span>
                                            ) : (
                                                <img src={fotoPreview} alt="Preview foto" className="w-full h-full object-cover" />
                                            )}
                                        </button>
                                    ) : (
                                        <button
                                            type="button"
                                            onClick={() => fileRef.current?.click()}
                                            className="flex-1 min-h-48 border-2 border-dashed border-gray-300 rounded-xl flex flex-col items-center justify-center hover:border-blue-400 hover:bg-blue-50"
                                        >
                                            <span className="text-4xl text-gray-300 mb-2">📷</span>
                                            <span className="text-xs text-gray-400 text-center px-3">Klik untuk upload foto / dokumen</span>
                                        </button>
                                    )}
                                    <input
                                        ref={fileRef}
                                        type="file"
                                        accept="image/*,.pdf"
                                        className="hidden"
                                        aria-label="Berkas dokumentasi"
                                        onChange={(e) => pilihFoto(e.target.files?.[0])}
                                    />
                                    {fotoPreview && (
                                        <button
                                            type="button"
                                            onClick={hapusFoto}
                                            className="text-xs text-red-400 hover:text-red-600 font-semibold text-center py-1 border border-red-200 rounded-lg"
                                        >
                                            ✕ Hapus
                                        </button>
                                    )}
                                    <p className="text-xs text-gray-400 text-center leading-relaxed">
                                        JPG, PNG, PDF
                                        <br />
                                        Maks 20MB
                                    </p>
                                </div>
                            </div>
                        </div>
                    </form>

                    <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
                        <div className="px-4 md:px-6 py-4 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
                            <h2 className="font-bold text-gray-800 text-sm uppercase tracking-wide">Histori Pertemuan Kelas</h2>
                            <PilihTahunAjaran
                                nilai={ta.tahunAjaranId}
                                onUbah={ta.setTahunAjaranId}
                                daftar={ta.daftar}
                                label={null}
                                className="min-w-40"
                                kelasPilihan="w-full border border-gray-200 rounded-lg px-3 py-1.5 text-xs bg-white"
                            />
                        </div>
                        <div className="px-4 md:px-6 pt-4">
                            <KotakCari nilai={cari} onUbah={setCari} placeholder="Cari agenda, ringkasan, atau tanggal..." />
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-gray-50 text-xs font-bold text-gray-500 uppercase tracking-wider">
                                    <tr>
                                        <th className="px-5 py-3 text-left w-8">No</th>
                                        <th className="px-5 py-3 text-left">Tanggal &amp; Agenda</th>
                                        <th className="px-5 py-3 text-left">Kehadiran</th>
                                        <th className="px-5 py-3 text-left">Ringkasan Hasil</th>
                                        <th className="px-5 py-3 text-left">Foto</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50">
                                    {loading ? (
                                        <BarisMemuat kolom={5} label="Memuat data..." />
                                    ) : filtered.length === 0 ? (
                                        <BarisKosong kolom={5} ikon="📋" pesan={cari ? 'Tidak ada pertemuan yang cocok' : 'Belum ada riwayat pertemuan'} />
                                    ) : (
                                        pg.items.map((h, i) => (
                                            <tr key={h.id} className="hover:bg-gray-50/70">
                                                <td className="px-5 py-3 text-gray-400">{pg.startIndex + i + 1}</td>
                                                <td className="px-5 py-3">
                                                    <p className="text-xs text-blue-600 font-semibold">{h.tanggal}</p>
                                                    <p className="font-bold text-gray-800 uppercase text-xs mt-0.5">{h.agenda}</p>
                                                </td>
                                                <td className="px-5 py-3">
                                                    <span className="px-2 py-1 bg-blue-100 text-blue-700 text-xs font-bold rounded-full">{h.kehadiran_ortu} ORANGTUA</span>
                                                </td>
                                                <td className="px-5 py-3 text-gray-600 text-xs max-w-xs">{h.ringkasan ?? '—'}</td>
                                                <td className="px-5 py-3">
                                                    {h.foto_url ? (
                                                        <button
                                                            type="button"
                                                            onClick={() => setPratinjau({ src: h.foto_url!, nama: `Lampiran — ${h.agenda}`, pdf: true })}
                                                            aria-label={`Lihat lampiran ${h.agenda}`}
                                                            className="w-12 h-12 rounded-lg border border-gray-200 overflow-hidden bg-gray-100 text-gray-400 text-lg"
                                                        >
                                                            📎
                                                        </button>
                                                    ) : (
                                                        <div className="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center text-gray-300 text-lg" title="Tidak ada foto">
                                                            📷
                                                        </div>
                                                    )}
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                        <div className="px-4 md:px-6 py-3">
                            <Paginasi pagination={pg} label="pertemuan" />
                        </div>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
