import { type ReactNode, useCallback, useEffect, useState } from 'react';
import { Head, usePage } from '@inertiajs/react';
import { Download, Eye } from 'lucide-react';
import toast from 'react-hot-toast';

import { BarisMemuat, unduhExcel } from '@/features/bersama/Absensi';
import PilihTahunAjaran from '@/features/bersama/PilihTahunAjaran';
import useTahunAjaran from '@/features/bersama/useTahunAjaran';
import { pesanError } from '@/features/input-nilai/api';
import { KotakCari, PageLoading, Paginasi } from '@/features/input-nilai/Komponen';
import MenuAksi from '@/features/input-nilai/MenuAksi';
import { kepsekApi, type PerangkatKepsek, type ReviewPerangkat, urlBerkasPerangkatKepsek, type VersiPerangkat } from '@/features/kepsek/api';
import type { StatusReview } from '@/features/waka/api';
import usePagination from '@/hooks/usePagination';
import AppLayout from '@/layouts/AppLayout';
import type { SharedProps } from '@/types';

/**
 * Pemeriksaan Perangkat Ajar Kepala Sekolah (port `PemeriksaanPerangkatPage` lama): statistik status,
 * filter, pratinjau dokumen, keputusan review (setujui / minta revisi / tolak), dan riwayat versi & review.
 */

const STATUS_META: Record<string, { label: string; bg: string; text: string; dot: string }> = {
    menunggu: { label: 'Menunggu', bg: 'bg-amber-100', text: 'text-amber-700', dot: 'bg-amber-400' },
    disetujui: { label: 'Disetujui', bg: 'bg-green-100', text: 'text-green-700', dot: 'bg-green-500' },
    revisi: { label: 'Revisi', bg: 'bg-blue-100', text: 'text-blue-700', dot: 'bg-blue-500' },
    ditolak: { label: 'Ditolak', bg: 'bg-red-100', text: 'text-red-700', dot: 'bg-red-500' },
};
const KETERANGAN: Record<string, string> = {
    menunggu: 'Dokumen baru diunggah, belum diperiksa',
    disetujui: 'Dokumen sudah lengkap dan disetujui',
    revisi: 'Guru perlu memperbaiki dan mengunggah ulang',
    ditolak: 'Dokumen ditolak, guru perlu membuat ulang',
};
const JENIS_COLOR: Record<string, string> = {
    RPP: 'bg-blue-100 text-blue-700',
    Silabus: 'bg-green-100 text-green-700',
    Modul: 'bg-purple-100 text-purple-700',
    Prota: 'bg-yellow-100 text-yellow-700',
    Promes: 'bg-orange-100 text-orange-700',
};
const PILIHAN_REVIEW: { val: StatusReview; label: string; icon: string; cls: string }[] = [
    { val: 'disetujui', label: 'Setujui', icon: '✅', cls: 'border-green-300 bg-green-50 text-green-700' },
    { val: 'revisi', label: 'Minta Revisi', icon: '🔄', cls: 'border-blue-300 bg-blue-50 text-blue-700' },
    { val: 'ditolak', label: 'Tolak', icon: '❌', cls: 'border-red-300 bg-red-50 text-red-700' },
];
const TEKS_REVIEW: Record<StatusReview, { placeholder: string; tombol: string; warna: string; sukses: string }> = {
    disetujui: { placeholder: 'Dokumen disetujui. Tambahkan catatan jika perlu...', tombol: 'Setujui Dokumen', warna: 'bg-green-600 hover:bg-green-700', sukses: 'disetujui' },
    revisi: { placeholder: 'Jelaskan bagian yang perlu diperbaiki guru...', tombol: 'Kirim Catatan Revisi', warna: 'bg-blue-600 hover:bg-blue-700', sukses: 'diminta revisi' },
    ditolak: { placeholder: 'Jelaskan alasan penolakan dokumen ini...', tombol: 'Tolak Dokumen', warna: 'bg-red-600 hover:bg-red-700', sukses: 'ditolak' },
};
const kelasSelect = 'w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500';
const kelasLabelBesar = 'block text-xs font-bold text-gray-500 uppercase tracking-widest mb-1.5';

