import { useCallback, useEffect, useMemo, useState } from 'react';
import { Head } from '@inertiajs/react';
import toast from 'react-hot-toast';

import Modal from '@/components/Modal';
import { BarisKosong, BarisMemuat } from '@/features/bersama/Absensi';
import { unduhExcel } from '@/features/bersama/excel';
import PilihTahunAjaran from '@/features/bersama/PilihTahunAjaran';
import PratinjauGambar from '@/features/bersama/PratinjauGambar';
import useTahunAjaran from '@/features/bersama/useTahunAjaran';
import { pesanError } from '@/features/input-nilai/api';
import { KotakCari } from '@/features/input-nilai/Komponen';
import MenuAksi from '@/features/input-nilai/MenuAksi';
import { type PerangkatWaka, type StatusReview, urlBerkasPerangkat, wakaApi } from '@/features/waka/api';
import {
    cocok,
    KartuAngka,
    kelasKartu,
    kelasKontrol,
    kelasLabelFilter,
    kelasPilihTa,
    kelasThead,
    KepalaWaka,
    KotakFilter,
    PaginasiWaka,
} from '@/features/waka/Komponen';
import usePagination from '@/hooks/usePagination';
import AppLayout from '@/layouts/AppLayout';

const WARNA_JENIS: Record<string, string> = {
    RPP: 'bg-blue-100 text-blue-700',
    Silabus: 'bg-green-100 text-green-700',
    Modul: 'bg-purple-100 text-purple-700',
    Prota: 'bg-yellow-100 text-yellow-700',
    Promes: 'bg-orange-100 text-orange-700',
};
const warnaJenis = (j: string): string => WARNA_JENIS[j] ?? 'bg-gray-100 text-gray-600';

const BADGE_STATUS: Record<string, { kelas: string; label: string }> = {
    disetujui: { kelas: 'bg-green-100 text-green-700', label: '✓ Disetujui' },
    revisi: { kelas: 'bg-yellow-100 text-yellow-700', label: '✎ Revisi' },
    ditolak: { kelas: 'bg-red-100 text-red-600', label: '✗ Ditolak' },
    menunggu: { kelas: 'bg-gray-100 text-gray-500', label: '⏳ Menunggu' },
};

const gambar = (d: PerangkatWaka): boolean => (d.file_mime ?? '').startsWith('image/') || /\.(jpe?g|png|gif|webp)$/i.test(d.file_name);
const pdf = (d: PerangkatWaka): boolean => d.file_mime === 'application/pdf' || /\.pdf$/i.test(d.file_name);

const kelasLampiran = 'inline-block px-3 py-1.5 rounded-lg text-xs font-semibold border whitespace-nowrap';

