import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Head, usePage } from '@inertiajs/react';
import { Download, Eye, Trash2, Upload } from 'lucide-react';
import toast from 'react-hot-toast';
import * as XLSX from 'xlsx';

import { inputNilaiApi, pesanError } from '@/features/input-nilai/api';
import { KotakCari, PageLoading, Paginasi } from '@/features/input-nilai/Komponen';
import MenuAksi from '@/features/input-nilai/MenuAksi';
import type { TahunAjaran } from '@/features/input-nilai/tipe';
import { JENIS_DOKUMEN, type Perangkat, perangkatApi, urlBerkas } from '@/features/perangkat/api';
import usePagination from '@/hooks/usePagination';
import AppLayout from '@/layouts/AppLayout';
import type { SharedProps } from '@/types';

/**
 * Perangkat Pembelajaran guru mapel, dipindahkan dari halaman lama `guru-mapel/perangkat`.
 * Unggah RPP/Silabus/Modul, pantau status review kepala sekolah, dan unggah revisi.
 * API: `/guru/perangkat/*` (PerangkatApiController).
 */

const BADGE_JENIS: Record<string, string> = {
    RPP: 'bg-blue-100 text-blue-700',
    Silabus: 'bg-green-100 text-green-700',
    Modul: 'bg-purple-100 text-purple-700',
};

const STATUS_META: Record<string, { label: string; bg: string; border: string; text: string; dot: string; icon: string }> = {
    menunggu: { label: 'Menunggu Review', bg: 'bg-amber-50', border: 'border-amber-200', text: 'text-amber-700', dot: 'bg-amber-400', icon: '⏳' },
    disetujui: { label: 'Disetujui', bg: 'bg-green-50', border: 'border-green-200', text: 'text-green-700', dot: 'bg-green-500', icon: '✅' },
    revisi: { label: 'Perlu Revisi', bg: 'bg-blue-50', border: 'border-blue-200', text: 'text-blue-700', dot: 'bg-blue-500', icon: '🔄' },
    ditolak: { label: 'Ditolak', bg: 'bg-red-50', border: 'border-red-200', text: 'text-red-700', dot: 'bg-red-500', icon: '❌' },
};

const ACCEPT =
    '.pdf,.docx,.doc,.jpg,.jpeg,.png,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/*';
const kelasBerkas =
    'w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 file:mr-2 file:py-1 file:px-3 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100';
const kelasIkon = 'inline-flex items-center justify-center w-8 h-8 rounded-lg text-xs font-semibold transition-colors';

const perluRevisiStatus = (status: string) => status === 'revisi' || status === 'ditolak';