const pdf = (d: { file_mime: string | null; file_name: string }) => (d.file_mime ?? '').includes('pdf') || /\.pdf$/i.test(d.file_name);
const gambar = (d: { file_mime: string | null; file_name: string }) => (d.file_mime ?? '').includes('image/') || /\.(jpe?g|png|gif|webp)$/i.test(d.file_name);

/** "01 Des 2026, 07.30" (WIB). Menerima ISO 8601 atau "YYYY-MM-DD HH:mm" WIB dari daftar perangkat. */
export const tanggalJam = (nilai: string | null): string => {
    if (!nilai) return '—';
    const iso = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(nilai) ? `${nilai.replace(' ', 'T')}:00+07:00` : nilai;
    return new Date(iso).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' });
};

function StatusBadge({ status }: { status: string }) {
    const meta = STATUS_META[status] ?? STATUS_META.menunggu!;
    return (
        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${meta.bg} ${meta.text}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
            {meta.label}
        </span>
    );
}

function TombolIkon({ judul, onClick, href, children }: { judul: string; onClick?: () => void; href?: string; children: ReactNode }) {
    const kelas = 'p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 hover:text-[var(--smk-primary)] inline-flex';
    return href ? (
        <a href={href} title={judul} aria-label={judul} className={kelas}>
            {children}
        </a>
    ) : (
        <button type="button" onClick={onClick} title={judul} aria-label={judul} className={kelas}>
            {children}
        </button>
    );
}

type Dokumen = Pick<PerangkatKepsek, 'id' | 'nama_dokumen' | 'jenis_dokumen' | 'file_name' | 'file_mime' | 'versi'>;

