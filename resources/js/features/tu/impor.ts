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

const HARI = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

/** "senin", "JUMAT", "Jum'at" → "Senin"/"Jumat"; selain hari sekolah → "". */
export function normalizeHari(nilai: string): string {
    const bersih = nilai.trim().toLowerCase().replace(/[^a-z]/g, '');
    return HARI.find((h) => h.toLowerCase() === bersih) ?? '';
}

/** Jam Excel (pecahan hari, mis. 0.2917) atau teks "7:00"/"07.00" → "07:00"; tidak dikenali → "". */
export function normalizeWaktu(nilai: unknown): string {
    if (typeof nilai === 'number') {
        const menit = Math.round(nilai * 24 * 60);
        return `${String(Math.floor(menit / 60) % 24).padStart(2, '0')}:${String(menit % 60).padStart(2, '0')}`;
    }
    const cocok = /^(\d{1,2})[.:](\d{2})/.exec(String(nilai ?? '').trim());
    return cocok ? `${cocok[1]!.padStart(2, '0')}:${cocok[2]}` : '';
}
