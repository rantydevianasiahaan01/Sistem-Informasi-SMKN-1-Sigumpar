import * as XLSX from 'xlsx';

/** Tulis baris ke .xlsx. `judul` (opsional) ditaruh di atas tabel, seperti rekap lama. */
export function unduhExcel(rows: Record<string, string | number>[], sheet: string, namaFile: string, judul?: string[][]): void {
    const ws = judul ? XLSX.utils.aoa_to_sheet(judul) : XLSX.utils.json_to_sheet(rows);
    if (judul) XLSX.utils.sheet_add_json(ws, rows, { origin: `A${judul.length + 1}` });
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, sheet.slice(0, 31));
    XLSX.writeFile(wb, `${namaFile}.xlsx`);
}
