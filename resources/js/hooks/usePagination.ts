import { useMemo, useState } from 'react';

export const PAGE_SIZE = 10;

export interface Pagination<T> {
    page: number;
    setPage: (page: number) => void;
    totalPages: number;
    total: number;
    startIndex: number;
    endIndex: number;
    items: T[];
    pageSize: number;
}

/**
 * Paginasi sederhana untuk tabel. Halaman di-clamp saat render supaya daftar
 * yang menyusut karena filter tidak menyisakan halaman kosong.
 */
export default function usePagination<T>(data: T[], pageSize: number = PAGE_SIZE): Pagination<T> {
    const [page, setPage] = useState(1);

    const total = data.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(Math.max(1, page), totalPages);

    const startIndex = (safePage - 1) * pageSize;
    const endIndex = Math.min(startIndex + pageSize, total);

    const items = useMemo(() => data.slice(startIndex, startIndex + pageSize), [data, startIndex, pageSize]);

    return { page: safePage, setPage, totalPages, total, startIndex, endIndex, items, pageSize };
}