/** Monitoring Perangkat Ajar Waka — tampilan sama dengan WakakurPerangkatPage lama, plus review oleh Waka. */
export default function WakaPerangkat() {
    const ta = useTahunAjaran();
    const [dokumen, setDokumen] = useState<PerangkatWaka[]>([]);
    const [loading, setLoading] = useState(true);
    const [cari, setCari] = useState('');
    const [guru, setGuru] = useState('');
    const [jenis, setJenis] = useState('');
    const [status, setStatus] = useState('');
    const [pratinjau, setPratinjau] = useState<PerangkatWaka | null>(null);
    const [review, setReview] = useState<PerangkatWaka | null>(null);
    const [statusReview, setStatusReview] = useState<StatusReview>('disetujui');
    const [komentar, setKomentar] = useState('');
    const [menyimpan, setMenyimpan] = useState(false);

    const muat = useCallback(async () => {
        setLoading(true);
        try {
            setDokumen(
                (
                    await wakaApi.getPerangkat({
                        tahun_ajaran_id: ta.tahunAjaranId,
                    })
                ).data,
            );
        } catch (err) {
            toast.error(pesanError(err, 'Gagal memuat data perangkat pembelajaran'));
            setDokumen([]);
        } finally {
            setLoading(false);
        }
    }, [ta.tahunAjaranId]);

    useEffect(() => {
        if (ta.siap) void muat();
    }, [ta.siap, muat]);

    const daftarJenis = useMemo(() => [...new Set(dokumen.map((d) => d.jenis_dokumen))], [dokumen]);
    const jumlah = (...s: string[]): number => dokumen.filter((d) => s.includes(d.status_review)).length;

    const kata = cari.trim().toLowerCase();
    const kataGuru = guru.trim().toLowerCase();
    const filtered = dokumen.filter(
        (d) =>
            (!jenis || d.jenis_dokumen === jenis) &&
            (!status || d.status_review === status) &&
            (!kataGuru || d.guru_nama.toLowerCase().includes(kataGuru)) &&
            cocok(kata, d.nama_dokumen, d.guru_nama, d.jenis_dokumen),
    );
    const pg = usePagination(filtered);

    const ekspor = () =>
        unduhExcel(
            filtered.map((d, i) => ({
                No: i + 1,
                'Nama Dokumen': d.nama_dokumen,
                'Nama File': d.file_name || '-',
                Guru: d.guru_nama,
                Jenis: d.jenis_dokumen,
                'Tanggal Upload': d.tanggal_upload,
                Status: d.status_review,
                'Catatan Review': d.catatan_review ?? '-',
            })),
            'Perangkat',
            'perangkat-pembelajaran',
        );

    const bukaReview = (d: PerangkatWaka) => {
        setReview(d);
        setStatusReview('disetujui');
        setKomentar('');
    };

    const simpanReview = async () => {
        const d = review as PerangkatWaka;
        setMenyimpan(true);
        try {
            const res = await wakaApi.review(d.id, {
                status: statusReview,
                komentar,
            });
            setDokumen((lama) => lama.map((x) => (x.id === d.id ? res.data : x)));
            toast.success(res.message);
            setReview(null);
        } catch (err) {
            toast.error(pesanError(err, 'Gagal menyimpan review'));
        } finally {
            setMenyimpan(false);
        }
    };

    return (
        <AppLayout>
            <Head title="Monitoring Perangkat" />
            {pratinjau && <PratinjauGambar src={urlBerkasPerangkat(pratinjau.id)} nama={pratinjau.file_name} onClose={() => setPratinjau(null)} />}
            <div className="w-full space-y-6">
                <KepalaWaka judul="MONITORING PERANGKAT AJAR" sub="Pantau kelengkapan perangkat guru — gambar ditampilkan inline, PDF dibuka normal">
                    <PilihTahunAjaran
                        nilai={ta.tahunAjaranId}
                        onUbah={ta.setTahunAjaranId}
                        daftar={ta.daftar}
                        label={null}
                        className="min-w-48"
                        kelasPilihan={kelasPilihTa}
                    />
                    <MenuAksi onExport={ekspor} exportDisabled={filtered.length === 0} />
                </KepalaWaka>

                <div className="flex">
                    <KotakCari nilai={cari} onUbah={setCari} placeholder="Cari nama dokumen, guru, atau jenis..." />
                </div>

                <KartuAngka
                    kolom="grid-cols-2 md:grid-cols-4"
                    items={[
                        {
                            label: 'Total Dokumen',
                            nilai: dokumen.length,
                            kartu: 'bg-white border border-gray-200',
                            warna: 'text-gray-800',
                        },
                        {
                            label: 'Disetujui',
                            nilai: jumlah('disetujui'),
                            kartu: 'bg-green-50 border border-green-200',
                            warna: 'text-green-700',
                        },
                        {
                            label: 'Menunggu',
                            nilai: jumlah('menunggu'),
                            kartu: 'bg-yellow-50 border border-yellow-200',
                            warna: 'text-yellow-700',
                        },
                        {
                            label: 'Revisi/Ditolak',
                            nilai: jumlah('revisi', 'ditolak'),
                            kartu: 'bg-red-50 border border-red-200',
                            warna: 'text-red-700',
                        },
                    ]}
                />

                <KotakFilter judul="Filter Perangkat">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                        <label className="block">
                            <span className={kelasLabelFilter}>Guru</span>
                            <input
                                type="text"
                                aria-label="Guru"
                                value={guru}
                                onChange={(e) => setGuru(e.target.value)}
                                placeholder="Cari nama guru..."
                                className={kelasKontrol}
                            />
                        </label>
                        <label className="block">
                            <span className={kelasLabelFilter}>Jenis Dokumen</span>
                            <select aria-label="Jenis Dokumen" value={jenis} onChange={(e) => setJenis(e.target.value)} className={kelasKontrol}>
                                <option value="">Semua Jenis</option>
                                {daftarJenis.map((j) => (
                                    <option key={j} value={j}>
                                        {j}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label className="block">
                            <span className={kelasLabelFilter}>Status Review</span>
                            <select aria-label="Status Review" value={status} onChange={(e) => setStatus(e.target.value)} className={kelasKontrol}>
                                <option value="">Semua Status</option>
                                <option value="menunggu">Menunggu</option>
                                <option value="disetujui">Disetujui</option>
                                <option value="revisi">Revisi</option>
                                <option value="ditolak">Ditolak</option>
                            </select>
                        </label>
                        <button
                            type="button"
                            onClick={() => {
                                setCari('');
                                setGuru('');
                                setJenis('');
                                setStatus('');
                            }}
                            className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm text-gray-600 hover:bg-gray-50"
                        >
                            Reset Filter
                        </button>
                    </div>
                </KotakFilter>

                <div className={`${kelasKartu} overflow-hidden`}>
                    <div className="px-6 py-4 border-b border-gray-100">
                        <div className="flex items-center justify-between gap-2">
                            <h2 className="font-bold text-gray-800">Daftar Perangkat Pembelajaran</h2>
                            <button
                                type="button"
                                onClick={() => void muat()}
                                disabled={loading}
                                className="px-3 py-1.5 border border-gray-200 rounded-lg text-xs font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-60"
                            >
                                {loading ? '...' : '↻ Refresh'}
                            </button>
                        </div>
                        <p className="text-xs text-gray-400 mt-1">
                            <span>Menampilkan {filtered.length} dokumen</span>
                            <span className="mx-2">•</span>
                            <span>📷 Gambar preview inline · 📄 PDF buka tab baru · 📁 Lainnya download</span>
                        </p>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className={kelasThead}>
                                <tr>
                                    <th className="px-4 py-3 text-left w-8">No</th>
                                    <th className="px-4 py-3 text-left">Nama Dokumen</th>
                                    <th className="px-4 py-3 text-left">Guru</th>
                                    <th className="px-4 py-3 text-center">Jenis</th>
                                    <th className="px-4 py-3 text-left">Tgl Upload</th>
                                    <th className="px-4 py-3 text-center">Status</th>
                                    <th className="px-4 py-3 text-center">Lampiran</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {loading ? (
                                    <BarisMemuat kolom={7} label="Memuat data..." />
                                ) : filtered.length === 0 ? (
                                    <BarisKosong kolom={7} ikon="📁" pesan="Belum ada perangkat pembelajaran" />
                                ) : (
                                    pg.items.map((d, i) => {
                                        const badge = BADGE_STATUS[d.status_review] ?? {
                                            kelas: 'bg-gray-100 text-gray-500',
                                            label: d.status_review,
                                        };
                                        return (
                                            <tr key={d.id} className="hover:bg-gray-50/70">
                                                <td className="px-4 py-3 text-gray-400">{pg.startIndex + i + 1}</td>
                                                <td className="px-4 py-3">
                                                    <p className="font-semibold text-gray-800">{d.nama_dokumen}</p>
                                                    {d.versi > 1 && <p className="text-[11px] text-gray-400 mt-0.5">Versi {d.versi}</p>}
                                                </td>
                                                <td className="px-4 py-3 text-gray-600">{d.guru_nama}</td>
                                                <td className="px-4 py-3 text-center">
                                                    <span
                                                        className={`inline-block px-2 py-0.5 rounded text-xs font-bold ${warnaJenis(d.jenis_dokumen)}`}
                                                    >
                                                        {d.jenis_dokumen}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3 text-gray-500 text-xs whitespace-nowrap">{d.tanggal_upload}</td>
                                                <td className="px-4 py-3 text-center">
                                                    <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-bold ${badge.kelas}`}>
                                                        {badge.label}
                                                    </span>
                                                    {d.catatan_review && (
                                                        <p
                                                            className="text-[11px] text-gray-400 mt-1 truncate max-w-40 mx-auto"
                                                            title={d.catatan_review}
                                                        >
                                                            💬 {d.catatan_review}
                                                        </p>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3 text-center">
                                                    <div className="inline-flex flex-col items-center gap-1.5">
                                                        {gambar(d) ? (
                                                            <button
                                                                type="button"
                                                                onClick={() => setPratinjau(d)}
                                                                className={`${kelasLampiran} bg-pink-50 hover:bg-pink-100 text-pink-600 border-pink-200`}
                                                            >
                                                                Lihat Gambar
                                                            </button>
                                                        ) : pdf(d) ? (
                                                            <a
                                                                href={urlBerkasPerangkat(d.id)}
                                                                target="_blank"
                                                                rel="noreferrer"
                                                                className={`${kelasLampiran} bg-red-50 hover:bg-red-100 text-red-600 border-red-200`}
                                                            >
                                                                Buka PDF
                                                            </a>
                                                        ) : (
                                                            <a
                                                                href={urlBerkasPerangkat(d.id, true)}
                                                                className={`${kelasLampiran} bg-blue-50 hover:bg-blue-100 text-blue-600 border-blue-200`}
                                                            >
                                                                Download
                                                            </a>
                                                        )}
                                                        <button
                                                            type="button"
                                                            onClick={() => bukaReview(d)}
                                                            aria-label={`Review ${d.nama_dokumen}`}
                                                            className="text-[11px] font-semibold text-[var(--smk-primary)] hover:underline"
                                                        >
                                                            Review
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
                    {!loading && <PaginasiWaka pagination={pg} label="dokumen" />}
                </div>

                {daftarJenis.length > 0 && (
                    <div className={`${kelasKartu} p-6`}>
                        <h2 className="font-bold text-gray-800 mb-4">Status Review per Jenis Dokumen</h2>
                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                            {daftarJenis.map((j) => {
                                const total = dokumen.filter((d) => d.jenis_dokumen === j).length;
                                const setuju = dokumen.filter((d) => d.jenis_dokumen === j && d.status_review === 'disetujui').length;
                                const persen = Math.round((setuju / total) * 100);
                                return (
                                    <div key={j} className="text-center p-3 rounded-xl bg-gray-50 border border-gray-200">
                                        <span className={`inline-block px-2 py-0.5 rounded text-xs font-bold mb-2 ${warnaJenis(j)}`}>{j}</span>
                                        <div className="w-full bg-gray-200 rounded-full h-2 mb-1">
                                            <div
                                                className={`h-2 rounded-full ${persen >= 80 ? 'bg-green-500' : persen >= 50 ? 'bg-yellow-400' : 'bg-red-400'}`}
                                                style={{ width: `${persen}%` }}
                                            />
                                        </div>
                                        <p className="text-xs text-gray-500">
                                            {setuju}/{total} disetujui — {persen}%
                                        </p>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>

            {review && (
                <Modal
                    title="Review Perangkat Ajar"
                    maxWidth="md"
                    onClose={() => setReview(null)}
                    footer={
                        <>
                            <button
                                type="button"
                                onClick={() => setReview(null)}
                                className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                            >
                                Batal
                            </button>
                            <button
                                type="button"
                                onClick={() => void simpanReview()}
                                disabled={menyimpan}
                                className="rounded-lg bg-[var(--smk-primary)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--smk-primary-dark)] disabled:opacity-60"
                            >
                                {menyimpan ? 'Menyimpan...' : 'Simpan Review'}
                            </button>
                        </>
                    }
                >
                    <div className="space-y-3">
                        <p className="text-sm text-gray-600">
                            <span className="font-semibold text-gray-800">{review.nama_dokumen}</span> — {review.guru_nama}
                        </p>
                        <label className="block">
                            <span className={kelasLabelFilter}>Status Review</span>
                            <select
                                aria-label="Keputusan Review"
                                value={statusReview}
                                onChange={(e) => setStatusReview(e.target.value as StatusReview)}
                                className={kelasKontrol}
                            >
                                <option value="disetujui">Disetujui</option>
                                <option value="revisi">Revisi</option>
                                <option value="ditolak">Ditolak</option>
                            </select>
                        </label>
                        <label className="block">
                            <span className={kelasLabelFilter}>Komentar {statusReview === 'disetujui' ? '(opsional)' : '(wajib)'}</span>
                            <textarea
                                aria-label="Komentar"
                                rows={3}
                                value={komentar}
                                onChange={(e) => setKomentar(e.target.value)}
                                className={kelasKontrol}
                            />
                        </label>
                    </div>
                </Modal>
            )}
        </AppLayout>
    );
}
