import { type ComponentType, type ReactNode, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Download, FileText, ShieldCheck, Upload, Users, X } from 'lucide-react';

import type { Lampiran } from './api';
import { inisial, JENIS_LAMPIRAN, kelasKartu, labelHubungan, MAKS_LAMPIRAN, waktuLokal } from './konstanta';

/** Kartu judul halaman BK (ikon, judul, subjudul, tombol kanan, catatan rahasia). */
export function KepalaHalaman({
    ikon: Ikon,
    judul,
    subjudul,
    kanan,
    catatanRahasia = true,
}: {
    ikon: ComponentType<{ className?: string }>;
    judul: string;
    subjudul: string;
    kanan?: ReactNode;
    catatanRahasia?: boolean;
}) {
    return (
        <div className={`${kelasKartu} px-5 md:px-6 py-5`}>
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-4">
                    <span className="w-12 h-12 shrink-0 rounded-xl bg-blue-50 text-[var(--smk-primary)] flex items-center justify-center">
                        <Ikon className="w-6 h-6" />
                    </span>
                    <div>
                        <h1 className="text-xl font-bold text-gray-900">{judul}</h1>
                        <p className="text-sm text-gray-500 mt-0.5 max-w-xl">{subjudul}</p>
                    </div>
                </div>
                {kanan}
            </div>
            {catatanRahasia && (
                <p className="mt-4 flex items-center gap-2 text-xs text-gray-600 bg-gray-50 border border-gray-100 rounded-lg px-3 py-2">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    Data BK bersifat rahasia dan tidak dapat dihapus. Setiap penambahan dan perubahan data tercatat otomatis beserta
                    pelakunya.
                </p>
            )}
        </div>
    );
}

/** Judul bagian bernomor di form (1 Data Siswa, 2 Surat & Jadwal, ...). */
export function JudulBagian({ nomor, judul, keterangan }: { nomor: number; judul: string; keterangan?: string }) {
    return (
        <div className="flex items-start gap-3 mb-4">
            <span className="w-6 h-6 shrink-0 rounded-full bg-blue-50 text-[var(--smk-primary)] text-xs font-bold flex items-center justify-center mt-0.5">
                {nomor}
            </span>
            <div>
                <h2 className="text-sm font-bold text-gray-900">{judul}</h2>
                {keterangan && <p className="text-xs text-gray-500">{keterangan}</p>}
            </div>
        </div>
    );
}

/** Modal BK: tengah atau panel samping, dengan footer dan elemen di kanan judul. */
export function ModalBk({
    onTutup,
    judul,
    subjudul,
    children,
    footer,
    lebar = 'max-w-lg',
    samping = false,
    kananJudul,
}: {
    onTutup: () => void;
    judul: string;
    subjudul?: string;
    children: ReactNode;
    footer?: ReactNode;
    lebar?: string;
    samping?: boolean;
    kananJudul?: ReactNode;
}) {
    useEffect(() => {
        const tekan = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onTutup();
        };
        document.addEventListener('keydown', tekan);
        document.body.style.overflow = 'hidden';
        return () => {
            document.removeEventListener('keydown', tekan);
            document.body.style.overflow = 'unset';
        };
    }, [onTutup]);

    return (
        <div className={`fixed inset-0 z-50 flex bg-black/50 ${samping ? 'justify-end' : 'items-center justify-center p-4'}`} onClick={onTutup}>
            <div
                role="dialog"
                aria-modal="true"
                aria-label={judul}
                className={
                    samping
                        ? `bg-white shadow-2xl w-full ${lebar} h-full flex flex-col`
                        : `bg-white rounded-2xl shadow-2xl w-full ${lebar} max-h-[92vh] flex flex-col`
                }
                onClick={(e) => e.stopPropagation()}
            >
                <div className="px-6 pt-5 pb-4 border-b border-gray-100 flex items-start justify-between gap-4">
                    <div>
                        <h2 className="text-lg font-bold text-gray-900">{judul}</h2>
                        {subjudul && <p className="text-xs text-gray-500 mt-1">{subjudul}</p>}
                    </div>
                    <div className="flex items-center gap-3">
                        {kananJudul}
                        <button type="button" onClick={onTutup} className="text-gray-400 hover:text-gray-600" aria-label="Tutup">
                            <X className="w-5 h-5" />
                        </button>
                    </div>
                </div>
                <div className="overflow-y-auto flex-1">{children}</div>
                {footer && (
                    <div
                        className={`px-6 py-4 border-t border-gray-100 bg-gray-50 flex flex-wrap items-center justify-end gap-3 ${samping ? '' : 'rounded-b-2xl'}`}
                    >
                        {footer}
                    </div>
                )}
            </div>
        </div>
    );
}