function StatusBadge({ status }: { status: string }) {
    const meta = STATUS_META[status] ?? STATUS_META.menunggu!;
    return (
        <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${meta.bg} ${meta.text} border ${meta.border}`}
        >
            <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
            {meta.icon} {meta.label}
        </span>
    );
}

function ModalUploadRevisi({ doc, onClose, onSuccess }: { doc: Perangkat; onClose: () => void; onSuccess: () => void }) {
    const [file, setFile] = useState<File | null>(null);
    const [nama, setNama] = useState(doc.nama_dokumen);
    const [uploading, setUploading] = useState(false);

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        if (!file) {
            toast.error('Pilih file revisi terlebih dahulu');
            return;
        }
        setUploading(true);
        try {
            const res = await perangkatApi.unggah({
                nama_dokumen: nama.trim() || doc.nama_dokumen,
                jenis_dokumen: doc.jenis_dokumen,
                file,
                parent_id: doc.parent_id ?? doc.id,
            });
            toast.success(res.message);
            onSuccess();
            onClose();
        } catch (err) {
            toast.error(pesanError(err, 'Gagal mengunggah revisi'));
        } finally {
            setUploading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
            <div
                role="dialog"
                aria-label="Upload Revisi Dokumen"
                className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="px-6 py-5 border-b border-gray-100">
                    <h2 className="font-bold text-gray-800 text-lg">Upload Revisi Dokumen</h2>
                    <p className="text-sm text-gray-500 mt-0.5 truncate">📄 {doc.nama_dokumen}</p>
                </div>

                {doc.catatan_review && (
                    <div className="mx-6 mt-4 p-4 bg-blue-50 border border-blue-200 rounded-xl">
                        <p className="text-xs font-bold text-blue-600 uppercase tracking-widest mb-1">
                            Catatan dari {doc.peran_reviewer === 'waka-sekolah' ? 'Wakil Kepala Sekolah' : 'Kepala Sekolah'}
                        </p>
                        <p className="text-sm text-blue-800 leading-relaxed">{doc.catatan_review}</p>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4">
                    <label className="block">
                        <span className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-1.5">Nama Dokumen</span>
                        <input
                            type="text"
                            value={nama}
                            onChange={(e) => setNama(e.target.value)}
                            className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Nama dokumen hasil revisi..."
                        />
                    </label>
                    <label className="block">
                        <span className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-1.5">
                            File Revisi (PDF / DOCX / Gambar) <span className="text-red-500">*</span>
                        </span>
                        <input
                            type="file"
                            accept={ACCEPT}
                            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                            aria-label="File Revisi"
                            className={kelasBerkas}
                        />
                        <span className="block text-xs text-gray-400 mt-1">Maks 20MB. Dokumen ini akan menggantikan versi sebelumnya.</span>
                    </label>
                    <div className="flex gap-3 pt-2 justify-end">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={uploading}
                            className="px-5 py-2 border border-gray-200 rounded-xl text-sm font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-50"
                        >
                            Batal
                        </button>
                        <button
                            type="submit"
                            disabled={uploading}
                            className="px-6 py-2 bg-[var(--smk-primary)] hover:bg-[var(--smk-primary-dark)] disabled:opacity-60 text-white font-bold text-sm rounded-xl transition-colors"
                        >
                            {uploading ? 'Mengunggah...' : 'Upload Revisi'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default function PerangkatPembelajaranIndex() {
    const { auth } = usePage<SharedProps>().props;
    const namaGuru = auth.user?.nama_lengkap ?? 'Guru';

    const [dokumen, setDokumen] = useState<Perangkat[]>([]);
    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false);
    const [revisiDoc, setRevisiDoc] = useState<Perangkat | null>(null);
    const [filterJenis, setFilterJenis] = useState('');
    const [filterStatus, setFilterStatus] = useState('');
    const [searchQuery, setSearchQuery] = useState('');

    const [namaDokumen, setNamaDokumen] = useState('');
    const [jenisDokumen, setJenisDokumen] = useState<string>('RPP');
    const [file, setFile] = useState<File | null>(null);
    const fileRef = useRef<HTMLInputElement>(null);

    const [daftarTahunAjaran, setDaftarTahunAjaran] = useState<TahunAjaran[]>([]);
    const [tahunAjaranId, setTahunAjaranId] = useState<string | null>(null);

    useEffect(() => {
        inputNilaiApi
            .getTahunAjaran()
            .then((res) => {
                setDaftarTahunAjaran(res.data);
                setTahunAjaranId(res.data.find((t) => t.is_active)?.id ?? '');
            })
            .catch(() => setTahunAjaranId(''));
    }, []);

    const fetchDokumen = useCallback(async () => {
        if (tahunAjaranId === null) return;
        setLoading(true);
        try {
            const res = await perangkatApi.getDaftar(tahunAjaranId ? { tahun_ajaran_id: tahunAjaranId } : {});
            setDokumen(res.data);
        } catch (err) {
            toast.error(pesanError(err, 'Gagal memuat data dokumen'));
        } finally {
            setLoading(false);
        }
    }, [tahunAjaranId]);

    useEffect(() => {
        void fetchDokumen();
    }, [fetchDokumen]);

    const handleUpload = async (e: FormEvent) => {
        e.preventDefault();
        if (!namaDokumen.trim()) {
            toast.error('Nama dokumen wajib diisi');
            return;
        }
        if (!file) {
            toast.error('Pilih file terlebih dahulu');
            return;
        }
        setUploading(true);
        try {
            await perangkatApi.unggah({ nama_dokumen: namaDokumen.trim(), jenis_dokumen: jenisDokumen, file });
            toast.success('Dokumen berhasil diupload!');
            setNamaDokumen('');
            setJenisDokumen('RPP');
            setFile(null);
            fileRef.current!.value = '';
            void fetchDokumen();
        } catch (err) {
            toast.error(pesanError(err, 'Gagal mengupload dokumen'));
        } finally {
            setUploading(false);
        }
    };

    const handleDelete = async (doc: Perangkat) => {
        if (!window.confirm(`Hapus dokumen "${doc.nama_dokumen}"?`)) return;
        try {
            await perangkatApi.hapus(doc.id);
            toast.success('Dokumen berhasil dihapus');
            void fetchDokumen();
        } catch (err) {
            toast.error(pesanError(err, 'Gagal menghapus'));
        }
    };

    const q = searchQuery.trim().toLowerCase();
    const filtered = dokumen.filter((d) => {
        if (filterJenis && d.jenis_dokumen !== filterJenis) return false;
        if (filterStatus && d.status_review !== filterStatus) return false;
        return (
            !q ||
            [d.nama_dokumen, d.file_name, d.jenis_dokumen, d.status_review, d.catatan_review ?? ''].some((t) => t.toLowerCase().includes(q))
        );
    });

    const perluRevisi = dokumen.filter((d) => perluRevisiStatus(d.status_review)).length;

    const handleExportExcel = () => {
        const rows = filtered.map((doc, index) => ({
            No: index + 1,
            'Nama Dokumen': doc.nama_dokumen,
            'Nama File': doc.file_name || '-',
            Versi: doc.versi,
            Jenis: doc.jenis_dokumen,
            'Tanggal Upload': doc.tanggal_upload,
            'Status Review': doc.status_review,
            'Catatan Kepsek': doc.catatan_review || '-',
        }));
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Perangkat Ajar');
        XLSX.writeFile(wb, 'perangkat-ajar-saya.xlsx');
    };

    const scrollToForm = () => {
        document.getElementById('form-aksi')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };

    const pg = usePagination(filtered);
    const kelasFilter =
        'border border-gray-200 rounded-lg px-3 py-1.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-400';

    return (
        <AppLayout>
            <Head title="Perangkat Pembelajaran" />
            <div className="w-full">
                {revisiDoc && <ModalUploadRevisi doc={revisiDoc} onClose={() => setRevisiDoc(null)} onSuccess={() => void fetchDokumen()} />}

                <div className="bg-white rounded-xl shadow-sm border border-gray-200 px-4 md:px-6 py-5 mb-6 flex flex-wrap justify-between items-start gap-3">
                    <div>
                        <h1 className="text-2xl font-bold text-gray-800">Perangkat Pembelajaran</h1>
                        <p className="text-sm text-gray-500 mt-0.5">Upload, lihat, dan kelola dokumen perangkat pembelajaran · {namaGuru}</p>
                    </div>
                    <MenuAksi
                        tambahLabel="Upload Dokumen"
                        onTambah={scrollToForm}
                        onExport={handleExportExcel}
                        exportDisabled={filtered.length === 0}
                        onImportUnavailable={() => toast.error('Import Excel tidak tersedia. Perangkat memerlukan unggah file dokumen.')}
                    />
                </div>

                {perluRevisi > 0 && (
                    <div className="mb-5 p-4 bg-blue-50 border border-blue-200 rounded-2xl flex items-center gap-3">
                        <span className="text-2xl">🔄</span>
                        <div>
                            <p className="font-bold text-blue-800">{perluRevisi} dokumen memerlukan revisi atau perlu diunggah ulang</p>
                            <p className="text-sm text-blue-600 mt-0.5">
                                Silakan cek catatan dari kepala sekolah dan unggah dokumen yang sudah diperbaiki.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setFilterStatus('revisi')}
                            className="ml-auto px-4 py-2 bg-[var(--smk-primary)] text-white text-sm font-semibold rounded-xl hover:bg-[var(--smk-primary-dark)] transition-colors shrink-0"
                        >
                            Lihat Sekarang
                        </button>
                    </div>
                )}

                <div id="form-aksi" className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 md:p-6 mb-6">
                    <h2 className="text-lg font-semibold text-gray-700 mb-4">Upload Dokumen Baru</h2>
                    <form onSubmit={handleUpload} aria-label="Upload Dokumen Baru">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                            <label className="block">
                                <span className="block text-xs font-semibold text-gray-500 uppercase mb-1">Nama Dokumen</span>
                                <input
                                    type="text"
                                    placeholder="Contoh: RPP Matematika Bab 1"
                                    value={namaDokumen}
                                    onChange={(e) => setNamaDokumen(e.target.value)}
                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                                />
                            </label>
                            <label className="block">
                                <span className="block text-xs font-semibold text-gray-500 uppercase mb-1">Jenis Dokumen</span>
                                <select
                                    value={jenisDokumen}
                                    onChange={(e) => setJenisDokumen(e.target.value)}
                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-400"
                                >
                                    {JENIS_DOKUMEN.map((j) => (
                                        <option key={j} value={j}>
                                            {j}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <label className="block">
                                <span className="block text-xs font-semibold text-gray-500 uppercase mb-1">File (PDF/DOCX/Gambar)</span>
                                <input
                                    type="file"
                                    accept={ACCEPT}
                                    ref={fileRef}
                                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                                    className={kelasBerkas}
                                />
                            </label>
                        </div>
                        <div className="flex justify-end">
                            <button
                                type="submit"
                                disabled={uploading}
                                className="bg-[var(--smk-primary)] hover:bg-[var(--smk-primary-dark)] text-white px-6 py-2 rounded-lg text-sm font-semibold transition-colors disabled:opacity-60"
                            >
                                {uploading ? 'Mengupload...' : 'Upload Dokumen'}
                            </button>
                        </div>
                    </form>
                </div>

                <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                    <div className="flex items-center justify-between px-4 md:px-6 py-4 border-b border-gray-100 flex-wrap gap-3">
                        <h2 className="text-lg font-semibold text-gray-700">Daftar Dokumen Terupload</h2>
                        <div className="flex items-center gap-2 flex-wrap">
                            <select value={filterJenis} onChange={(e) => setFilterJenis(e.target.value)} aria-label="Saring jenis" className={kelasFilter}>
                                <option value="">Semua Jenis</option>
                                {JENIS_DOKUMEN.map((j) => (
                                    <option key={j} value={j}>
                                        {j}
                                    </option>
                                ))}
                            </select>
                            <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} aria-label="Saring status" className={kelasFilter}>
                                <option value="">Semua Status</option>
                                <option value="menunggu">⏳ Menunggu</option>
                                <option value="disetujui">✅ Disetujui</option>
                                <option value="revisi">🔄 Perlu Revisi</option>
                                <option value="ditolak">❌ Ditolak</option>
                            </select>
                            <select
                                value={tahunAjaranId ?? ''}
                                onChange={(e) => setTahunAjaranId(e.target.value)}
                                aria-label="Tahun Ajaran"
                                className={`${kelasFilter} min-w-40`}
                            >
                                <option value="">Semua tahun ajaran</option>
                                {daftarTahunAjaran.map((t) => (
                                    <option key={t.id} value={t.id}>
                                        {t.label}
                                        {t.is_active ? ' (aktif)' : ''}
                                    </option>
                                ))}
                            </select>
                            <span className="text-xs font-semibold text-gray-400 bg-gray-100 px-3 py-1 rounded-full">{filtered.length} FILE</span>
                        </div>
                    </div>

                    <div className="px-4 md:px-6 pt-4">
                        <KotakCari nilai={searchQuery} onUbah={setSearchQuery} placeholder="Cari nama dokumen, file, jenis, atau status..." />
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className="bg-gray-50 text-gray-500 text-xs uppercase font-semibold">
                                <tr>
                                    <th className="px-5 py-3 text-left">Nama Dokumen</th>
                                    <th className="px-5 py-3 text-left">Jenis</th>
                                    <th className="px-5 py-3 text-left">Tgl Upload</th>
                                    <th className="px-5 py-3 text-center">Status Review</th>
                                    <th className="px-5 py-3 text-left">Catatan Kepsek</th>
                                    <th className="px-5 py-3 text-center">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {loading ? (
                                    <tr>
                                        <td colSpan={6} className="px-4 py-4">
                                            <PageLoading label="Memuat data..." />
                                        </td>
                                    </tr>
                                ) : filtered.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="text-center py-16 text-gray-400">
                                            <p className="text-4xl mb-3">📁</p>
                                            <p>{searchQuery ? 'Tidak ada dokumen yang cocok' : 'Belum ada dokumen yang sesuai filter'}</p>
                                        </td>
                                    </tr>
                                ) : (
                                    pg.items.map((doc) => {
                                        const status = doc.status_review;
                                        const perluRevisiItem = perluRevisiStatus(status);
                                        return (
                                            <tr key={doc.id} className={`hover:bg-gray-50 transition-colors ${perluRevisiItem ? 'bg-blue-50/30' : ''}`}>
                                                <td className="px-5 py-4">
                                                    <p className="font-semibold text-gray-800">{doc.nama_dokumen}</p>
                                                    <p className="text-xs text-gray-400 mt-0.5 truncate max-w-[180px]">{doc.file_name}</p>
                                                    {doc.versi > 1 && (
                                                        <span className="text-xs px-1.5 py-0.5 bg-blue-100 text-blue-600 rounded font-semibold mt-1 inline-block">
                                                            Versi {doc.versi}
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="px-5 py-4">
                                                    <span
                                                        className={`px-2 py-0.5 rounded text-xs font-bold ${BADGE_JENIS[doc.jenis_dokumen] ?? 'bg-gray-100 text-gray-600'}`}
                                                    >
                                                        {doc.jenis_dokumen}
                                                    </span>
                                                </td>
                                                <td className="px-5 py-4 text-gray-500 text-xs">{doc.tanggal_upload}</td>
                                                <td className="px-5 py-4 text-center">
                                                    <StatusBadge status={status} />
                                                </td>
                                                <td className="px-5 py-4">
                                                    {doc.catatan_review ? (
                                                        <p
                                                            className={`text-xs leading-relaxed max-w-[180px] line-clamp-2 ${
                                                                status === 'revisi'
                                                                    ? 'text-blue-700 font-medium'
                                                                    : status === 'ditolak'
                                                                      ? 'text-red-600'
                                                                      : 'text-gray-500'
                                                            }`}
                                                        >
                                                            {doc.catatan_review}
                                                        </p>
                                                    ) : (
                                                        <span className="text-gray-300 text-xs">—</span>
                                                    )}
                                                </td>
                                                <td className="px-5 py-4">
                                                    <div className="flex items-center justify-center gap-1.5 flex-wrap">
                                                        <a
                                                            href={urlBerkas(doc.id)}
                                                            target="_blank"
                                                            rel="noreferrer"
                                                            title="Lihat Dokumen"
                                                            aria-label={`Lihat ${doc.nama_dokumen}`}
                                                            className={`${kelasIkon} bg-blue-50 text-blue-600 hover:bg-blue-100`}
                                                        >
                                                            <Eye size={14} />
                                                        </a>
                                                        <a
                                                            href={urlBerkas(doc.id, true)}
                                                            title="Download"
                                                            aria-label={`Download ${doc.nama_dokumen}`}
                                                            className={`${kelasIkon} bg-green-50 text-green-600 hover:bg-green-100`}
                                                        >
                                                            <Download size={14} />
                                                        </a>
                                                        {perluRevisiItem && (
                                                            <button
                                                                type="button"
                                                                onClick={() => setRevisiDoc(doc)}
                                                                title="Upload Revisi"
                                                                aria-label={`Upload revisi ${doc.nama_dokumen}`}
                                                                className={`${kelasIkon} bg-[var(--smk-primary)] text-white hover:bg-[var(--smk-primary-dark)]`}
                                                            >
                                                                <Upload size={14} />
                                                            </button>
                                                        )}
                                                        <button
                                                            type="button"
                                                            onClick={() => void handleDelete(doc)}
                                                            title="Hapus"
                                                            aria-label={`Hapus ${doc.nama_dokumen}`}
                                                            className={`${kelasIkon} bg-red-50 text-red-500 hover:bg-red-100 border border-red-200`}
                                                        >
                                                            <Trash2 size={14} />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                    <div className="px-4 md:px-6 py-3">
                        <Paginasi pagination={pg} label="dokumen" />
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
