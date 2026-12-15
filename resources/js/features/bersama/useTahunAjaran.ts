import { useEffect, useState } from 'react';

import type { TahunAjaran } from '@/features/input-nilai/tipe';

import { getDaftarTahunAjaran } from './api';

/**
 * Daftar tahun ajaran untuk filter halaman, seperti hook lama `useTahunAjaran`.
 * Pilihan awal = tahun aktif ('' bila tidak ada atau gagal dimuat = biarkan server memakai tahun aktif).
 * `siap` menjadi true setelah daftar selesai dimuat, supaya halaman tidak memuat data dua kali.
 */
export default function useTahunAjaran() {
    const [daftar, setDaftar] = useState<TahunAjaran[]>([]);
    const [tahunAjaranId, setTahunAjaranId] = useState('');
    const [siap, setSiap] = useState(false);

    useEffect(() => {
        getDaftarTahunAjaran()
            .then((res) => {
                setDaftar(res.data);
                setTahunAjaranId(res.data.find((t) => t.is_active)?.id ?? '');
            })
            .catch(() => undefined)
            .finally(() => setSiap(true));
    }, []);

    const label = daftar.find((t) => t.id === tahunAjaranId)?.label ?? '';

    return { daftar, tahunAjaranId, setTahunAjaranId, siap, label };
}
