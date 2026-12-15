import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';

import useTahunAjaran from '@/features/bersama/useTahunAjaran';
import { pesanError } from '@/features/input-nilai/api';

import { type KelasWali, waliApi } from './api';

/**
 * Tahun ajaran + daftar kelas (rombel) wali pada tahun itu, dengan kelas terpilih.
 * Satu kelas langsung terpilih; ganti tahun ajaran mengosongkan pilihan.
 */
export default function useKelasWali() {
    const ta = useTahunAjaran();
    const [kelasList, setKelasList] = useState<KelasWali[]>([]);
    const [kelasId, setKelasId] = useState('');

    useEffect(() => {
        if (!ta.siap) return;
        waliApi
            .getKelas(ta.tahunAjaranId ? { tahun_ajaran_id: ta.tahunAjaranId } : {})
            .then((res) => {
                setKelasList(res.data);
                setKelasId(res.data.length === 1 ? res.data[0]!.id : '');
            })
            .catch((err: unknown) => toast.error(pesanError(err, 'Gagal memuat kelas')));
    }, [ta.siap, ta.tahunAjaranId]);

    const namaKelas = kelasList.find((k) => k.id === kelasId)?.nama_kelas ?? '';

    return { ta, kelasList, kelasId, setKelasId, namaKelas };
}
