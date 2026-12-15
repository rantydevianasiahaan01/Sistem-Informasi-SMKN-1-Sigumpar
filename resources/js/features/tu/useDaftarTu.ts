import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';

import { type Jawaban, pesanError } from '@/features/input-nilai/api';

/**
 * Muat daftar data halaman TU. `muat` dipanggil ulang setiap `kunci` berubah
 * (mis. tahun ajaran terpilih); `siap` = false menunda pemuatan pertama.
 */
export default function useDaftarTu<T>(muat: () => Promise<Jawaban<T[]>>, pesanGagal: string, kunci = '', siap = true) {
    const [data, setData] = useState<T[]>([]);
    const [memuat, setMemuat] = useState(true);
    const fungsi = useRef(muat);
    fungsi.current = muat;

    const muatUlang = useCallback(async () => {
        setMemuat(true);
        try {
            setData((await fungsi.current()).data);
        } catch {
            toast.error(pesanGagal);
            setData([]);
        } finally {
            setMemuat(false);
        }
    }, [pesanGagal]);

    useEffect(() => {
        if (siap) void muatUlang();
    }, [muatUlang, kunci, siap]);

    return { data, memuat, muatUlang };
}

/** Jalankan aksi simpan/hapus dengan toast sukses atau pesan galat dari server. true = berhasil. */
export async function jalankan(aksi: () => Promise<unknown>, sukses: string, gagal: string): Promise<boolean> {
    try {
        await aksi();
        toast.success(sukses);
        return true;
    } catch (err) {
        toast.error(pesanError(err, gagal));
        return false;
    }
}

/** Data dari janji API, atau daftar kosong bila gagal (pilihan dropdown/impor tidak menghentikan halaman). */
export const ambilData = <T>(janji: Promise<{ data: T[] }>): Promise<T[]> =>
    janji.then(
        (r) => r.data,
        () => [],
    );