/** Label dan isi di modal detail. */
export function Baris({ label, children }: { label: string; children?: ReactNode }) {
    return (
        <div>
            <div className="text-xs text-gray-500">{label}</div>
            <div className="text-sm text-gray-900 whitespace-pre-line">{children || '–'}</div>
        </div>
    );
}

/** Sel siswa di tabel riwayat: inisial, nama, kelas, orang tua. */
export function SelSiswaOrtu({
    nama,
    kelas,
    namaOrtu,
    hubungan,
}: {
    nama: string;
    kelas: string | null;
    namaOrtu: string | null;
    hubungan: string | null;
}) {
    return (
        <div className="flex items-start gap-3">
            <span className="w-8 h-8 shrink-0 rounded-full bg-gray-100 text-gray-600 text-[11px] font-bold flex items-center justify-center">
                {inisial(nama)}
            </span>
            <div className="min-w-0">
                <div className="font-semibold text-gray-900 truncate">{nama}</div>
                <div className="text-[11px] text-gray-400">{kelas || '–'}</div>
                {namaOrtu && (
                    <div className="text-[11px] text-gray-600 flex items-center gap-1">
                        <Users className="w-3 h-3" /> {namaOrtu} ({labelHubungan(hubungan)})
                    </div>
                )}
            </div>
        </div>
    );
}

/** Kartu hitungan per status yang bisa diklik sebagai filter. */
export function KartuFilter({ label, jumlah, aktif, onKlik }: { label: string; jumlah: number; aktif: boolean; onKlik: () => void }) {
    return (
        <button
            type="button"
            onClick={onKlik}
            aria-pressed={aktif}
            className={`text-left rounded-2xl border px-4 py-3 transition-colors ${
                aktif ? 'bg-blue-50/60 border-[var(--smk-primary)]' : 'bg-white border-gray-200 hover:bg-gray-50'
            }`}
        >
            <div className="flex items-center gap-1.5 text-xs text-gray-600">
                <span className="w-1.5 h-1.5 rounded-full bg-gray-400" /> {label}
            </div>
            <div className="text-2xl font-bold text-gray-900 mt-1">{jumlah}</div>
        </button>
    );
}

export function LencanaStatus({ children, warna = 'bg-gray-100 border-gray-200 text-gray-700' }: { children: ReactNode; warna?: string }) {
    return <span className={`inline-flex px-2.5 py-1 rounded-full border text-xs font-semibold whitespace-nowrap ${warna}`}>{children}</span>;
}

/** Kotak unggah lampiran (klik atau seret). Jenis dan ukuran dicek di sini; server mengecek lagi dari isi file. */
export function KotakUnggah({ onPilih, nonaktif = false }: { onPilih: (files: File[]) => void; nonaktif?: boolean }) {
    const masukan = useRef<HTMLInputElement>(null);
    const [seret, setSeret] = useState(false);

    const terima = (daftar: FileList | null) => {
        const baik: File[] = [];
        for (const f of Array.from(daftar ?? [])) {
            if (!JENIS_LAMPIRAN.includes(f.type)) toast.error(`${f.name}: hanya PDF, JPG, atau PNG`);
            else if (f.size > MAKS_LAMPIRAN) toast.error(`${f.name}: ukuran maksimal 5 MB`);
            else baik.push(f);
        }
        if (baik.length) onPilih(baik);
    };

    return (
        <div
            data-testid="kotak-unggah"
            onDragOver={(e) => {
                e.preventDefault();
                if (!nonaktif) setSeret(true);
            }}
            onDragLeave={() => setSeret(false)}
            onDrop={(e) => {
                e.preventDefault();
                setSeret(false);
                if (!nonaktif) terima(e.dataTransfer.files);
            }}
            className={`rounded-2xl border-2 border-dashed px-4 py-6 text-center transition-colors ${
                seret ? 'border-[var(--smk-primary)] bg-blue-50/50' : 'border-gray-200 bg-gray-50/40'
            } ${nonaktif ? 'opacity-60' : ''}`}
        >
            <input
                ref={masukan}
                type="file"
                multiple
                aria-label="Pilih lampiran"
                accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                className="hidden"
                onChange={(e) => {
                    terima(e.target.files);
                    e.target.value = '';
                }}
            />
            <span className="w-9 h-9 mx-auto rounded-lg bg-blue-50 text-[var(--smk-primary)] flex items-center justify-center mb-2">
                <Upload className="w-4 h-4" />
            </span>
            <p className="text-sm">
                <button
                    type="button"
                    disabled={nonaktif}
                    onClick={() => masukan.current!.click()}
                    className="font-semibold text-[var(--smk-primary)] hover:underline disabled:no-underline"
                >
                    Klik untuk unggah
                </button>{' '}
                <span className="text-gray-600">atau seret file ke sini</span>
            </p>
            <p className="text-[11px] text-gray-400 mt-1">Scan surat bertanda tangan / foto kegiatan · PDF, JPG, PNG · maks. 5 MB</p>
        </div>
    );
}