function PreviewModal({ doc, onClose }: { doc: Dokumen; onClose: () => void }) {
    const src = urlBerkasPerangkatKepsek(doc.id);
    const unduh = urlBerkasPerangkatKepsek(doc.id, true);
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
            <div
                role="dialog"
                aria-label={`Pratinjau ${doc.nama_dokumen}`}
                className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 shrink-0">
                    <div>
                        <h2 className="font-bold text-gray-800 text-lg leading-tight">{doc.nama_dokumen}</h2>
                        <p className="text-xs text-gray-400 mt-0.5">
                            {doc.file_name} &nbsp;·&nbsp; {doc.jenis_dokumen}
                            {doc.versi > 1 && <span className="ml-2 px-1.5 py-0.5 bg-blue-100 text-blue-600 rounded font-semibold">Versi {doc.versi}</span>}
                        </p>
                    </div>
                    <div className="flex gap-2">
                        <a href={unduh} className="px-4 py-2 bg-green-50 text-green-600 hover:bg-green-100 rounded-xl text-sm font-semibold transition-colors">
                            ⬇ Download
                        </a>
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-4 py-2 bg-gray-100 text-gray-600 hover:bg-gray-200 rounded-xl text-sm font-semibold transition-colors"
                        >
                            ✕ Tutup
                        </button>
                    </div>
                </div>
                <div className="flex-1 overflow-auto bg-gray-50 flex items-center justify-center min-h-[400px]">
                    {pdf(doc) ? (
                        <iframe src={src} className="w-full h-[70vh] border-0" title={doc.nama_dokumen} />
                    ) : gambar(doc) ? (
                        <img src={src} alt={doc.nama_dokumen} className="max-w-full max-h-[70vh] object-contain rounded-xl shadow" />
                    ) : (
                        <div className="text-center py-16">
                            <p className="text-6xl mb-4">📄</p>
                            <p className="text-gray-700 font-semibold text-lg">{doc.file_name}</p>
                            <p className="text-sm text-gray-400 mt-2 mb-6">Format ini tidak dapat ditampilkan langsung di browser.</p>
                            <a href={unduh} className="px-6 py-2.5 bg-blue-600 text-white rounded-xl font-semibold text-sm hover:bg-blue-700 transition-colors">
                                ⬇ Download untuk membuka
                            </a>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

function ReviewModal({ doc, onClose, onSubmit, submitting }: { doc: PerangkatKepsek; onClose: () => void; onSubmit: (s: StatusReview, c: string) => void; submitting: boolean }) {
    const [status, setStatus] = useState<StatusReview>('disetujui');
    const [catatan, setCatatan] = useState(doc.catatan_review ?? '');
    const teks = TEKS_REVIEW[status];

    const kirim = () => {
        if (status === 'revisi' && !catatan.trim()) {
            toast.error('Catatan revisi wajib diisi agar guru tahu apa yang harus diperbaiki.');
            return;
        }
        if (status === 'ditolak' && !catatan.trim()) {
            toast.error('Alasan penolakan wajib diisi.');
            return;
        }
        onSubmit(status, catatan);
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
            <div role="dialog" aria-label="Keputusan Review Dokumen" className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden" onClick={(e) => e.stopPropagation()}>
                <div className="px-6 py-5 border-b border-gray-100">
                    <h2 className="font-bold text-gray-800 text-lg">Keputusan Review Dokumen</h2>
                    <p className="text-sm text-gray-500 mt-1 truncate">📄 {doc.nama_dokumen}</p>
                    <p className="text-xs text-blue-600 mt-0.5">👤 {doc.guru_nama}</p>
                </div>
                <div className="px-6 py-5 space-y-5">
                    <div>
                        <p className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-3">
                            Keputusan <span className="text-red-500">*</span>
                        </p>
                        <div className="grid grid-cols-3 gap-3">
                            {PILIHAN_REVIEW.map(({ val, label, icon, cls }) => (
                                <button
                                    key={val}
                                    type="button"
                                    aria-pressed={status === val}
                                    onClick={() => setStatus(val)}
                                    className={`flex flex-col items-center gap-1.5 py-3 rounded-xl border-2 font-semibold text-sm transition-all ${
                                        status === val ? `${cls} ring-2 ring-offset-1 ring-current shadow-sm` : 'border-gray-200 text-gray-400 hover:border-gray-300'
                                    }`}
                                >
                                    <span className="text-xl">{icon}</span>
                                    {label}
                                </button>
                            ))}
                        </div>
                    </div>
                    <label className="block">
                        <span className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-1.5">
                            Catatan{status === 'disetujui' ? ' (Opsional)' : ' *'}
                        </span>
                        <textarea
                            value={catatan}
                            onChange={(e) => setCatatan(e.target.value)}
                            rows={4}
                            placeholder={teks.placeholder}
                            className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                        />
                    </label>
                </div>
                <div className="px-6 py-4 border-t border-gray-100 flex gap-3 justify-end">
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={submitting}
                        className="px-5 py-2 border border-gray-200 rounded-xl text-sm font-semibold text-gray-600 hover:bg-gray-50 transition-colors disabled:opacity-50"
                    >
                        Batal
                    </button>
                    <button
                        type="button"
                        onClick={kirim}
                        disabled={submitting}
                        className={`px-6 py-2 rounded-xl text-sm font-bold text-white transition-colors disabled:opacity-60 ${teks.warna}`}
                    >
                        {submitting ? 'Menyimpan...' : teks.tombol}
                    </button>
                </div>
            </div>
        </div>
    );
}

function RiwayatModal({ doc, onClose, onPreview }: { doc: PerangkatKepsek; onClose: () => void; onPreview: (v: VersiPerangkat) => void }) {
    const [isi, setIsi] = useState<{ versi: VersiPerangkat[]; review: ReviewPerangkat[] } | null>(null);

    useEffect(() => {
        kepsekApi
            .getRiwayat(doc.id)
            .then((res) => setIsi(res.data))
            .catch(() => {
                toast.error('Gagal memuat riwayat');
                setIsi({ versi: [], review: [] });
            });
    }, [doc.id]);

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
            <div
                role="dialog"
                aria-label="Riwayat Dokumen & Review"
                className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 shrink-0">
                    <div>
                        <h2 className="font-bold text-gray-800">Riwayat Dokumen &amp; Review</h2>
                        <p className="text-xs text-gray-400 mt-0.5 truncate">{doc.nama_dokumen}</p>
                    </div>
                    <button type="button" onClick={onClose} className="px-3 py-1.5 bg-gray-100 text-gray-600 hover:bg-gray-200 rounded-lg text-sm font-semibold">
                        ✕ Tutup
                    </button>
                </div>
                <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
                    {isi === null ? (
                        <PageLoading label="Memuat riwayat..." />
                    ) : (
                        <>
                            <div>
                                <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-3">Versi Upload ({isi.versi.length})</h3>
                                {isi.versi.length === 0 ? (
                                    <p className="text-sm text-gray-400">Tidak ada data versi.</p>
                                ) : (
                                    <div className="space-y-2">
                                        {isi.versi.map((v) => (
                                            <div key={v.id} className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl border border-gray-100">
                                                <div
                                                    className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${
                                                        v.versi === 1 ? 'bg-gray-200 text-gray-600' : 'bg-blue-100 text-blue-700'
                                                    }`}
                                                >
                                                    V{v.versi}
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <p className="text-sm font-semibold text-gray-800 truncate">{v.file_name}</p>
                                                    <p className="text-xs text-gray-400">{tanggalJam(v.tanggal_upload)}</p>
                                                </div>
                                                <StatusBadge status={v.status_review} />
                                                <TombolIkon judul={`Lihat versi ${v.versi}`} onClick={() => onPreview(v)}>
                                                    <Eye className="w-4 h-4" />
                                                </TombolIkon>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                            <div>
                                <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-3">Riwayat Review ({isi.review.length})</h3>
                                {isi.review.length === 0 ? (
                                    <p className="text-sm text-gray-400">Belum ada review dari kepala sekolah.</p>
                                ) : (
                                    <div className="space-y-3">
                                        {isi.review.map((r) => {
                                            const meta = STATUS_META[r.status] ?? STATUS_META.menunggu!;
                                            return (
                                                <div key={r.id} className={`p-4 rounded-xl border ${meta.bg} border-current/10`}>
                                                    <div className="flex items-center justify-between mb-2">
                                                        <StatusBadge status={r.status} />
                                                        <span className="text-xs text-gray-400">{tanggalJam(r.created_at)}</span>
                                                    </div>
                                                    {r.komentar && <p className={`text-sm ${meta.text} leading-relaxed`}>💬 {r.komentar}</p>}
                                                    <p className="text-xs text-gray-400 mt-2">
                                                        oleh {r.reviewer_nama ?? (r.peran_reviewer === 'waka-sekolah' ? 'Wakil Kepala Sekolah' : 'Kepala Sekolah')} · Versi {r.versi}
                                                    </p>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}

export default function KepsekPerangkatAjar() {
    const kepsekNama = usePage<SharedProps>().props.auth.user?.nama_lengkap ?? 'Kepala Sekolah';
    const ta = useTahunAjaran();
    const [dokumen, setDokumen] = useState<PerangkatKepsek[]>([]);
    const [loading, setLoading] = useState(true);
    // Filter yang sedang diisi vs. yang diterapkan (seperti tombol Cari halaman lama).
    const [draf, setDraf] = useState({ status: '', jenis: '', cari: '' });
    const [filter, setFilter] = useState({ status: '', jenis: '', cari: '' });
    const [previewDoc, setPreviewDoc] = useState<Dokumen | null>(null);
    const [reviewDoc, setReviewDoc] = useState<PerangkatKepsek | null>(null);
    const [riwayatDoc, setRiwayatDoc] = useState<PerangkatKepsek | null>(null);
    const [submitting, setSubmitting] = useState(false);

    const muat = useCallback(async () => {
        if (!ta.siap) return;
        setLoading(true);
        try {
            setDokumen((await kepsekApi.getPerangkat(ta.tahunAjaranId)).data);
        } catch (err) {
            toast.error(pesanError(err, 'Gagal memuat daftar dokumen perangkat ajar'));
            setDokumen([]);
        } finally {
            setLoading(false);
        }
    }, [ta.siap, ta.tahunAjaranId]);

    useEffect(() => {
        void muat();
    }, [muat]);

    const q = filter.cari.trim().toLowerCase();
    const tampil = dokumen.filter(
        (d) =>
            (!filter.status || d.status_review === filter.status) &&
            (!filter.jenis || d.jenis_dokumen === filter.jenis) &&
            (!q || d.nama_dokumen.toLowerCase().includes(q) || d.guru_nama.toLowerCase().includes(q)),
    );
    const jenisList = [...new Set(dokumen.map((d) => d.jenis_dokumen))];
    const jumlah = (s: string) => dokumen.filter((d) => d.status_review === s).length;
    const pg = usePagination(tampil);

    const terapkan = (f: typeof draf) => {
        setDraf(f);
        setFilter(f);
    };

    const simpanReview = async (status: StatusReview, catatan: string) => {
        const doc = reviewDoc!;
        setSubmitting(true);
        try {
            await kepsekApi.review(doc.id, { status, komentar: catatan });
            toast.success(`Dokumen berhasil ${TEKS_REVIEW[status].sukses}`);
            setReviewDoc(null);
            await muat();
        } catch (err) {
            toast.error(pesanError(err, 'Gagal menyimpan review'));
        } finally {
            setSubmitting(false);
        }
    };

    const ekspor = () =>
        unduhExcel(
            tampil.map((d, i) => ({
                No: i + 1,
                Dokumen: d.nama_dokumen,
                'Nama File': d.file_name,
                Guru: d.guru_nama,
                Jenis: d.jenis_dokumen,
                Versi: d.versi,
                'Tanggal Upload': tanggalJam(d.tanggal_upload),
                Status: d.status_review,
                'Catatan Kepsek': d.catatan_review ?? '-',
            })),
            'Perangkat Ajar',
            'pemeriksaan-perangkat-ajar',
        );

    const STAT = [
        { label: 'Total', status: '', val: dokumen.length, cls: 'bg-white border border-gray-200', text: 'text-gray-800' },
        { label: 'Menunggu', status: 'menunggu', val: jumlah('menunggu'), cls: 'bg-amber-50 border border-amber-200', text: 'text-amber-600' },
        { label: 'Disetujui', status: 'disetujui', val: jumlah('disetujui'), cls: 'bg-green-50 border border-green-200', text: 'text-green-600' },
        { label: 'Revisi', status: 'revisi', val: jumlah('revisi'), cls: 'bg-blue-50 border border-blue-200', text: 'text-blue-600' },
        { label: 'Ditolak', status: 'ditolak', val: jumlah('ditolak'), cls: 'bg-red-50 border border-red-200', text: 'text-red-600' },
    ];

    return (
        <AppLayout>
            <Head title="Pemeriksaan Perangkat Ajar" />
            <div className="w-full">
                {previewDoc && <PreviewModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />}
                {reviewDoc && <ReviewModal doc={reviewDoc} onClose={() => setReviewDoc(null)} onSubmit={(s, c) => void simpanReview(s, c)} submitting={submitting} />}
                {riwayatDoc && (
                    <RiwayatModal
                        doc={riwayatDoc}
                        onClose={() => setRiwayatDoc(null)}
                        onPreview={(v) => {
                            setRiwayatDoc(null);
                            setPreviewDoc(v);
                        }}
                    />
                )}

                <div className="bg-white rounded-xl shadow-sm border border-gray-200 px-6 py-5 mb-6 flex flex-wrap justify-between items-start gap-3">
                    <div>
                        <h1 className="text-2xl font-bold text-gray-800">PEMERIKSAAN PERANGKAT AJAR</h1>
                        <p className="text-sm text-gray-500 mt-0.5">Tinjau, beri catatan, dan setujui dokumen perangkat yang diunggah guru · {kepsekNama}</p>
                    </div>
                    <MenuAksi onExport={ekspor} exportDisabled={tampil.length === 0} />
                </div>

                <div className="space-y-6">
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                        {STAT.map(({ label, status, val, cls, text }) => (
                            <button
                                key={label}
                                type="button"
                                onClick={() => terapkan({ ...draf, status })}
                                className={`rounded-xl p-4 text-center shadow-sm cursor-pointer hover:shadow-md transition-all ${cls}`}
                            >
                                <p className="text-xs font-semibold text-gray-500 uppercase tracking-widest mb-1">{label}</p>
                                <p className={`text-3xl font-bold ${text}`} data-testid={`stat-${label}`}>
                                    {val}
                                </p>
                            </button>
                        ))}
                    </div>

                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            terapkan(draf);
                        }}
                        className="bg-white rounded-2xl shadow-sm border border-gray-200 p-5"
                    >
                        <KotakCari nilai={draf.cari} onUbah={(cari) => setDraf({ ...draf, cari })} placeholder="Cari nama dokumen atau nama guru..." />
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                            <label className="block">
                                <span className={kelasLabelBesar}>Status Review</span>
                                <select value={draf.status} onChange={(e) => setDraf({ ...draf, status: e.target.value })} className={kelasSelect}>
                                    <option value="">Semua Status</option>
                                    <option value="menunggu">⏳ Menunggu</option>
                                    <option value="disetujui">✅ Disetujui</option>
                                    <option value="revisi">🔄 Revisi</option>
                                    <option value="ditolak">❌ Ditolak</option>
                                </select>
                            </label>
                            <label className="block">
                                <span className={kelasLabelBesar}>Jenis Dokumen</span>
                                <select value={draf.jenis} onChange={(e) => setDraf({ ...draf, jenis: e.target.value })} className={kelasSelect}>
                                    <option value="">Semua Jenis</option>
                                    {jenisList.map((j) => (
                                        <option key={j}>{j}</option>
                                    ))}
                                </select>
                            </label>
                        </div>
                        <div className="flex items-center gap-3 mt-4">
                            <button
                                type="submit"
                                disabled={loading}
                                className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold text-sm rounded-xl transition-colors"
                            >
                                {loading ? '...' : 'Cari'}
                            </button>
                            <button
                                type="button"
                                onClick={() => terapkan({ status: '', jenis: '', cari: '' })}
                                className="px-5 py-2.5 border border-gray-200 rounded-xl text-sm text-gray-600 hover:bg-gray-50 font-semibold transition-colors"
                            >
                                Reset
                            </button>
                        </div>
                    </form>

                    <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
                        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-gray-100">
                            <div>
                                <h2 className="font-bold text-gray-800">Daftar Dokumen Perangkat Ajar</h2>
                                {!loading && <p className="text-xs text-gray-400 mt-0.5">{tampil.length} dokumen ditemukan</p>}
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <PilihTahunAjaran nilai={ta.tahunAjaranId} onUbah={ta.setTahunAjaranId} daftar={ta.daftar} className="min-w-40" />
                                <button
                                    type="button"
                                    onClick={() => void muat()}
                                    disabled={loading}
                                    className="px-3 py-1.5 border border-gray-200 rounded-lg text-xs font-semibold text-gray-600 hover:bg-gray-50 transition-colors"
                                >
                                    {loading ? '...' : '↻ Refresh'}
                                </button>
                            </div>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-gray-50 text-xs font-bold text-gray-500 uppercase tracking-wider">
                                    <tr>
                                        <th className="px-5 py-3 text-left w-10">No</th>
                                        <th className="px-5 py-3 text-left">Dokumen</th>
                                        <th className="px-5 py-3 text-left">Guru</th>
                                        <th className="px-5 py-3 text-center">Jenis</th>
                                        <th className="px-5 py-3 text-center">Versi</th>
                                        <th className="px-5 py-3 text-left">Tgl Upload</th>
                                        <th className="px-5 py-3 text-center">Status</th>
                                        <th className="px-5 py-3 text-left">Catatan Kepsek</th>
                                        <th className="px-5 py-3 text-center">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50">
                                    {loading ? (
                                        <BarisMemuat kolom={9} label="Memuat dokumen..." />
                                    ) : tampil.length === 0 ? (
                                        <tr>
                                            <td colSpan={9} className="py-16 text-center text-gray-400">
                                                <p className="text-5xl mb-3">📁</p>
                                                <p className="font-medium">Tidak ada dokumen ditemukan</p>
                                                <p className="text-xs mt-1">Coba ubah filter atau tunggu guru mengunggah dokumen</p>
                                            </td>
                                        </tr>
                                    ) : (
                                        pg.items.map((d, i) => (
                                            <tr key={d.id} className="hover:bg-gray-50/80 transition-colors">
                                                <td className="px-5 py-4 text-gray-400 font-medium">{pg.startIndex + i + 1}</td>
                                                <td className="px-5 py-4">
                                                    <div className="flex items-start gap-2">
                                                        <span className="text-xl shrink-0">{pdf(d) ? '📄' : gambar(d) ? '🖼' : '📝'}</span>
                                                        <div className="min-w-0">
                                                            <p className="font-semibold text-gray-800 leading-tight">{d.nama_dokumen}</p>
                                                            <p className="text-xs text-gray-400 mt-0.5 truncate max-w-[180px]">{d.file_name}</p>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-5 py-4 font-medium text-gray-700 text-sm">{d.guru_nama}</td>
                                                <td className="px-5 py-4 text-center">
                                                    <span className={`px-2 py-0.5 rounded text-xs font-bold ${JENIS_COLOR[d.jenis_dokumen] ?? 'bg-gray-100 text-gray-600'}`}>
                                                        {d.jenis_dokumen}
                                                    </span>
                                                </td>
                                                <td className="px-5 py-4 text-center">
                                                    {d.versi > 1 ? (
                                                        <span className="px-2 py-0.5 bg-blue-100 text-blue-700 rounded font-bold text-xs">v{d.versi}</span>
                                                    ) : (
                                                        <span className="text-gray-300 text-xs">v1</span>
                                                    )}
                                                </td>
                                                <td className="px-5 py-4 text-gray-500 text-xs whitespace-nowrap">{tanggalJam(d.tanggal_upload)}</td>
                                                <td className="px-5 py-4 text-center">
                                                    <StatusBadge status={d.status_review} />
                                                </td>
                                                <td className="px-5 py-4">
                                                    {d.catatan_review ? (
                                                        <p className="text-xs text-gray-600 max-w-[180px] line-clamp-2 leading-relaxed">{d.catatan_review}</p>
                                                    ) : (
                                                        <span className="text-gray-300 text-xs">—</span>
                                                    )}
                                                </td>
                                                <td className="px-5 py-4">
                                                    <div className="flex items-center justify-center gap-1.5 flex-wrap">
                                                        <TombolIkon judul={`Lihat ${d.nama_dokumen}`} onClick={() => setPreviewDoc(d)}>
                                                            <Eye className="w-4 h-4" />
                                                        </TombolIkon>
                                                        <button
                                                            type="button"
                                                            onClick={() => setReviewDoc(d)}
                                                            className={`px-2.5 py-1.5 text-xs font-semibold border rounded-lg transition-colors whitespace-nowrap ${
                                                                d.status_review === 'menunggu'
                                                                    ? 'text-blue-600 border-blue-200 hover:bg-blue-50'
                                                                    : 'text-gray-500 border-gray-200 hover:bg-gray-50'
                                                            }`}
                                                            title="Beri keputusan review"
                                                        >
                                                            {d.status_review === 'menunggu' ? '✏️ Review' : '✏️ Ubah'}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setRiwayatDoc(d)}
                                                            className="px-2.5 py-1.5 text-xs font-semibold text-purple-600 border border-purple-200 rounded-lg hover:bg-purple-50 transition-colors whitespace-nowrap"
                                                            title="Lihat riwayat versi dan review"
                                                        >
                                                            📋 Riwayat
                                                        </button>
                                                        <TombolIkon judul={`Download ${d.nama_dokumen}`} href={urlBerkasPerangkatKepsek(d.id, true)}>
                                                            <Download className="w-4 h-4" />
                                                        </TombolIkon>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                        <div className="px-4 md:px-6 py-3">
                            <Paginasi pagination={pg} label="dokumen" />
                        </div>
                    </div>

                    <div className="bg-white rounded-2xl shadow-sm border border-gray-200 px-6 py-4">
                        <p className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-3">Keterangan Status</p>
                        <div className="flex flex-wrap gap-4">
                            {Object.entries(STATUS_META).map(([key, meta]) => (
                                <div key={key} className="flex items-center gap-2">
                                    <span className={`w-2 h-2 rounded-full ${meta.dot}`} />
                                    <span className="text-xs font-semibold text-gray-600">{meta.label}</span>
                                    <span className="text-xs text-gray-400">—</span>
                                    <span className="text-xs text-gray-400">{KETERANGAN[key]}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
