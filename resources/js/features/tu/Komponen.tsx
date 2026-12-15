import { type FormEvent, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes, useEffect, useId, useRef, useState } from 'react';

import { PageLoading } from '@/features/input-nilai/Komponen';
import type { Pagination } from '@/hooks/usePagination';

/**
 * Komponen bersama halaman data master Tata Usaha, meniru tampilan sistem lama:
 * kartu judul + menu Aksi, SearchBar, tabel dengan menu ⋮ per baris, TablePagination,
 * panel samping (form) dan panel hapus dengan konfirmasi ketik ulang.
 */

export const kelasTombolBatal =
    'inline-flex items-center justify-center px-4 py-2 font-medium rounded-lg bg-gray-200 text-gray-800 hover:bg-gray-300 disabled:bg-gray-100 disabled:cursor-not-allowed transition-colors';
export const kelasTombolSimpan =
    'inline-flex items-center justify-center px-4 py-2 min-w-24 font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:bg-blue-300 disabled:cursor-not-allowed transition-colors';
export const kelasMasukan = 'w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100';
export const kelasSel = 'px-4 md:px-6 py-4';
export const kelasKepalaTabel = 'bg-gray-50 text-gray-600 uppercase text-xs font-semibold';

/** "01 Jul 2026" (id-ID), "-" bila kosong. */
export function formatTanggal(nilai: string | null): string {
    if (!nilai) return '-';
    const d = new Date(`${nilai.slice(0, 10)}T00:00:00`);
    return Number.isNaN(d.getTime()) ? nilai : d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
}

/** "Senin, 3 Agustus 2026" (id-ID). */
export function formatTanggalPanjang(nilai: string): string {
    return new Date(`${nilai.slice(0, 10)}T00:00:00`).toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
}

/** Cocokkan teks pencarian (huruf kecil) dengan salah satu nilai. */
export const cocok = (q: string, ...nilai: (string | null | undefined)[]): boolean =>
    !q || nilai.some((n) => (n ?? '').toLowerCase().includes(q));

export function KepalaTu({ judul, subjudul, children }: { judul: string; subjudul?: string; children: ReactNode }) {
    return (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 px-4 md:px-6 py-5 mb-6 flex flex-wrap justify-between items-center gap-3">
            <div>
                <h1 className="text-2xl font-bold text-gray-800">{judul}</h1>
                {subjudul && <p className="text-sm text-gray-500 mt-1">{subjudul}</p>}
            </div>
            <div className="flex flex-wrap items-end gap-3">{children}</div>
        </div>
    );
}

