import type toastDefault from 'react-hot-toast';
import * as XLSX from 'xlsx';

/** Utilitas import Excel di browser, dipindahkan dari `utils/importExcel.js` sistem lama. */

export type BarisExcel = Record<string, unknown>;

export function normalizeHeader(value: unknown): string {
    return String(value ?? '')
        .trim()
        .toLowerCase()
        .replace(/[_-]+/g, ' ')
        .replace(/\s+/g, ' ');
}

export function pickRawField(row: BarisExcel, aliases: string[]): unknown {
    const map: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(row)) map[normalizeHeader(key)] = value;
    for (const alias of aliases) {
        const found = map[normalizeHeader(alias)];
        if (found !== undefined && found !== null && String(found).trim() !== '') return found;
    }
    return '';
}

export function pickField(row: BarisExcel, aliases: string[]): string {
    return String(pickRawField(row, aliases)).trim();
}

export function readExcelFile(file: Blob): Promise<BarisExcel[]> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            try {
                const workbook = XLSX.read(new Uint8Array(reader.result as ArrayBuffer), { type: 'array' });
                const sheet = workbook.Sheets[workbook.SheetNames[0]!]!;
                resolve(XLSX.utils.sheet_to_json<BarisExcel>(sheet, { defval: '' }));
            } catch (err) {
                reject(err instanceof Error ? err : new Error(String(err)));
            }
        };
        reader.onerror = () => reject(new Error('Gagal membaca file Excel'));
        reader.readAsArrayBuffer(file);
    });
}

export function downloadExcelTemplate({
    headers,
    sampleRows = [],
    sheetName = 'Template',
    fileName = 'template',
}: {
    headers: string[];
    sampleRows?: (string | number)[][];
    sheetName?: string;
    fileName?: string;
}): void {
    const worksheet = XLSX.utils.aoa_to_sheet([headers, ...sampleRows]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
    XLSX.writeFile(workbook, `${fileName}.xlsx`);
}

export function findByNormalizedName<T>(list: T[], name: string, getters: ((item: T) => unknown)[]): T | null {
    const target = normalizeHeader(name);
    if (!target) return null;
    return list.find((item) => getters.some((get) => normalizeHeader(get(item)) === target)) ?? null;
}

/** Tanggal Excel (serial/Date/teks) ke YYYY-MM-DD; '' bila tidak bisa dibaca. */
export function normalizeDate(value: unknown): string {
    if (value === '' || value === null || value === undefined) return '';
    if (value instanceof Date) return Number.isNaN(value.getTime()) ? '' : value.toISOString().slice(0, 10);
    if (typeof value === 'number' && Number.isFinite(value)) {
        return new Date(Date.UTC(1899, 11, 30) + Math.round(value) * 86400000).toISOString().slice(0, 10);
    }
    const text = String(value).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(text)) return text.slice(0, 10);
    const dmy = text.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/);
    if (dmy) return `${dmy[3]}-${dmy[2]!.padStart(2, '0')}-${dmy[1]!.padStart(2, '0')}`;
    const parsed = new Date(text);
    return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString().slice(0, 10);
}

export function summarizeImportResult(
    toast: typeof toastDefault,
    { berhasil, gagal, pesanGagal, label = 'data' }: { berhasil: number; gagal: number; pesanGagal: string[]; label?: string },
): void {
    if (berhasil > 0) {
        toast.success(`Import selesai: ${berhasil} ${label} ditambahkan${gagal ? `, ${gagal} gagal` : ''}`);
    } else {
        toast.error(gagal ? `Tidak ada data yang berhasil diimpor (${gagal} gagal)` : 'Tidak ada data yang diimpor');
    }
    if (pesanGagal.length) toast.error(pesanGagal.slice(0, 3).join(' · '), { duration: 6000 });
}

/** Tanggal hari ini (zona waktu perangkat) sebagai YYYY-MM-DD. */
export const hariIniLokal = (d = new Date()): string =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
