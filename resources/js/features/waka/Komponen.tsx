import type { ReactNode } from 'react';

import type { Pagination } from '@/hooks/usePagination';

/** Komponen bersama halaman Waka Sekolah, mengikuti tampilan halaman Waka sistem lama. */

export const kelasKartu = 'bg-white rounded-2xl shadow-sm border border-gray-200';
export const kelasLabelFilter = 'block text-xs text-gray-400 mb-1';
export const kelasKontrol =
    'w-full border border-gray-300 rounded-xl px-3 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500';
export const kelasTombolMuat =
    'flex-1 inline-flex items-center justify-center gap-1 px-3 py-2.5 bg-[var(--smk-primary)] hover:bg-[var(--smk-primary-dark)] disabled:opacity-60 text-white text-xs font-bold rounded-xl';
export const kelasTombolReset = 'px-3 py-2.5 border border-gray-200 rounded-xl text-xs text-gray-500 hover:bg-gray-50 font-semibold';
export const kelasThead = 'bg-gray-50 text-xs font-bold text-gray-500 uppercase tracking-wider';
export const kelasPilihTa =
    'w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-400 disabled:bg-gray-100';

/** Kartu judul halaman (judul besar kapital + keterangan) dengan pilihan di kanan. */
export function KepalaWaka({ judul, sub, children }: { judul: string; sub: string; children?: ReactNode }) {
    return (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 px-6 py-5 flex flex-col md:flex-row justify-between md:items-start gap-3">
            <div className="min-w-0">
                <h1 className="text-2xl font-bold text-gray-800 tracking-tight">{judul}</h1>
                <p className="text-sm text-gray-500 mt-0.5">{sub}</p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">{children}</div>
        </div>
    );
}

export interface ItemAngka {
    label: string;
    nilai: number;
    /** Warna kartu (latar + garis), mis. 'bg-green-50 border border-green-200'. */
    kartu: string;
    /** Warna angka, mis. 'text-green-700'. */
    warna: string;
}

/** Deretan kartu ringkasan angka. */
export function KartuAngka({ items, kolom }: { items: ItemAngka[]; kolom: string }) {
    return (
        <div className={`grid gap-4 ${kolom}`}>
            {items.map((i) => (
                <div key={i.label} className={`rounded-xl px-3 py-5 text-center ${i.kartu}`}>
                    <p className="text-sm font-medium text-gray-700 mb-1">{i.label}</p>
                    <p className={`text-3xl font-bold ${i.warna}`} data-testid={`angka-${i.label}`}>
                        {i.nilai}
                    </p>
                </div>
            ))}
        </div>
    );
}

/** Kartu filter dengan judul kecil kapital (FILTER ...). */
export function KotakFilter({ judul, children }: { judul: string; children: ReactNode }) {
    return (
        <div className={`${kelasKartu} p-6`}>
            <p className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-3">{judul}</p>
            {children}
        </div>
    );
}

/** Paginasi "← Sebelumnya · Hal x / y · Selanjutnya →" seperti TablePagination lama. */
export function PaginasiWaka<T>({ pagination, label }: { pagination: Pagination<T>; label: string }) {
    const { page, setPage, totalPages, total, startIndex, endIndex } = pagination;
    if (!total) return null;
    const tombol = 'px-3 py-1.5 border border-gray-200 rounded-lg text-xs font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-40';

    return (
        <div className="px-6 py-4 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-gray-400">
                Menampilkan{' '}
                <span className="font-semibold text-gray-600">
                    {startIndex + 1}–{endIndex}
                </span>{' '}
                dari <span className="font-semibold text-gray-600">{total}</span> {label}
            </p>
            <div className="flex items-center gap-2">
                <button type="button" className={tombol} onClick={() => setPage(page - 1)} disabled={page <= 1}>
                    ← Sebelumnya
                </button>
                <span className="text-xs font-semibold text-gray-600">
                    Hal {page} / {totalPages}
                </span>
                <button type="button" className={tombol} onClick={() => setPage(page + 1)} disabled={page >= totalPages}>
                    Selanjutnya →
                </button>
            </div>
        </div>
    );
}

const ZONA = 'Asia/Jakarta';

/** Tanggal hari ini (WIB) sebagai YYYY-MM-DD. */
export const hariIniWib = (): string => new Intl.DateTimeFormat('en-CA', { timeZone: ZONA }).format(new Date());

/** Jam dari waktu ISO, dalam WIB: "07.30 WIB" ('-' bila kosong). */
export const jamWib = (iso: string | null): string =>
    iso ? `${new Date(iso).toLocaleTimeString('id-ID', { timeZone: ZONA, hour: '2-digit', minute: '2-digit' })} WIB` : '-';

/** Cocokkan kata kunci (huruf kecil) dengan salah satu teks. */
export const cocok = (kata: string, ...teks: (string | null)[]): boolean => !kata || teks.some((t) => (t ?? '').toLowerCase().includes(kata));