/** SearchBar lama. */
export function CariTu({ nilai, onUbah, placeholder }: { nilai: string; onUbah: (v: string) => void; placeholder: string }) {
    return (
        <div className="mb-4">
            <div className="relative">
                <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
                    <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                </div>
                <input
                    type="search"
                    placeholder={placeholder}
                    aria-label={placeholder.replace(/\.+$/, '')}
                    value={nilai}
                    onChange={(e) => onUbah(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-[var(--smk-primary)] focus:border-[var(--smk-primary)] outline-none bg-white"
                />
            </div>
        </div>
    );
}

/** TablePagination lama. */
export function PaginasiTu<T>({ pagination, label }: { pagination: Pagination<T>; label: string }) {
    const { page, setPage, totalPages, total, startIndex, endIndex } = pagination;
    if (!total) return null;
    const kelasTombol =
        'px-3 py-1.5 text-xs font-semibold rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors';

    return (
        <div className="px-4 md:px-6 py-3 border-t border-gray-100 bg-gray-50/50 flex flex-col sm:flex-row items-center justify-between gap-3">
            <span className="text-xs text-gray-400">
                Menampilkan{' '}
                <span className="font-semibold text-gray-600">
                    {startIndex + 1}–{endIndex}
                </span>{' '}
                dari <span className="font-semibold text-gray-600">{total}</span> {label}
            </span>
            <div className="flex items-center gap-2">
                <button type="button" onClick={() => setPage(page - 1)} disabled={page <= 1} className={kelasTombol}>
                    ← Sebelumnya
                </button>
                <span className="text-xs text-gray-500 font-medium whitespace-nowrap">
                    Hal {page} / {totalPages}
                </span>
                <button type="button" onClick={() => setPage(page + 1)} disabled={page >= totalPages} className={kelasTombol}>
                    Selanjutnya →
                </button>
            </div>
        </div>
    );
}

export function BarisMemuatTu({ kolom, label }: { kolom: number; label: string }) {
    return (
        <tr>
            <td colSpan={kolom} className="px-4 md:px-6 py-10 text-center text-gray-400">
                <PageLoading label={label} />
            </td>
        </tr>
    );
}

export function BarisKosongTu({ kolom, children }: { kolom: number; children: ReactNode }) {
    return (
        <tr>
            <td colSpan={kolom} className="px-4 md:px-6 py-10 text-center text-gray-400">
                {children}
            </td>
        </tr>
    );
}

export interface ItemMenu {
    label: string;
    warna: 'hijau' | 'biru' | 'merah';
    onKlik: () => void;
    disabled?: boolean;
}

const WARNA_ITEM: Record<ItemMenu['warna'], string> = {
    hijau: 'text-green-600 hover:bg-green-50',
    biru: 'text-blue-600 hover:bg-blue-50',
    merah: 'text-red-600 hover:bg-red-50 border-t border-gray-100',
};
const LEBAR_MENU = 160;

/** Tombol ⋮ di kolom Tindakan; menunya `position: fixed` supaya tidak terpotong tabel. */
export function MenuBaris({ label, items }: { label: string; items: ItemMenu[] }) {
    const [posisi, setPosisi] = useState<{ top: number; left: number } | null>(null);
    const akar = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!posisi) return undefined;
        const tutup = () => setPosisi(null);
        const luar = (e: MouseEvent) => {
            if (!akar.current?.contains(e.target as Node)) tutup();
        };
        document.addEventListener('mousedown', luar);
        window.addEventListener('scroll', tutup, true);
        window.addEventListener('resize', tutup);
        return () => {
            document.removeEventListener('mousedown', luar);
            window.removeEventListener('scroll', tutup, true);
            window.removeEventListener('resize', tutup);
        };
    }, [posisi]);

    return (
        <div ref={akar} className="inline-block">
            <button
                type="button"
                aria-label={`Aksi ${label}`}
                aria-haspopup="menu"
                aria-expanded={posisi !== null}
                onClick={(e) => {
                    if (posisi) {
                        setPosisi(null);
                        return;
                    }
                    const r = e.currentTarget.getBoundingClientRect();
                    setPosisi({ top: r.bottom + 4, left: Math.max(8, Math.min(r.right - LEBAR_MENU, window.innerWidth - LEBAR_MENU - 8)) });
                }}
                className="text-gray-500 hover:text-gray-800 p-2 rounded-full hover:bg-gray-100 transition-colors"
            >
                <span className="font-bold text-lg">⋮</span>
            </button>
            {posisi && (
                <div role="menu" className="fixed w-40 bg-white border border-gray-200 rounded-lg shadow-xl z-50 overflow-hidden py-1" style={posisi}>
                    {items.map((item) => (
                        <button
                            key={item.label}
                            type="button"
                            role="menuitem"
                            disabled={item.disabled}
                            onClick={() => {
                                setPosisi(null);
                                item.onKlik();
                            }}
                            className={`w-full text-left px-4 py-2 text-sm font-medium disabled:opacity-50 ${WARNA_ITEM[item.warna]}`}
                        >
                            {item.label}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}

interface PanelSampingProps {
    judul: string;
    subjudul?: ReactNode;
    onTutup: () => void;
    onSimpan: () => void;
    menyimpan: boolean;
    labelSimpan?: string;
    simpanNonaktif?: boolean;
    children: ReactNode;
}

/** Dialog form di sisi kanan layar (TahunAjaranDialog, GuruDialog, dst. versi lama). */
export function PanelSamping({ judul, subjudul, onTutup, onSimpan, menyimpan, labelSimpan = 'Simpan', simpanNonaktif = false, children }: PanelSampingProps) {
    const id = useId();
    const kirim = (e: FormEvent) => {
        e.preventDefault();
        onSimpan();
    };

    return (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-sm">
            <div role="dialog" aria-modal="true" aria-labelledby={`${id}-judul`} className="bg-white w-full max-w-md min-w-0 h-full shadow-2xl flex flex-col">
                <div className="px-6 py-4 border-b flex justify-between items-start gap-3">
                    <div>
                        <h2 id={`${id}-judul`} className="text-xl font-bold text-gray-800">
                            {judul}
                        </h2>
                        {subjudul && <div className="text-sm text-gray-500 mt-1">{subjudul}</div>}
                    </div>
                    <button type="button" onClick={onTutup} aria-label="Tutup" className="text-gray-400 hover:text-gray-600 transition-colors text-xl">
                        ✕
                    </button>
                </div>
                <form id={`${id}-form`} onSubmit={kirim} className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
                    {children}
                </form>
                <div className="px-6 py-4 border-t bg-gray-50 flex justify-end gap-3">
                    <button type="button" onClick={onTutup} disabled={menyimpan} className={kelasTombolBatal}>
                        Batal
                    </button>
                    <button type="submit" form={`${id}-form`} disabled={menyimpan || simpanNonaktif} className={kelasTombolSimpan}>
                        {menyimpan ? 'Menyimpan...' : labelSimpan}
                    </button>
                </div>
            </div>
        </div>
    );
}

interface PanelHapusProps {
    judul: string;
    keterangan?: string;
    /** Teks yang harus diketik ulang persis. */
    konfirmasi: string;
    labelKonfirmasi: string;
    children: ReactNode;
    onTutup: () => void;
    onHapus: () => void;
    menghapus: boolean;
}

/** Panel hapus di sisi kanan: tombol "Tetap Hapus" aktif setelah teks konfirmasi diketik ulang. */
export function PanelHapus({ judul, keterangan, konfirmasi, labelKonfirmasi, children, onTutup, onHapus, menghapus }: PanelHapusProps) {
    const [ketik, setKetik] = useState('');
    const id = useId();

    return (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-sm">
            <div role="dialog" aria-modal="true" aria-labelledby={`${id}-judul`} className="bg-white w-full max-w-md h-full shadow-2xl flex flex-col">
                <div className="px-4 md:px-6 py-4 border-b">
                    <h2 id={`${id}-judul`} className="text-xl font-bold text-red-600">
                        {judul}
                    </h2>
                    {keterangan && <p className="text-sm text-gray-500 mt-1">{keterangan}</p>}
                </div>
                <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
                    <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">{children}</div>
                    <div>
                        <label htmlFor={`${id}-ketik`} className="block text-sm font-semibold text-gray-700 mb-2">
                            {labelKonfirmasi}
                        </label>
                        <input
                            id={`${id}-ketik`}
                            type="text"
                            value={ketik}
                            onChange={(e) => setKetik(e.target.value)}
                            placeholder={konfirmasi}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-200 focus:border-red-500 text-center font-mono text-sm"
                        />
                    </div>
                </div>
                <div className="px-4 md:px-6 py-4 border-t bg-gray-50 flex justify-end gap-3">
                    <button type="button" onClick={onTutup} disabled={menghapus} className={kelasTombolBatal}>
                        Batal
                    </button>
                    <button
                        type="button"
                        onClick={onHapus}
                        disabled={menghapus || ketik !== konfirmasi}
                        className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 font-medium text-sm disabled:bg-red-300 disabled:cursor-not-allowed"
                    >
                        {menghapus ? 'Menghapus...' : 'Tetap Hapus'}
                    </button>
                </div>
            </div>
        </div>
    );
}

/** Label + kotak isian (Input lama); tanda * merah untuk isian wajib. */
export function Isian({ label, wajib = false, ...props }: { label: string; wajib?: boolean } & InputHTMLAttributes<HTMLInputElement>) {
    const id = useId();
    return (
        <div>
            <label htmlFor={id} className="block text-sm font-semibold text-gray-700 mb-1">
                {label} {wajib && <span className="text-red-500">*</span>}
            </label>
            <input id={id} required={wajib} className={kelasMasukan} {...props} />
        </div>
    );
}

/** Label + pilihan. */
export function Pilihan({
    label,
    wajib = false,
    nilai,
    onUbah,
    children,
    disabled,
}: {
    label: string;
    wajib?: boolean;
    nilai: string;
    onUbah: (v: string) => void;
    children: ReactNode;
    disabled?: boolean;
}) {
    const id = useId();
    return (
        <div>
            <label htmlFor={id} className="block text-sm font-semibold text-gray-700 mb-1">
                {label} {wajib && <span className="text-red-500">*</span>}
            </label>
            <select id={id} required={wajib} value={nilai} onChange={(e) => onUbah(e.target.value)} disabled={disabled} className={kelasMasukan}>
                {children}
            </select>
        </div>
    );
}

/** Label + area teks (textarea lama). */
export function AreaTeks({ label, wajib = false, ...props }: { label: string; wajib?: boolean } & TextareaHTMLAttributes<HTMLTextAreaElement>) {
    const id = useId();
    return (
        <div>
            <label htmlFor={id} className="block text-sm font-semibold text-gray-700 mb-1">
                {label} {wajib && <span className="text-red-500">*</span>}
            </label>
            <textarea id={id} required={wajib} rows={3} className={kelasMasukan} {...props} />
        </div>
    );
}

/** Baris pemisah kosong antar kelompok (hari/tanggal) seperti tabel lama. */
export function BarisPemisah({ kolom }: { kolom: number }) {
    return (
        <tr aria-hidden="true">
            <td colSpan={kolom} className="h-6 bg-gray-100/50 border-y border-gray-200" />
        </tr>
    );
}