export const ukuranFile = (b: number): string =>
    b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`;

/** Daftar file yang baru dipilih (belum terunggah), bisa dibatalkan satu-satu. */
export function DaftarFileBaru({ files, onHapus }: { files: File[]; onHapus: (i: number) => void }) {
    if (!files.length) return null;
    return (
        <ul className="mt-3 space-y-2">
            {files.map((f, i) => (
                <li key={`${f.name}-${i}`} className="flex items-center justify-between gap-3 text-sm border border-gray-200 rounded-xl px-3 py-2">
                    <span className="flex items-center gap-2 min-w-0">
                        <FileText className="w-4 h-4 text-gray-500 shrink-0" />
                        <span className="truncate">{f.name}</span>
                        <span className="text-xs text-gray-400 shrink-0">{ukuranFile(f.size)} · belum diunggah</span>
                    </span>
                    <button type="button" onClick={() => onHapus(i)} className="text-gray-400 hover:text-red-600" aria-label={`Batalkan ${f.name}`}>
                        <X className="w-4 h-4" />
                    </button>
                </li>
            ))}
        </ul>
    );
}

/** Daftar lampiran tersimpan di server (tanpa hapus, K-12). */
export function DaftarLampiranTersimpan({ lampiran }: { lampiran: Lampiran[] }) {
    if (!lampiran.length) return null;
    return (
        <ul className="space-y-2">
            {lampiran.map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-3 text-sm border border-gray-200 rounded-xl px-3 py-2">
                    <span className="flex items-center gap-2 min-w-0">
                        <FileText className="w-4 h-4 text-gray-500 shrink-0" />
                        <span className="truncate">{l.nama_file}</span>
                        <span className="text-xs text-gray-400 shrink-0">
                            {l.nama_pengunggah ? `${l.nama_pengunggah} · ` : ''}
                            {waktuLokal(l.diunggah_pada)}
                        </span>
                    </span>
                    <a href={`${l.url_unduh}?unduh=1`} className="text-gray-500 hover:text-[var(--smk-primary)]" aria-label={`Unduh ${l.nama_file}`}>
                        <Download className="w-4 h-4" />
                    </a>
                </li>
            ))}
        </ul>
    );
}

/** Bagian lampiran di form: tersimpan, kotak unggah (bila tidak terkunci), dan file baru. */
export function BagianLampiran({
    lampiran,
    fileBaru,
    setFileBaru,
    terkunci,
    menyimpan,
}: {
    lampiran: Lampiran[];
    fileBaru: File[];
    setFileBaru: (fn: (l: File[]) => File[]) => void;
    terkunci: boolean;
    menyimpan: boolean;
}) {
    return (
        <div className="space-y-3">
            <DaftarLampiranTersimpan lampiran={lampiran} />
            {!terkunci && <KotakUnggah nonaktif={menyimpan} onPilih={(f) => setFileBaru((l) => [...l, ...f])} />}
            <DaftarFileBaru files={fileBaru} onHapus={(i) => setFileBaru((l) => l.filter((_, j) => j !== i))} />
        </div>
    );
}
