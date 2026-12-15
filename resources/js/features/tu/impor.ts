import toast from 'react-hot-toast';

import { type BarisExcel, readExcelFile, summarizeImportResult } from '@/features/bersama/importExcel';
import { pesanError } from '@/features/input-nilai/api';

/** Galat validasi satu baris Excel (pesannya ditampilkan apa adanya). */
export class GagalBaris extends Error {}

/**
 * Import Excel di browser seperti halaman TU lama: baca file, proses baris demi baris
 * (`Baris n: pesan` bila gagal), lalu ringkasan lewat toast. Mengembalikan jumlah yang berhasil.
 */
export async function imporExcel(file: File, label: string, proses: (baris: BarisExcel) => Promise<void>): Promise<number> {
    let rows: BarisExcel[];
    try {
        rows = await readExcelFile(file);
    } catch {
        toast.error('Gagal membaca file Excel');
        return 0;
    }
    if (!rows.length) {
        toast.error('File Excel kosong atau tidak berisi data');
        return 0;
    }

    let berhasil = 0;
    const pesanGagal: string[] = [];
    for (const [i, row] of rows.entries()) {
        try {
            await proses(row);
            berhasil += 1;
        } catch (err) {
            pesanGagal.push(`Baris ${i + 2}: ${err instanceof GagalBaris ? err.message : pesanError(err, 'gagal disimpan')}`);
        }
    }
    summarizeImportResult(toast, { berhasil, gagal: pesanGagal.length, pesanGagal, label });
    return berhasil;
}
