import { useEffect, type ComponentType, type ReactNode } from 'react';
import { X } from 'lucide-react';

import type { Pagination } from '@/hooks/usePagination';

import { inisial } from './konstanta';

interface ModalDasarProps {
    onTutup: () => void;
    judul: string;
    subjudul?: string;
    children: ReactNode;
    footer?: ReactNode;
    lebar?: string;
}

/** Kerangka modal sesuai Figma (dirender hanya saat terbuka): header (judul + subjudul), isi, footer. */
export function ModalDasar({ onTutup, judul, subjudul, children, footer, lebar = 'max-w-lg' }: ModalDasarProps) {
    useEffect(() => {
        const tekanTombol = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onTutup();
        };
        document.addEventListener('keydown', tekanTombol);
        document.body.style.overflow = 'hidden';
        return () => {
            document.removeEventListener('keydown', tekanTombol);
            document.body.style.overflow = 'unset';
        };
    }, [onTutup]);

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onTutup}>
            <div
                role="dialog"
                aria-modal="true"
                aria-label={judul}
                className={`bg-white rounded-2xl shadow-2xl w-full ${lebar} max-h-[90vh] flex flex-col`}
                onClick={(e) => e.stopPropagation()}
            >
                <div className="px-6 pt-5 pb-4 border-b border-gray-100 flex items-start justify-between gap-4">
                    <div>
                        <h2 className="text-lg font-bold text-gray-900">{judul}</h2>
                        {subjudul && <p className="text-xs text-gray-500 mt-1">{subjudul}</p>}
                    </div>
                    <button type="button" onClick={onTutup} className="text-gray-400 hover:text-gray-600" aria-label="Tutup">
                        <X className="w-5 h-5" />
                    </button>
                </div>
                <div className="px-6 py-5 overflow-y-auto">{children}</div>
                {footer && (
                    <div className="px-6 py-4 border-t border-gray-100 bg-gray-50 rounded-b-2xl flex justify-end gap-3">
                        {footer}
                    </div>
                )}
            </div>
        </div>
    );
}

/** Lingkaran inisial siswa + nama + NISN. */
export function SelSiswa({ nama, nisn }: { nama: string; nisn: string | null }) {
    return (
        <div className="flex items-center gap-3">
            <span className="w-8 h-8 shrink-0 rounded-full bg-gray-100 text-gray-600 text-[11px] font-bold flex items-center justify-center">
                {inisial(nama)}
            </span>
            <div className="min-w-0">
                <div className="font-semibold text-gray-800 truncate">{nama}</div>
                <div className="text-[11px] text-gray-400">NISN {nisn || '–'}</div>
            </div>
        </div>
    );
}

interface KartuStatProps {
    ikon: ComponentType<{ className?: string }>;
    label: string;
    nilai: ReactNode;
    warna?: string;
}

/** Kartu angka ringkasan (Jumlah Siswa, Rata-rata Kelas, dst.). */
export function KartuStat({ ikon: Ikon, label, nilai, warna = 'text-gray-900' }: KartuStatProps) {
    return (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm px-4 py-3">
            <div className="flex items-center gap-1.5 text-xs text-gray-500">
                <Ikon className="w-3.5 h-3.5" />
                {label}
            </div>
            <div className={`text-2xl font-bold mt-1 ${warna}`}>{nilai}</div>
        </div>
    );
}

/** Paginasi bernomor seperti di Figma. Dipakai bersama hook usePagination. */
export function Paginasi<T>({ pagination, label = 'siswa' }: { pagination: Pagination<T>; label?: string }) {
    const { page, setPage, totalPages, total, startIndex, endIndex } = pagination;
    if (!total) return null;

    const nomor: number[] = [];
    const awal = Math.max(1, Math.min(page - 2, totalPages - 4));
    for (let i = awal; i <= Math.min(totalPages, awal + 4); i += 1) nomor.push(i);

    const kelasTombol = 'min-w-8 h-8 px-2 text-xs font-semibold rounded-lg border transition-colors disabled:opacity-40';

    return (
        <div className="flex items-center gap-3 flex-wrap">
            <span className="text-xs text-gray-500">
                Menampilkan {startIndex + 1}–{endIndex} dari {total} {label}
            </span>
            <div className="flex items-center gap-1">
                <button
                    type="button"
                    className={`${kelasTombol} border-gray-200 text-gray-600 hover:bg-gray-50`}
                    onClick={() => setPage(page - 1)}
                    disabled={page <= 1}
                    aria-label="Halaman sebelumnya"
                >
                    ‹
                </button>
                {nomor.map((n) => (
                    <button
                        key={n}
                        type="button"
                        onClick={() => setPage(n)}
                        className={`${kelasTombol} ${
                            n === page
                                ? 'bg-[var(--smk-primary)] border-[var(--smk-primary)] text-white'
                                : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                        }`}
                    >
                        {n}
                    </button>
                ))}
                <button
                    type="button"
                    className={`${kelasTombol} border-gray-200 text-gray-600 hover:bg-gray-50`}
                    onClick={() => setPage(page + 1)}
                    disabled={page >= totalPages}
                    aria-label="Halaman berikutnya"
                >
                    ›
                </button>
            </div>
        </div>
    );
}

/** Kotak pencarian bulat seperti di Figma. */
export function KotakCari({
    nilai,
    onUbah,
    placeholder = 'Cari nama siswa atau NISN...',
}: {
    nilai: string;
    onUbah: (teks: string) => void;
    placeholder?: string;
}) {
    return (
        <div className="relative flex-1 min-w-[200px]">
            <svg
                className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
            >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
                type="search"
                value={nilai}
                onChange={(e) => onUbah(e.target.value)}
                placeholder={placeholder}
                aria-label={placeholder.replace(/\.+$/, '')}
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
            />
        </div>
    );
}

/** Indikator loading halaman/data. */
export function PageLoading({ label = 'Memuat data...' }: { label?: string }) {
    return (
        <div
            className="flex flex-col items-center justify-center py-12 text-gray-400"
            role="status"
            aria-live="polite"
            aria-busy="true"
        >
            <div className="w-8 h-8 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin mb-3" />
            <p className="text-sm font-medium">{label}</p>
        </div>
    );
}
